import {fitPages} from './typography.mjs'
import {inspect} from './inspect.mjs'
import {levels} from './layout.mjs'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs'
import { resolve, dirname, join, basename, extname, relative } from 'node:path'
import { select } from './themes.mjs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import puppeteer from 'puppeteer-core'

const root = dirname(dirname(fileURLToPath(import.meta.url)))
const [source, output, expected] = process.argv.slice(2)
if (!source || !output || (expected && !/^[1-9]\d*$/.test(expected))) {
  throw Error('Usage: node scripts/render.mjs input.md output-directory [slide-count]')
}
const input = resolve(source)
const out = resolve(output)
const stem = basename(input, extname(input))
mkdirSync(out, { recursive: true })
const html = join(out, stem + '.html')
const cli = join(root, 'node_modules/@marp-team/marp-cli/marp-cli.js')
const { name, themes, paths } = select(input)
const result = spawnSync(process.execPath, [cli, input, '--no-config', '--html',
  ...themes.flatMap(t => ['--theme-set', paths[t]]),
  '-o', html], { stdio: 'inherit', cwd: root })
if (result.error || result.status !== 0) throw result.error ?? Error('Marp failed')
if (process.argv.includes('--project')) {
  const prefix = relative(out, dirname(input)).replaceAll('\\', '/') + '/'
  const sourceHtml = readFileSync(html, 'utf8')
  writeFileSync(html, sourceHtml.replace(/(<img\b[^>]*?\bsrc=["'])(?:\.\/)?images\//gi,
    (_, tag) => tag + prefix + 'images/'))
}

if(process.env.SLIDE_AUDIT&&process.argv.includes('--project')){
  const embedded=readFileSync(html,'utf8').replace(/(<img\b[^>]*?\bsrc=")\.\.\/slides\/images\/([\w.-]+\.(png|jpeg|jpg|svg))"/gi,(_,attr,file,ext)=>{
    const mime={jpg:'jpeg',jpeg:'jpeg',svg:'svg+xml',png:'png'}[ext.toLowerCase()]
    const data=readFileSync(join(dirname(input),'images',file))
    if(mime==='svg+xml'&&/<script|<foreignObject|\bon\w+\s*=|(?:href|src)\s*=\s*["'](?!#)/i.test(data.toString()))throw Error('SVG内の外部参照やスクリプトを確認')
    return attr+'data:image/'+mime+';base64,'+data.toString('base64')+'"'
  })
  writeFileSync(html,embedded)
}
const executablePath = [process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'
].find(p => p && existsSync(p))
if (!executablePath) throw Error('Set CHROME_PATH to your Chromium executable')
let browser
try {
  browser = await puppeteer.launch({ executablePath, args: ['--disable-crashpad-for-testing'] })
} catch (error) {
  console.error('ブラウザ起動失敗:', executablePath, error.message)
  console.error('生成済みHTML:', html)
  console.error('今回のPDF・PNG・検査結果は未生成です。')
  process.exit(3)
}
console.log('Browser:', await browser.version(), executablePath)
try {
  const page = await browser.newPage()
  await page.setViewport({ width: 1280, height: 720 })
  await page.emulateMediaType('print')
  await page.goto(pathToFileURL(html).href)
  await page.evaluate(async () => { await document.fonts.ready })
  const slides = await page.$$('section[data-theme]')
  if (!slides.length) throw Error('No Marp slides found')
  if (await page.evaluate(id => [...document.querySelectorAll('section[data-theme]')]
    .some(s => s.dataset.theme !== id), name)) throw Error('テーマの適用に失敗: ' + name)
  const warnings = [], pages=[]
  const level=process.env.SLIDE_AUDIT
  const adjusted=await page.evaluate(fitPages)
  if(adjusted.length){
    const css=adjusted.map(row=>row.css).join('\n')
    const source=readFileSync(html,'utf8')
    if(!source.includes('</head>'))throw Error('HTMLの構造を確認')
    writeFileSync(html,source.replace('</head>','<style>'+css+'</style></head>'))
  }
  if (expected && slides.length !== Number(expected)) warnings.push('Expected ' + expected + ' slides, got ' + slides.length)
  for (const [i, slide] of slides.entries()) {
    if(level){
      const result=await slide.evaluate(inspect,levels[level])
      const fit=adjusted.find(row=>row.page===i+1)
      if(fit){
        result.typography={sizes:fit.sizes,compact:fit.compact,blocked:fit.blocked}
        if(fit.blocked)result.findings.push({level:'未確認',id:'fit',what:'文字サイズ下限で停止。原稿と枚数を保って確認してください',box:{x:0,y:0,w:1280,h:720}})
      }
      pages.push(result)
    }
    const issues = await slide.evaluate((s, allowed) => {
      const errors = []
      if (!allowed.includes(s.dataset.theme)) errors.push('unknown theme')
      if (s.scrollHeight > s.clientHeight + 1 || s.scrollWidth > s.clientWidth + 1) errors.push('overflow')
      for (const img of s.querySelectorAll('img')) if (!img.naturalWidth) errors.push('missing image')
      const box = s.getBoundingClientRect()
      const title = s.querySelector(':scope > h1')
      if (title && !s.matches('.cover,.section-title,.center-message,.statement')) {
        const range = document.createRange()
        const nodes = document.createTreeWalker(title, NodeFilter.SHOW_TEXT)
        const centers = []
        while (nodes.nextNode()) {
          range.selectNodeContents(nodes.currentNode)
          for (const rect of range.getClientRects()) {
            if (rect.width && rect.height) centers.push(rect.top + rect.height / 2)
          }
        }
        if (centers.length && Math.max(...centers) - Math.min(...centers) >
          parseFloat(getComputedStyle(title).fontSize) * 0.75) errors.push('multiline heading')
        const heading = title.getBoundingClientRect()
        for (const body of s.children) {
          if (body === title || body.matches('header,footer,style,script,.slide-kicker')) continue
          const r = body.getBoundingClientRect()
          if (Math.min(r.bottom, heading.bottom) - Math.max(r.top, heading.top) > 2 &&
              Math.min(r.right, heading.right) - Math.max(r.left, heading.left) > 2)
            errors.push('heading overlaps ' + body.tagName)
        }
      }
      for (const el of s.querySelectorAll('pre,td,th,.lt-step,.lt-card')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 1)
          errors.push('horizontal overflow: ' + el.tagName)
      }
      for (const el of s.querySelectorAll('h1,h2,h3,p,li,td,th,img,pre')) {
        const r = el.getBoundingClientRect()
        if (r.left < box.left - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1 || r.top < box.top - 1)
          errors.push('outside slide: ' + el.tagName)
      }
      return [...new Set(errors)]
    }, [name])
    for (const issue of issues) warnings.push('Slide ' + (i + 1) + ': ' + issue)
    if(!process.argv.includes('--probe'))await slide.screenshot({ path: join(out, stem + '-' + (i + 1) + '.png') })
  }
  if(!process.argv.includes('--probe'))await page.pdf({ path: join(out, stem + '.pdf'), printBackground: true, preferCSSPageSize: true })
  const report = { count: slides.length, warnings }
  if(level)report.pages=pages
  writeFileSync(join(out, stem + '.json'), JSON.stringify(report, null, 2))
  console.log({count:report.count,warnings})
  if (warnings.length) process.exitCode = 2
} finally {
  await browser.close()
}
