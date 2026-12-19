import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {deck,levels} from '../scripts/layout.mjs'
import {catalog} from '../scripts/themes.mjs'
import {extraLayouts} from '../scripts/layouts-extra.mjs'
const pages=JSON.parse(fs.readFileSync(new URL('../デザイン見本集/追加部品.json',import.meta.url)))
const make=pages=>deck({pages,theme:'theme1_base',level:'配布・閲覧用',typography:'v1'})
test('each extra layout supports every theme and level',()=>{
 assert.deepEqual(pages.map(p=>p.layout),extraLayouts)
 for(const level of Object.keys(levels))for(const theme of catalog().ids){
  const html=deck({pages,theme,level,typography:'v1'})
  for(const p of pages)assert.ok(html.includes('vpage '+p.layout))
  assert.equal(html.split('aria-current="step"').length,2)
  assert.match(html,/data-type="P"/)
 }
})
test('invalid inputs do not drop or invent content',()=>{
 const bad=[{current:0},{items:[{label:'abc',points:[]}]},{items:[]},{focus:''},{items:[{}]},{result:''},{items:pages[6].items.slice(1)},{table:[[1,2],[3]]},{items:pages[4].items}]
 bad.forEach((change,i)=>assert.throws(()=>make([{...pages[i],...change}])))
})
test('escape markup and keep source order, old decks do not load extra CSS',()=>{
 const out=make([{...pages[3],focus:'<b> & "quoted"'}])
 assert.ok(out.includes('&lt;b&gt; &amp; &quot;quoted&quot;'))
 assert.ok(!make([{layout:'cover',title:'例'}]).includes('lxformula'))
 const flow=make([pages[4]])
 assert.ok(flow.indexOf('設置')<flow.indexOf('観測</div>'))
})
