import { readdirSync, readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { load } from 'js-yaml'

const here = fileURLToPath(import.meta.url)
export const root = dirname(dirname(here))
export const bundled = join(root, 'assets/themes')
const builtin = new Set(['default', 'gaia', 'uncover'])

export function catalog(dir = bundled) {
  const map = new Map()
  for (const file of readdirSync(dir).filter(x => /\.css$/i.test(x)).sort()) {
    const css = readFileSync(join(dir, file), 'utf8')
    const ids = [...css.matchAll(/\/\*[\s*]*@theme\s+([a-zA-Z0-9_-]+)\s*\*\//g)]
    if (ids.length !== 1) throw Error(file + ': /* @theme name */ が一つ必要です')
    const id = ids[0][1]
    if (map.has(id) || builtin.has(id)) throw Error(file + ': テーマ名重複 ' + id)
    if (file !== id + '.css') throw Error(file + ': ファイル名と @theme が不一致 ' + id)
    const imports = [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/@import\s+([^;]+);/gi)]
    const parents = imports.map(m => {
      const match = m[1].trim().match(/^["']([\w-]+)["']$/)
      if (!match) throw Error(file + ': 継承元をテーマ名で指定してください ' + m[1])
      return match[1]
    })
    map.set(id, parents)
  }
  const order = id => {
    const done = new Set()
    function visit(name, path) {
      if (builtin.has(name) || done.has(name)) return
      if (!map.has(name) || path.includes(name)) {
        throw Error((map.has(name) ? '継承の循環 ' : 'テーマ未登録または継承元なし ') +
          [...path,name].map(x => x + '.css').join(' → '))
      }
      for (const parent of map.get(name)) visit(parent, [...path, name])
      done.add(name)
    }
    visit(id, [])
    return [...done]
  }
  for (const id of map.keys()) order(id)
  const ids = [...map.keys()].filter(x => x !== 'base-design')
  return { ids, order, dir }
}

export function select(input) {
  const match = readFileSync(input, 'utf8').match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?$/m)
  const name = match && load(match[1])?.theme
  if (typeof name !== 'string' || !/^[\w-]+$/.test(name)) throw Error('先頭のYAMLに theme を指定してください')
  const local = join(dirname(input), 'themes')
  const dir = existsSync(join(local, name + '.css')) ? local : bundled
  const themes = catalog(dir).order(name)
  return { name, themes, dir }
}

if (process.argv[1] && resolve(process.argv[1]) === here) {
  const [out,...requested] = process.argv.slice(2)
  const { ids } = catalog()
  if (requested.some(id => !ids.includes(id))) throw Error('未登録のテーマです')
  for (const [index,id] of ids.entries()) {
    console.log(index + 1, id)
    if (!out || (requested.length && !requested.includes(id))) continue
    mkdirSync(out, {recursive:true})
    const sample = readFileSync(join(root,'examples/demo.md'),'utf8')
      .replace(/^theme: .+$/m, 'theme: ' + id)
      .replace('<!-- _class: lin-summary -->', id === 'theme2_lin' ? '<!-- _class: lin-summary -->' : '<!-- _class: summary -->')
      .replace('# 5人が', id === 'theme1_base' ? '<div class="slide-kicker">貸出記録</div>\n\n# 5人が' : '# 5人が')
    const file = join(out, id + '.md')
    writeFileSync(file, sample)
    const run = spawnSync(process.execPath,[join(root,'scripts/render.mjs'),file,out,'3'],{stdio:'inherit'})
    if (run.status !== 0 && run.status !== 2) process.exit(run.status || 1)
    if (run.status) process.exitCode = 2
  }
}
