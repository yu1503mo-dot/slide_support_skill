import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read,mkdirSync,writeFileSync,mkdtempSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {deck} from '../scripts/layout.mjs'
import {candidates,choose} from '../scripts/layout-choice.mjs'
const ex=['共通原稿','追加部品','研究と報告'].flatMap(f=>JSON.parse(read(new URL('../デザイン見本集/'+f+'.json',import.meta.url))))
const level='配布・閲覧用',theme='theme1_base',base={version:2,theme,level,typography:'v1'}
const temp=()=>mkdtempSync(join(tmpdir(),'choose-'))
const pair={layout:'auto',title:'記録すること',items:[{label:'気温',body:'温度計の値を記す。'},{label:'時刻',body:'測定した時間を記す。'}]}
const auto=p=>({...p,relation:({L01:'比較',L09:'対応',L11:'手順',L15:'分岐',L16:'変化'})[p.layout],layout:'auto'})
test('22 families including linked Q/A preserve sample payloads',()=>{
 const pages=ex.slice(1).map(p=>({...p,answerPage:p.layout==='L05Q'?6:undefined}))
 const result=pages.map(p=>candidates(auto(p),level)[0].page)
 assert.deepEqual(result.map(p=>p.layout),pages.map(p=>p.layout))
 assert.equal(deck({...base,pages:result}),deck({...base,pages}))
})
test('reading goal, actual source and length change ranking, not item count alone',()=>{
 const best=(p,s)=>candidates({...pair,...p},level,s)[0].page.layout
 assert.equal(best({},'二つの記録の違いを比べる。'),'L01')
 assert.equal(best({},'記入欄の意味を説明する。'),'L09')
 assert.equal(best({relation:'手順'}),'L11')
 assert.equal(best({relation:'階層'}),'L08')
 assert.equal(best({items:pair.items.map(x=>({...x,body:'長い説明'.repeat(20)}))}),'L09')
 assert.equal(best({layout:'L01',relation:'階層'}),'L01')
})
test('reject unsafe mappings and retain conditions',()=>{
 for(const p of [{items:[]},{lead:'条件'},{relation:'分岐'},{relation:'手順',items:[pair.items[0]]},{result:'見解'},{items:[{...pair.items[0],credit:'必須'},pair.items[1]]}])assert.throws(()=>candidates({...pair,...p},level))
 const items=[{...pair.items[0],note:'気温は日陰で測る'},pair.items[1]]
 assert.deepEqual(candidates({...pair,items},level).map(x=>x.page.layout),['L01'])
 assert.throws(()=>candidates({...auto(ex.find(p=>p.layout==='L18')),density:'低'},level))
})
test('hard failures override semantic ranking and all failures stop',()=>{
 const plan={...base,pages:[{...pair,relation:'比較'}]}
 const render=bad=>()=>({pages:[true,bad].map(flag=>({text:'同文',findings:flag?[{id:'overlap',level:'要修正'}]:[]})),warnings:[]})
 assert.equal(choose(plan,'',temp(),render(false))[0].layout,'L09')
 assert.throws(()=>choose(plan,'',temp(),render(true)),/全候補/)
 assert.equal(plan.pages[0].layout,'auto')
})
test('build compares rendered alternatives, keeps ranking private, retains approval gate',()=>{
 const dir=temp(),work=join(dir,'.work');mkdirSync(work)
 const plan={...base,pages:[{...pair,point:'用語と意味',density:'中',lines:[]},{layout:'cover',title:'終わり',point:'終わり',reasoning:'固定',density:'低'}]}
 writeFileSync(join(work,'plan.json'),JSON.stringify(plan))
 const r=spawnSync(process.execPath,['scripts/build.mjs',dir],{encoding:'utf8'})
 assert.equal(r.status,2,r.stderr+r.stdout)
 const log=JSON.parse(read(join(work,'layout-selection.json')))
 assert.equal(log[0].selected,'L09');assert.equal(log[0].candidates.length,3)
 assert.equal(log[1].selected,'cover')
 const md=read(join(dir,'slides/slides.md'),'utf8')
 assert.match(md,/vpage L09/);assert.ok(!md.includes('最長'))
 assert.deepEqual(JSON.parse(read(join(work,'inspection.json'))).stop,[])
})

import {suggest} from '../scripts/reading-goal.mjs'
test('preflight does not assert a winner on a neutral paragraph',()=>{
 assert.deepEqual(suggest('この節では観察記録を紹介する。'),[])
 assert.equal(suggest('試料をまず量り、次に加熱する。')[0].id,'L11')
 assert.equal(suggest('規則性を探る。').length,0)
 assert.equal(suggest('調査結果','実績と予測を照合する')[0].id,'L19')
})
test('a causal layout needs an explicit relation, even if keywords appear',()=>{
 assert.notEqual(candidates(pair,level,'まず、次に、最後に')[0].page.layout,'L11')
 assert.throws(()=>candidates({...pair,relation:'変化'},level))
 assert.throws(()=>candidates({...pair,relation:'手順',items:['文']},level))
})
