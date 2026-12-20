import {choose} from './layout-choice.mjs'
import {createHash} from 'node:crypto'
import {figure} from './figures.mjs'
import {deck,check} from './layout.mjs'
import {audit} from './audit.mjs'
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
    ...(result.inspection?['## ページ別確認',...result.inspection.map(r=>'p.'+r.page+' '+r.status+' '+r.reason+' '+r.findings.map(f=>f.id+' '+f.what).join(' / '))]:[]),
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
  const v2=plan.version===2
  if(v2){
    if(plan.count!=null)check(plan.count===plan.pages.length,'指定枚数と不一致')
    if(plan.pages.some(p=>p.layout==='auto')){
      plan.pages=choose(plan,hasSpeech?read(speech):'',work)
    }
    for(const [i,p] of plan.pages.entries()){
      p.title ||= p.question||p.answer||p.point
      check(p.reasoning,'採用理由が必要 p.'+(i+1))
      if(p.chart){
        check(p.layout==='figure','図表の配置を確認')
        const svg=figure(p.chart)
        p.image='images/figure-'+createHash('sha256').update(svg).digest('hex').slice(0,16)+'.svg'
        mkdirSync(path('slides/images'),{recursive:true})
        const dest=path('slides/'+p.image)
        if(!existsSync(dest))writeFileSync(dest,svg,{flag:'wx'})
        else check(read(dest)===svg,'既存の素材と競合')
      }
      if(p.figureCount!=null)check(Number.isInteger(p.figureCount)&&p.figureCount>=0&&p.figureCount<=({低:1,中:2,高:3})[p.density],'図表上限 p.'+(i+1))
      if(p.trials!=null)check(Number.isInteger(p.trials)&&p.trials>=0&&p.trials<=3,'修正は最大3回。確認が必要 p.'+(i+1))
      check(!p.image||existsSync(join(project,'slides',p.image)),'必須素材なし p.'+(i+1))
    }
  }
  const {notes,outline,extras} = prepare(plan,hasSpeech ? read(speech) : null)
  const input = path('slides/slides.md')
  if(v2){
    const generated=deck(plan)
    const revision=join(work,'generated.txt')
    const digest=content=>createHash('sha256').update(content).digest('hex')
    if(existsSync(input)&&(!existsSync(revision)||read(revision)!==digest(readFileSync(input))))throw Error('手書き原稿を上書きできません。別の作業コピーで実行してください')
    mkdirSync(path('slides'),{recursive:true})
    writeFileSync(input,generated)
    writeFileSync(revision,digest(generated))
  }
  for(const str of plan.private||[]) if(str&&read(input).replace(/\s/g,'').includes(String(str).replace(/\s/g,'')))throw Error('重大 K05 非公開情報の混入')
  const {themes,dir,paths} = select(input)
  const local = path('slides/themes')
  const locate = file=>file==='LICENSE'?join(root,'assets/themes/LICENSE'):paths[file.slice(0,-4)]
  if (dir === bundled) {
    mkdirSync(local,{recursive:true})
    for (const id of [...themes.map(t=>t+'.css'),'LICENSE']) {
      const dest = join(local,id)
      const from = locate(id)
      if (existsSync(dest) && !readFileSync(dest).equals(readFileSync(from))) throw Error('既存ファイルと競合 '+dest)
    }
    for (const id of [...themes.map(t=>t+'.css'),'LICENSE']) copyFileSync(locate(id),join(local,id))
  }
  // A sibling of output keeps relative links valid in both locations.
  const stage = mkdtempSync(path('.preview-'))
  console.log('検査画像と機械検査結果',stage)
  const run = spawnSync(process.execPath,[join(root,'scripts/render.mjs'),input,stage,String(plan.pages.length),'--project'],{stdio:'inherit',env:{...process.env,SLIDE_AUDIT:v2?plan.level:''}})
  if (run.status !== 0 && run.status !== 2) return run.status || 1
  const result = JSON.parse(read(join(stage,'slides.json')))
  if (result.count !== plan.pages.length) throw Error('設計と描画枚数が一致しません')
  const pdf = readFileSync(join(stage,'slides.pdf')).toString('latin1')
  if (!pdf.startsWith('%PDF') || !pdf.includes('%%EOF') || (pdf.match(/\/Type\s*\/Page\b/g)||[]).length !== result.count)
    throw Error('PDFの形式・枚数を確認してください')
  if(v2){
    const record=audit(plan,hasSpeech?read(speech):'',stage,work,result)
    result.inspection=record.review
    const open=[...'ABCDEFGHIJ'].filter(key=>!plan.review?.[key]?.trim()||/未確認|要修正/.test(plan.review[key]))
    if(record.stop.length||record.issues.length||open.length){console.error('検査記録を確認。未完了',open);return 2}
  }
  if (!v2 && result.warnings.length && !process.argv.includes('--reviewed')) {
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
  return v2?0:run.status
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (!process.argv[2]) throw Error('node scripts/build.mjs project-directory')
  process.exitCode = build(resolve(process.argv[2]))
}
