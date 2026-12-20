import assert from 'node:assert/strict'
import test from 'node:test'
import {readFileSync as read} from 'node:fs'
import {deck,levels} from '../scripts/layout.mjs'
import {catalog} from '../scripts/themes.mjs'
import {studyIds} from '../scripts/layouts-study.mjs'
const pages=JSON.parse(read(new URL('../デザイン見本集/研究と報告.json',import.meta.url),'utf8'))
const make=(i,opts={})=>deck({theme:'academic',level:'配布・閲覧用',typography:'v1',pages:[{...pages[i],...opts}]})
test('research and reporting layouts support all modes and themes',()=>{
 assert.deepEqual(pages.map(x=>x.layout),studyIds)
 for(const theme of catalog().ids)for(const level of Object.keys(levels)){
  const html=deck({theme,level,typography:'v1',pages})
  for(const item of pages)assert.ok(html.includes('vpage '+item.layout))
 }
 assert.ok(!make(0,{layout:'cover'}).includes('studyPair'))
})
test('charts require comparable axes, verified capacity and source labels',()=>{
 const series=structuredClone(pages[2].items)
 assert.match(make(2),/width:100%/)
 assert.match(make(2),/width:28\.5714/)
 for(const opts of [{unit:''},{note:''},{figureCount:1},{density:'低'}])assert.throws(()=>make(2,opts))
 series[1].rows.reverse();assert.throws(()=>make(2,{items:series}));series[1].rows.reverse()
 for(const v of [-1,null,Infinity]){series[0].rows[0][1]=v;assert.throws(()=>make(2,{items:series}))}
})
test('distinguish unavailable events, period columns and source images',()=>{
 const good={table:undefined,image:'images/observation.png',credit:'提供資料',alt:'A < B'}
 assert.ok(make(1,good).includes('alt="A &lt; B"'))
 for(const override of [{image:'../bad.png'},{credit:''},{crop:true},{table:pages[1].table}])assert.throws(()=>make(1,{...good,...override}))
 assert.throws(()=>make(3,{highlight:1}))
 assert.throws(()=>make(3,{table:[['a','b','c'],['d','e']]}))
 assert.throws(()=>make(4,{periods:['A','A','C']}))
 assert.match(make(4),/—/)
 assert.throws(()=>make(5,{items:[...pages[5].items,pages[5].items[0]]}))
 assert.throws(()=>make(6,{focus:''}))
 assert.throws(()=>make(0,{items:[]}))
})
