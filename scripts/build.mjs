import { existsSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, mkdtempSync, readdirSync } from 'node:fs'
import { join, resolve, basename } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { root, bundled, select } from './themes.mjs'

const read = path => readFileSync(path,'utf8').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n')
const save = (dir,name,data) => writeFileSync(join(dir,name),data + '\n')
const cell = value => String(value ?? '—').replaceAll('|','\\|').replaceAll('\n',' ')

export function prepare(plan, text) {
  const {pages, level, limitSeconds, extras = []} = plan
  if (!['投影用','配布・閲覧用','投影・配布兼用'].includes(level)) throw Error('変換レベルを確認してください')
  if (!Array.isArray(pages) || !pages.length || !Array.isArray(extras) || extras.some(x=>!['F','H','I'].includes(x)))
    throw Error('pages / extras を確認してください')
  const lines = text == null ? [] : text.replace(/\r\n?/g,'\n').split('\n')
  const used = new Set()
  const notes = ['# 発表原稿']
  const outline = ['# 構成案',level,'| ページ | 見出し | 画面の要点 | 表現 | 密度 | 秒 |','|---|---|---|---|---|---|']
  let time = 0
  for (const [i,p] of pages.entries()) {
    if (!p.title || !p.point || !p.layout || !['低','中','高'].includes(p.density)) throw Error('設計の不足 p.'+(i+1))
    if ((p.seconds != null || limitSeconds != null) && (!Number.isFinite(p.seconds) || p.seconds < 0)) throw Error('秒数を確認 p.'+(i+1))
    time += p.seconds ?? 0
    outline.push('| '+[i+1,p.title,p.point,p.layout,p.density,p.seconds].map(cell).join(' | ')+' |')
    notes.push('## '+(i+1)+'　'+p.title)
    const section = []
    for (const n of p.lines ?? []) {
      if (!Number.isInteger(n) || n < 1 || n > lines.length || used.has(n)) throw Error('原稿の行番号が重複または範囲外: '+n)
      used.add(n)
      section.push(lines[n-1])
    }
    notes.push(section.join('\n') || '（原稿なし）')
  }
  const missing = lines.flatMap((line,i) => line.trim() && !used.has(i+1) ? [i+1] : [])
  if (missing.length) throw Error('未割当の原稿行: '+missing.join(','))
  if (limitSeconds != null && (!Number.isFinite(limitSeconds) || limitSeconds < 0 || time > limitSeconds))
    throw Error('時間配分を確認 合計 '+time+'秒 / 発表枠 '+limitSeconds+'秒')
  if (time) outline.push('\n合計 '+time+'秒')
  return {notes:notes.join('\n\n'),outline:outline.join('\n'),extras}
}

function report(plan, result) {
  const labels = ['重なり・領域','文字','配色・整列','画像・数式','表記','原稿照合','論理','中心メッセージ','時間・枚数','ファイル']
  return ['# 品質検査', 'ページ数 '+result.count, '## 自動検査',
    ...(result.warnings.length ? result.warnings : ['描画スクリプトの警告なし']),
    '## 個別確認',...labels.map((name,i)=>{
      const id = 'ABCDEFGHIJ'[i]
      return '- '+id+' '+name+'　'+(plan.review?.[id] || '未確認')
    }), '## 修正履歴', plan.changes || '記録なし', '## 未解決・要確認',plan.pending || '未記入'].join('\n\n')
}

function build(project) {
  const path = name => join(project,name)
  const work = path('.work')
  const plan = JSON.parse(read(join(work,'plan.json')))
  const speech = join(work,'speech.txt')
  const hasSpeech = existsSync(speech)
  const {notes,outline,extras} = prepare(plan,hasSpeech ? read(speech) : null)
  const input = path('slides/slides.md')
  const {themes,dir} = select(input)
  const local = path('slides/themes')
  if (dir === bundled) {
    mkdirSync(local,{recursive:true})
    for (const id of [...themes.map(t=>t+'.css'),'LICENSE']) {
      const dest = join(local,id)
      const from = join(bundled,id)
      if (existsSync(dest) && !readFileSync(dest).equals(readFileSync(from))) throw Error('既存ファイルと競合 '+dest)
    }
    for (const id of [...themes.map(t=>t+'.css'),'LICENSE']) copyFileSync(join(bundled,id),join(local,id))
  }
  // A sibling of output keeps relative links valid in both locations.
  const stage = mkdtempSync(path('.preview-'))
  console.log('検査画像と機械検査結果',stage)
  const run = spawnSync(process.execPath,[join(root,'scripts/render.mjs'),input,stage,String(plan.pages.length),'--project'],{stdio:'inherit'})
  if (run.status !== 0 && run.status !== 2) return run.status || 1
  const result = JSON.parse(read(join(stage,'slides.json')))
  if (result.count !== plan.pages.length) throw Error('設計と描画枚数が一致しません')
  const pdf = readFileSync(join(stage,'slides.pdf')).toString('latin1')
  if (!pdf.startsWith('%PDF') || !pdf.includes('%%EOF') || (pdf.match(/\/Type\s*\/Page\b/g)||[]).length !== result.count)
    throw Error('PDFの形式・枚数を確認してください')
  if (result.warnings.length && !process.argv.includes('--reviewed')) {
    console.error('警告の確認が必要です。完成品は更新していません')
    return 2
  }
  const docs = path('docs')
  const output = path('output')
  const png = join(output,'png')
  const files = ['slides.pdf','slides.html']
  const optional = [['F',png],['H',join(docs,'品質検査.md')],['I',join(docs,'構成案.md')]]
  for (const [key,target] of optional) if (!extras.includes(key) && existsSync(target))
    throw Error('前版の追加出力を別の版に保管してください: '+target)
  if (!hasSpeech && existsSync(join(docs,'発表原稿.md'))) throw Error('前版の発表原稿があります。元原稿の対応を確認してください')
  if (existsSync(png) && readdirSync(png).some(file => /^slides-\d+\.png$/.test(file) && !existsSync(join(stage,file))))
    throw Error('前版の余剰PNGがあります。版を分けてください')
  mkdirSync(docs,{recursive:true})
  mkdirSync(output,{recursive:true})
  if (hasSpeech) save(docs,'発表原稿.md',notes)
  if (extras.includes('I')) save(docs,'構成案.md',outline)
  if (extras.includes('H')) save(docs,'品質検査.md',report(plan,result))
  if (extras.includes('F')) {
    mkdirSync(png,{recursive:true})
    for (let n=1;n<=result.count;n++) {
      const file = 'slides-'+n+'.png'
      copyFileSync(join(stage,file),join(png,file))
    }
  }
  for (const file of files) copyFileSync(join(stage,file),join(output,file))
  save(work,'latest.json',JSON.stringify({preview:basename(stage),...result},null,2))
  return run.status
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw Error('node scripts/build.mjs project-directory')
  process.exitCode = build(resolve(process.argv[2]))
}
