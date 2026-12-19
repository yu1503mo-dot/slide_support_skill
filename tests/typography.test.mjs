import test from 'node:test'
import assert from 'node:assert/strict'
import {deck} from '../scripts/layout.mjs'
import {profile,presets} from '../scripts/typography.mjs'
const plan={theme:'natural',level:'投影・配布兼用',pages:[{layout:'L02',items:[{label:'各回',value:'12人'}]}]}
test('presets preserve hierarchy and configured starts',()=>{
 for(const level of Object.keys(presets)){
  const rules=profile({level})
  assert.equal(Object.keys(rules).length,17)
  for(const {min,lo,std,hi,max,start} of Object.values(rules))assert.ok(min<=lo&&lo<=std&&std<=hi&&hi<=max&&start===std)
 }
 assert.equal(profile({...plan,priority:'投影'}).F.min,34)
 assert.equal(profile({...plan,priority:'配布'}).F.start,32)
 assert.throws(()=>profile({...plan,priority:'unknown'}))
})
test('legacy stays opt-out, new metrics retain labels and protected numbers',()=>{
 assert.ok(!deck(plan).includes('data-fit'))
 const html=deck({...plan,typography:'v1'})
 assert.match(html,/data-type="J".*--size-J,80px/)
 assert.match(html,/data-type="K"/)
 assert.equal(html.split('12人').length,2)
})
