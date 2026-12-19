import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join,basename} from 'node:path'
import {homedir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {check} from './layout.mjs'
export const compact=x=>String(x??'').replace(/\s/gu,'')
export const count=x=>[...compact(x)].length
const codes=Array.from({length:12},(_,i)=>'T'+String(i+1).padStart(2,'0'))
function stats(source,screen){
 const retained=source?Math.round(screen*1000/source)/10:null
 return {source,screen,retained,reduced:source?+(100-retained).toFixed(1):null}
}
export function metrics(plan,lines,pages){
 const sums=Object.fromEntries([...codes,'未分類'].map(k=>[k,[0,0]]))
 const perPage=plan.pages.map((p,i)=>{
   const src=(p.lines||[]).map(n=>lines[n-1]).join('')
   const dst=pages[i].text
   for(const [k,raw] of [src,dst].entries()){
     let remaining=compact(raw)
     for(const item of p.map||[]){
       check(codes.includes(item.type),'分類コード '+item.type)
       const part=compact(k?item.screen:item.source)
       if(!part)continue
       check(remaining.includes(part),'分類範囲の重複・不一致 p.'+(i+1)+' '+item.type)
       remaining=remaining.replace(part,'')
       sums[item.type][k]+=count(part)
     }
     sums['未分類'][k]+=count(remaining)
   }
   return stats(count(src),count(dst))
 })
 return {total:stats(count(lines.join('')),count(pages.map(x=>x.text).join(''))),perPage,types:Object.fromEntries(Object.entries(sums).map(([k,v])=>[k,stats(...v)]))}
}
export function compare(stage,previous){
 const local=join(homedir(),'.cache/codex-runtimes/codex-primary-runtime/dependencies/python/python.exe')
 const python=process.env.SLIDE_PYTHON||(existsSync(local)?local:'python')
 const r=spawnSync(python,[fileURLToPath(new URL('compare.py',import.meta.url)),stage,...(previous?[previous]:[])],{encoding:'utf8',timeout:180000})
 if(r.status!==0){console.error(r.error||r.stderr);return null}
 return JSON.parse(r.stdout)
}
export function audit(plan,speech,stage,work,result){
 const lines=speech?speech.split('\n'):[]
 const html=readFileSync(join(stage,'slides.html'),'utf8')
 for(const privateText of plan.private||[])if(privateText&&compact(html).includes(compact(privateText)))throw Error('重大 K05 非公開情報の混入。配布を停止')
 const metricsByPage=metrics(plan,lines,result.pages)
 const previous=plan.previous
 if(previous)check(existsSync(previous),'前版の画像フォルダを確認')
 const pdf=compare(stage,previous)
 const review=[]
 const issues=[]
 const stop=[]
 for(const [i,target] of result.pages.entries()){
   const p=plan.pages[i],n=i+1,output=compact(target.text)
   const raise=(level,id,what)=>target.findings.push({level,id,what})
   for(const phrase of [...(p.keep||[]),p.quote,p.question].filter(Boolean))if(!output.includes(compact(phrase)))raise('重大','K03','保持表現の不一致')
   const original=(p.lines||[]).map(l=>lines[l-1]).join('')
   if(original){
     const numbers=s=>compact(s).normalize('NFKC').match(/(?:約|最大|最低)?\d+(?:[.,]\d+)*(?:万円|円|人|分|年|月|時間|日|%|秒|回|食|件|kg|cm)?/g)||[]
     for(const val of new Set(numbers(output)))if(!numbers(original).includes(val))raise('注意','K02','元資料と要照合 '+val)
     if(p.title&&p.layout!=='L05Q'&&output.includes(compact(p.title))&&!compact(original).includes(compact(p.title)))raise('注意','K03','見出しの原文箇所を確認')
   }
   if(p.layout==='L05Q'&&p.answerPage-n>=4)raise('注意','L05','回答までの間隔を確認')
   const cmp=pdf?.[i]
   if(!cmp)raise('未確認','PDF','PDF照合不能')
   else{
    if(cmp.text!=='一致')raise('注意','PDF','抽出文字 '+cmp.text)
    if(cmp.pdf.pixels)raise('注意','画像差分','PDFとHTMLの比較画像を確認')
    if(previous&&!cmp.before)raise('未確認','前版','比較元なし')
    if(cmp.before?.pixels&&!plan.changed?.includes(n))raise('要修正','指定外','前版との差分あり')
   }
   for(const warning of result.warnings.filter(w=>w.startsWith('Slide '+n+':')))raise('要修正','描画',warning)
   const hash=createHash('sha256').update(readFileSync(join(stage,'slides-'+n+'.png'))).update(cmp?readFileSync(join(stage,'pdf-'+n+'.png')):'unverified').update(JSON.stringify([target.findings,original,p.map,p.lines,p.point,p.keep,plan.level,plan.theme,plan.private,plan.materials,plan.changed,plan.previous])).digest('hex')
   const accepted=p.checked===hash&&p.reason?.trim()&&p.verdict==='合格'
   review.push({page:n,hash,status:accepted?'合格':p.verdict==='要修正'?'要修正':'未確認',reason:accepted?p.reason:'',findings:target.findings})
   for(const f of target.findings)if(['重大','未確認'].includes(f.level))stop.push('p.'+n+' '+f.id+' '+f.what)
   if(!accepted)issues.push('p.'+n+' 描画結果と原稿を確認')
 }
 const record={preview:basename(stage),metrics:metricsByPage,pdf,review,stop,issues}
 writeFileSync(join(work,'inspection.json'),JSON.stringify(record,null,2))
 console.log('文字数・割合',metricsByPage.total,'確認待ち',issues.length,'配布停止',stop)
 return record
}
