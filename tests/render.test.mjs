import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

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
