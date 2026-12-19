import {generate} from './samples.mjs'
import { readdirSync, readFileSync, existsSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { load } from 'js-yaml'

const here = fileURLToPath(import.meta.url)
export const root = dirname(dirname(here))
export const bundled = join(root, 'デザインテーマ集')
const legacy = join(root,'assets/themes')
const builtin = new Set(['default', 'gaia', 'uncover'])

export function catalog(dir = bundled) {
  const map = new Map()
  const paths=Object.create(null), info=Object.create(null)
  const files = readdirSync(dir,{recursive:true}).filter(x=>/\.css$/i.test(x)).sort().map(x=>join(dir,x))
  if(dir===bundled && existsSync(legacy)) for(const file of readdirSync(legacy).filter(x=>/\.css$/i.test(x))) {
    const old=join(legacy,file), current=files.find(x=>basename(x)===file)
    if (!current) files.push(old)
    else if (readFileSync(current,'utf8').replaceAll('\r','')!==readFileSync(old,'utf8').replaceAll('\r','')) throw Error('旧テーマと競合 '+file)
  }
  for (const path of files) {
    const file=basename(path), css = readFileSync(path,'utf8')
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
    paths[id]=path
    info[id]={分類:basename(dirname(path)),...Object.fromEntries([...css.matchAll(/^\s*\*?\s*(主な用途|その他の用途|印象|得意な表現|注意点)[：:]([^\n]+)/gm)].map(m=>[m[1],m[2].trim()]))}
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
  const pref=['theme1_base','theme2_lin','academic','business','learning','natural']
  ids.sort((a,b)=>(pref.indexOf(a)+1||999)-(pref.indexOf(b)+1||999))
  return { ids, order, dir, paths, info }
}

export function select(input) {
  const match = readFileSync(input, 'utf8').match(/^\uFEFF?---[ \t]*\r?\n([\s\S]*?)\r?\n---[ \t]*\r?$/m)
  const name = match && load(match[1])?.theme
  if (typeof name !== 'string' || !/^[\w-]+$/.test(name)) throw Error('先頭のYAMLに theme を指定してください')
  const local = join(dirname(input), 'themes')
  const dir = existsSync(join(local, name + '.css')) ? local : bundled
  const {order,paths}=catalog(dir)
  const themes = order(name)
  return { name, themes, dir, paths }
}

if (process.argv[1] && resolve(process.argv[1]) === here) {
  const [out,...requested]=process.argv.slice(2)
  const {ids,info}=catalog()
  for (const [i,id] of ids.entries()) console.log(i+1,id,JSON.stringify(info[id]))
  if(out) await generate(out,requested,process.env.SLIDE_LEVEL)
}
