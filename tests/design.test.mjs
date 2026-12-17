import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync, writeFileSync, readFileSync, mkdirSync, copyFileSync, cpSync, existsSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {catalog, bundled, root, select} from '../scripts/themes.mjs'
import {prepare} from '../scripts/build.mjs'

const temp = () => mkdtempSync(join(tmpdir(),'投影 用-'))
const page = {title:'結果',point:'留保を維持',layout:'本文',density:'高',lines:[1,2],seconds:60}
const plan = {level:'投影用',pages:[page],limitSeconds:60}

test('keeps assigned source text, permits dense pages without figures',()=>{
  const result = prepare(plan,'半角  ABC\r\n結果は未確認。')
  assert.ok(result.notes.includes('半角  ABC\n結果は未確認。'))
  assert.deepEqual(result.extras,[])
  assert.ok(!result.outline.includes('半角'))
})
test('rejects missing, duplicated or invented source lines, invalid level and overtime',()=>{
  for(const lines of [[1],[1,1,2],[1,2,3]]) assert.throws(()=>prepare({...plan,pages:[{...page,lines}]},'a\nb'),/原稿/)
  assert.throws(()=>prepare({...plan,level:''},'a\nb'),/変換/)
  assert.throws(()=>prepare({...plan,limitSeconds:59},'a\nb'),/時間/)
})
test('finds new themes, resolves dependencies, diagnoses broken CSS registry',()=>{
  const dir = temp()
  const css = (id,from) => writeFileSync(join(dir,id+'.css'),'/* @theme '+id+' */\n@import "'+from+'";')
  css('custom','base-design')
  assert.throws(()=>catalog(dir),/base-design/)
  css('base-design','custom')
  assert.throws(()=>catalog(dir),/循環/)
  css('base-design','default')
  assert.deepEqual(catalog(dir).ids,['custom'])
  assert.deepEqual(catalog(dir).order('custom'),['base-design','custom'])
  assert.throws(()=>catalog(dir).order('missing'),/未登録/)
  writeFileSync(join(dir,'z.css'),'/* @theme custom */')
  assert.throws(()=>catalog(dir),/重複/)
  writeFileSync(join(dir,'z.css'),'/* @theme other */')
  assert.throws(()=>catalog(dir),/不一致/)
  writeFileSync(join(dir,'z.css'),'')
  assert.throws(()=>catalog(dir),/@theme/)
})
test('builds standard and optional files, protects notes, reopens copied project with custom inherited CSS',()=>{
  const dir = temp()
  for(const sub of ['.work','slides/images','input']) mkdirSync(join(dir,sub),{recursive:true})
  const md = join(dir,'slides/slides.md')
  const run = target => {
    const result = spawnSync(process.execPath,[join(root,'scripts/build.mjs'),target],{encoding:'utf8'})
    assert.equal(result.status,0,result.stderr + result.stdout)
  }
  const speech = '非公開メモ4791\n二行目'
  writeFileSync(join(dir,'.work/speech.txt'),speech)
  writeFileSync(join(dir,'.work/plan.json'),JSON.stringify(plan))
  writeFileSync(join(dir,'slides/images/test.svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"><rect width="100" height="50" fill="red"/></svg>')
  const draft = '---\nmarp: true\ntheme: theme2_lin\n---\n\n# 結果\n\n![見本](images/test.svg)\n\n$E=mc^2$\n'
  writeFileSync(md,draft)
  run(dir)
  assert.ok(!existsSync(join(dir,'output/png')))
  assert.ok(!existsSync(join(dir,'docs/構成案.md')))
  assert.ok(!existsSync(join(dir,'docs/品質検査.md')))
  assert.ok(readFileSync(join(dir,'docs/発表原稿.md'),'utf8').includes(speech))
  const html = readFileSync(join(dir,'output/slides.html'),'utf8')
  assert.ok(html.includes('../slides/images/test.svg'))
  assert.ok(!html.includes('非公開メモ4791'))
  const target = join(temp(),'移動後')
  cpSync(dir,target,{recursive:true})
  writeFileSync(join(target,'slides/themes/experiment.css'),'/* @theme experiment */\n@import "base-design";\nsection h1 { color: #18497a; }')
  writeFileSync(join(target,'slides/slides.md'),draft.replace('theme2_lin','experiment'))
  assert.deepEqual(select(join(target,'slides/slides.md')).themes,['base-design','experiment'])
  writeFileSync(join(target,'.work/plan.json'),JSON.stringify({...plan,extras:['F','H','I']}))
  run(target)
  for(const file of ['docs/構成案.md','docs/品質検査.md','output/png/slides-1.png','output/slides.pdf','slides/themes/LICENSE'])
    assert.ok(existsSync(join(target,file)),file)
  assert.ok(readFileSync(join(target,'output/slides.html'),'utf8').includes('data-theme="experiment"'))
})
