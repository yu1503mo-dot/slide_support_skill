// Store a reviewed, dedicated Marp project. No repository defaults in the distribution.
import * as fs from 'node:fs'
import {join,resolve,dirname,basename} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'

const here=fileURLToPath(import.meta.url)
const json=p=>JSON.parse(fs.readFileSync(p,'utf8').replace(/^\uFEFF/,''))
function check(ok,msg){if(!ok) throw Error(msg)}
function segment(s){
  check(typeof s==='string' && /^[\p{L}\p{M}\p{N}_ .()（）-]+$/u.test(s) && !s.startsWith('.') && !/[ .]$/.test(s),'名前を確認: '+s)
  return s
}
function scan(dir,prefix=''){
  check(fs.lstatSync(dir).isDirectory(),'実フォルダを指定してください')
  return fs.readdirSync(dir,{withFileTypes:true}).flatMap(e=>{
    const p=prefix+e.name
    check(!/^(\.git.*|\.env.*|\.ssh|node_modules|.*\.(pem|key|pfx)|id_rsa|id_ed25519)$/i.test(e.name) && !e.name.includes('\\'),'対象外: '+p)
    if(e.isDirectory())return scan(join(dir,e.name),p+'/')
    check(e.isFile(),'リンク等は保存できません: '+p)
    return [p]
  }).sort()
}
function fingerprint(dir,p){
  const data=fs.readFileSync(join(dir,p))
  return createHash('sha256').update(data).digest('hex')
}
function snapshot(dir){
  return Object.fromEntries(scan(dir).map(p=>[p,fingerprint(dir,p)]))
}
export function inspect(dir,keep){
  const files=snapshot(dir)
  for(const p of ['slides/slides.md','.work/plan.json','output/slides.pdf','output/slides.html'])
    check(files[p],'案件データ不足: '+p)
  check(keep['output/slides.pdf'] && Object.keys(keep).some(p=>p.startsWith('output/') && p.endsWith('.html')),'PDF・HTMLを指定してください')
  const names=new Set()
  for(const [p,name] of Object.entries(keep)){
    const id=segment(name).toLowerCase()
    check(files[p] && !fs.existsSync(join(dir,name)) && !names.has(id),'不足・競合: '+name)
    names.add(id)
    if(p.endsWith('.html')){
      const html=fs.readFileSync(join(dir,p),'utf8')
      check(!/<img\b[^>]*?\bsrc=["'](?!data:)/i.test(html) && !/url\(\s*["']?(?:\.\.?\/|images\/)/i.test(html),'HTMLの画像を埋め込んでください: '+p)
    }
  }
  return {files,keep}
}
function git(cwd,...args){
  const r=spawnSync('git',['-c','core.autocrlf=false','-c','core.hooksPath='+join(cwd,'.git','disabled-hooks'),...args],{
    cwd,encoding:'utf8',env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'never',GIT_NO_REPLACE_OBJECTS:'1'}})
  check(r.status===0,r.stderr||'Git failed')
  return r.stdout.trim()
}
function temp(fn){
  const parent=fs.realpathSync(tmpdir())
  const path=fs.mkdtempSync(join(parent,'marp-vault-'))
  try{return fn(path)}finally{
    check(dirname(fs.realpathSync(path))===parent && basename(path).startsWith('marp-vault-'),'一時領域を確認')
    fs.rmSync(path,{recursive:true,force:true,maxRetries:3})
  }
}
function fetchMain(path,url){
  git(path,'init','-q','-b','main')
  git(path,'remote','add','origin',url)
  check(git(path,'remote','get-url','--push','origin')===url && git(path,'remote','get-url','origin')===url,'URLの書き換えがあります')
  git(path,'fetch','-q','--depth=1','origin','refs/heads/main')
  const head=git(path,'rev-parse','FETCH_HEAD')
  git(path,'update-ref','HEAD',head)
  git(path,'read-tree',head)
  return head
}
function same(a,b){check(JSON.stringify(a)===JSON.stringify(b),'ファイルの増減または内容の変化があります')}
function copy(src,dst,p){
  fs.mkdirSync(dirname(join(dst,p)),{recursive:true})
  fs.copyFileSync(join(src,p),join(dst,p),fs.constants.COPYFILE_EXCL)
}
function restore(url,key,fn){
  return temp(path=>{
    const head=fetchMain(path,url)
    git(path,'restore','--worktree','--',key)
    const dir=join(path,key)
    const info=json(join(dir,'manifest.json'))
    const data=join(dir,'project')
    same(info.files,snapshot(data))
    return fn(data,info,head)
  })
}
function archiveInfo(review){
  const {files,keep}=review
  return {files:Object.fromEntries(Object.entries(files).filter(([p])=>!Object.hasOwn(keep,p))),
    local:Object.entries(keep).map(([source,name])=>({source,name,sha256:files[source]}))}
}
export function finish(dir,review,verified){
  same(archiveInfo(review),verified)
  same(review,inspect(dir,review.keep))
  for(const [p,name] of Object.entries(review.keep)){
    fs.copyFileSync(join(dir,p),join(dir,name),fs.constants.COPYFILE_EXCL)
    check(fingerprint(dir,name)===review.files[p],'完成品の照合失敗')
  }
  const empty=new Set()
  for(const [p,hash] of Object.entries(review.files)){
    const target=join(dir,p)
    check(fs.lstatSync(target).isFile() && fs.realpathSync(target)===target && fingerprint(dir,p)===hash,'変更あり: '+p)
    if(Object.hasOwn(review.keep,p))check(fingerprint(dir,review.keep[p])===hash,'完成品に変更あり')
    fs.unlinkSync(target)
    for(let d=dirname(target);d!==dir;d=dirname(d))empty.add(d)
  }
  for(const d of [...empty].sort((a,b)=>b.length-a.length))if(!fs.readdirSync(d).length)fs.rmdirSync(d)
}
function run(){
  const [mode,folder,id,option,confirmed]=process.argv.slice(2)
  const dir=resolve(folder)
  const key='projects/'+segment(id)
  if(mode==='plan'){
    console.log(JSON.stringify(inspect(dir,json(option)),null,2))
    return
  }
  const config=json(join(dirname(here),'../archive.local.json'))
  const repo=config.repository
  check(/^[\w.-]+\/[\w.-]+$/.test(repo) && !repo.toLowerCase().endsWith('/slide_support_skill') && /^\d+$/.test(String(config.id)) && confirmed==='private:'+repo+':'+config.id,'非公開の保管先・IDを再確認してください')
  const url='https://github.com/'+repo+'.git'
  if(mode==='restore'){
    check(!fs.existsSync(dir),'新規の復元先を指定してください')
    return restore(url,key,(data,info,head)=>{
      fs.mkdirSync(dir)
      for(const p of Object.keys(info.files))copy(data,dir,p)
      same(info.files,snapshot(dir))
      console.log('復元完了',head,dir)
    })
  }
  check(['save','finish'].includes(mode),'plan / save / finish / restore')
  const review=json(option)
  same(review,inspect(dir,review.keep))
  const info=archiveInfo(review)
  if(mode==='save')temp(path=>{
    fetchMain(path,url)
    check(!git(path,'ls-tree','HEAD','--',key),'既存の案件です。別の版名を指定してください')
    const dst=join(path,key)
    for(const p of Object.keys(info.files))copy(dir,join(dst,'project'),p)
    same(info.files,snapshot(join(dst,'project')))
    fs.writeFileSync(join(dst,'manifest.json'),JSON.stringify(info,null,2)+'\n')
    git(path,'add','-f','--',key)
    git(path,'commit','-q','-m','Archive '+id,'--',key)
    git(path,'push','origin','HEAD:refs/heads/main')
  })
  restore(url,key,(_,remote,head)=>{
    same(info,remote)
    console.log('照合済み',key,head,Object.keys(info.files).length)
    if(mode==='finish')finish(dir,review,remote)
  })
}
if(process.argv[1] && resolve(process.argv[1])===here)run()
