import test from 'node:test'
import assert from 'node:assert/strict'
import * as fs from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {inspect,finish} from '../scripts/archive.mjs'
const keep={'output/slides.pdf':'完成.pdf','output/slides.html':'完成.html'}
function project(t){
  const d=fs.realpathSync(fs.mkdtempSync(join(tmpdir(),'marp-test-')))
  t.after(()=>fs.rmSync(d,{recursive:true,force:true}))
  for(const s of ['slides','.work','output'])fs.mkdirSync(join(d,s))
  for(const s of ['slides/slides.md','.work/plan.json',...Object.keys(keep)])fs.writeFileSync(join(d,s),s)
  return d
}
test('reject dependencies, collisions and traversal',t=>{
  const d=project(t)
  assert.throws(()=>inspect(d,{...keep,'output/slides.pdf':'../out.pdf'}))
  assert.throws(()=>inspect(d,{...keep,'output/slides.pdf':'完成.html'}))
  fs.writeFileSync(join(d,'output/slides.html'),'<img src="../slides/images/x.png">')
  assert.throws(()=>inspect(d,keep))
})
test('require verified files and refuse changes after review',t=>{
  const d=project(t), r=inspect(d,keep)
  assert.throws(()=>finish(d,r,{}))
  const remote={files:{...r.files},local:Object.entries(keep).map(([source,name])=>({source,name,sha256:r.files[source]}))}
  for(const p in keep)delete remote.files[p]
  fs.writeFileSync(join(d,'new.txt'),'edit')
  assert.throws(()=>finish(d,r,remote))
  fs.unlinkSync(join(d,'new.txt'))
  finish(d,r,remote)
  assert.deepEqual(fs.readdirSync(d).sort(),Object.values(keep).sort())
  for(const p in keep)assert.equal(fs.readFileSync(join(d,keep[p]),'utf8'),p)
})
