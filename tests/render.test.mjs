import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

test('bundled lesson renders three pages without warnings', () => {
  const dir = mkdtempSync(join(tmpdir(), '授業 見本-'))
  const run = spawnSync(process.execPath, ['scripts/render.mjs', 'examples/demo.md', dir, '3'], { encoding: 'utf8' })
  assert.equal(run.status, 0, run.stderr + run.stdout)
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'demo.json'))), { count: 3, warnings: [] })
  assert.ok(readFileSync(join(dir, 'demo.html'), 'utf8').includes('図書館の貸出記録'))
  assert.equal(readFileSync(join(dir, 'demo.pdf')).subarray(0, 4).toString(), '%PDF')
  for (const n of [1, 2, 3]) {
    const png = readFileSync(join(dir, 'demo-' + n + '.png'))
    assert.equal(png.readUInt32BE(16), 1280)
    assert.equal(png.readUInt32BE(20), 720)
  }
})

test('flags heading wraps, overlap, cropped code and a wrong page count', () => {
  const dir = mkdtempSync(join(tmpdir(), 'layout-'))
  const input = join(dir, 'check.md')
  writeFileSync(input, [
    '---', 'marp: true', 'theme: theme2_lin', '---', '',
    '# Title<br>second line', '',
    '<p style="margin-top:-65px">Overlapping text</p>', '',
    '<pre style="width:100px;white-space:pre;overflow:hidden">' + 'W'.repeat(80) + '</pre>'
  ].join('\n'))
  const run = spawnSync(process.execPath, ['scripts/render.mjs', input, dir, '2'], { encoding: 'utf8' })
  assert.equal(run.status, 2, run.stderr + run.stdout)
  const report = JSON.parse(readFileSync(join(dir, 'check.json')))
  for (const message of ['Expected 2 slides, got 1', 'Slide 1: multiline heading',
    'Slide 1: heading overlaps P', 'Slide 1: horizontal overflow: PRE'])
    assert.ok(report.warnings.includes(message), JSON.stringify(report))
})

for (const theme of ['theme1_base', 'theme2_lin']) {
  test(theme + ' renders two pages and catches a missing image', () => {
    const dir = mkdtempSync(join(tmpdir(), 'marp test-'))
    const input = join(dir, 'demo.md')
    writeFileSync(input, ['---', 'marp: true', 'theme: ' + theme, '---', '',
      '<!-- _class: cover -->', '', '# 研究発表', '', '---', '', '# 実験結果', '',
      '![figure](missing-image.png)'].join('\n'))
    const run = spawnSync(process.execPath, ['scripts/render.mjs', input, dir, '2'], { encoding: 'utf8' })
    assert.equal(run.status, 2, run.stderr + run.stdout)
    const file = ext => readFileSync(join(dir, 'demo' + ext))
    assert.deepEqual(JSON.parse(file('.json')), { count: 2, warnings: ['Slide 2: missing image'] })
    assert.ok(file('.html').includes('data-theme="' + theme + '"'))
    assert.equal(file('.pdf').subarray(0, 4).toString(), '%PDF')
    for (const n of [1, 2]) assert.equal(file('-' + n + '.png').readUInt32BE(0), 0x89504e47)
  })
}
