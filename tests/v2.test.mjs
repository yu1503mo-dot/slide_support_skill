import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync as read,writeFileSync as write,mkdirSync,mkdtempSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {tmpdir} from 'node:os'
import {deck,levels} from '../scripts/layout.mjs'
import {catalog,root} from '../scripts/themes.mjs'
import {metrics} from '../scripts/audit.mjs'
import {figure} from '../scripts/figures.mjs'
const data=JSON.parse(read(join(root,'評価・検証用データ/判定例.json')))
const sample=JSON.parse(read(join(root,'デザイン見本集/共通原稿.json')))
const make=pages=>deck({pages,level:'投影用',theme:'natural'})
test('all samples and protected pair rules',()=>{
 for(const theme of catalog().ids)for(const level of Object.keys(levels))assert.equal(deck({theme,level,pages:sample}).split('\n\n---\n\n').length,8)
 assert.throws(()=>make([sample[5]]))
 const q={...sample[5],answerPage:3}
 assert.equal(make([q,sample[2],sample[6]]).split('人前で').length,3)
 assert.throws(()=>make([{...sample[2],sub:sample[1]}]))
 assert.throws(()=>make([{layout:'M03',image:'images/a.jpg',alt:'写真',role:'本文'}]))
 assert.throws(()=>make([{layout:'M01',image:'images/a.jpg',alt:'写真',crop:true}]))
})
test('nonduplicated codepoints and source categories',()=>{
 const m=metrics({pages:[{lines:[1],map:[{type:'T03',source:'12人',screen:'12人'}]}]},['計 12人'],[{text:'12人'}])
 assert.equal(m.total.retained,75);assert.equal(m.types.T03.screen,3);assert.equal(m.types.未分類.source,1)
})
test('tree and four chart families preserve units, reject invalid relationships',()=>{
 for(const kind of ['bar','line','scatter'])assert.ok(figure({kind,unit:'人',xUnit:'日',rows:[[1,3],[2,5]]}).includes('人'))
 assert.throws(()=>figure({kind:'bar',unit:'人',rows:[['A',null]]}))
 assert.throws(()=>figure({kind:'tree',rows:[['A',null],['B','B']]}))
 assert.ok(figure({kind:'tree',rows:[['A',null],['B','A']]}).includes('path'))
 assert.ok(figure({kind:'stack',rows:[['A',50,50]],unit:'%',series:['X','Y']}).includes('50%'))
 assert.throws(()=>figure({kind:'stack',rows:[['A',20,50]],unit:'%',series:['X','Y']}))
})
test('render checks protected content, breaks, false positives and review gate',()=>{
 const dir=mkdtempSync(join(tmpdir(),'slideQA-')),work=join(dir,'.work')
 mkdirSync(work)
 console.log(dir)
 const img={image:'images/test.svg',alt:'例',title:'見本',body:'画像の説明'}
 mkdirSync(join(dir,'slides/images'),{recursive:true})
 write(join(dir,'slides/images/test.svg'),figure({kind:'bar',rows:[['A',2],['B',4]],unit:'個'}))
 const plan={version:2,theme:'natural',level:'投影用',extras:['H'],pages:[...data.map(v=>v.value?{layout:v.layout,items:[v],keep:['約30分']}:v),{layout:'M01',...img},{layout:'M02',...img},{layout:'M03',...img,role:'表紙'},{layout:'figure',alt:'集計',chart:{kind:'line',rows:[['月',2],['火',4]],unit:'人'}}].map(p=>({point:'見本',density:'中',reasoning:'検証',...p}))}
 function run(status){
   write(join(work,'plan.json'),JSON.stringify(plan))
   const r=spawnSync(process.execPath,['scripts/build.mjs',dir],{encoding:'utf8'})
   assert.equal(r.status,status,r.stdout+r.stderr)
   return JSON.parse(read(join(work,'inspection.json')))
 }
 const a=run(2)
 assert.equal(a.pdf?.length,8)
 const preview=read(join(dir,a.preview,'slides.html'),'utf8')
 assert.ok(preview.includes('data:image/svg+xml;base64,'))
 assert.ok(!preview.includes('../slides/images/'))
 assert.ok(a.review[1].findings.some(f=>f.level===data[1].expect))
 assert.ok(a.review[3].findings.some(f=>f.level===data[3].expect&&f.id==='break'))
 assert.ok(!a.review[2].findings.some(f=>f.level==='要修正'))
 assert.ok(!existsSync(join(dir,'output/slides.html')))
 plan.pages=plan.pages.slice(0,1)
 const b=run(2)
 plan.review=Object.fromEntries([...'ABCDEFGHIJ'].map(k=>[k,'試験用の確認記録']))
 Object.assign(plan.pages[0],{checked:b.review[0].hash,verdict:'合格',reason:'試験用'})
 run(0)
 assert.ok(read(join(dir,'docs/品質検査.md'),'utf8').includes('ページ別確認'))
})
