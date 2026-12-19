// Independent of the theme. Existing text classes keep typography and geometry checks active.
export const extraLayouts=['L07','L08','L09','L10','L11','L12','L13','L14','L15']
export function extraPart(p,{div,text,table,check}){
 const {layout:id,items:xs}=p
 const valid=x=>typeof x==='string'&&!!x.trim()
 const need=(x,key)=>check(valid(x),id+' '+key+' が必要')
 const range=(lo,hi)=>check(Array.isArray(xs)&&xs.length>=lo&&xs.length<=hi,id+' 項目数 '+lo+'〜'+hi)
 const body=x=>text('vtext',x)
 const label=x=>text('vlabel',x)
 const block=(c,x)=>div('lx '+c,x)
 const row=(it,i)=>{
   need(it?.label,'項目名');need(it?.body,'説明')
   return div('lxentry',label(it.label)+body(it.body))
 }
 const lead=()=>{need(p.lead,'導入');return body(p.lead)}
 const result=()=>{need(p.result,'結論');return div('lxresult',label(p.result))}
 need(p.title,'見出し')
 if(id==='L07'){
   range(2,6)
   check(Number.isInteger(p.current)&&p.current>=1&&p.current<=xs.length,'L07 現在位置')
   return block('lxagenda',xs.map((s,i)=>{
     need(s,'章名')
     return div('lxstep'+(i+1===p.current?' lxhere':''),body(s),i+1===p.current?'aria-current="step"':'')
   }).join(''))
 }
 if(id==='L08'){
   range(1,3)
   return block('lxoutline',xs.map(it=>{
     need(it?.label,'親見出し')
     check(Array.isArray(it.points)&&it.points.length>=1&&it.points.length<=3&&it.points.every(valid),'L08 子項目')
     return div('lxgroup',label(it.label)+it.points.map(s=>div('lxbullet',body(s))).join(''))
   }).join(''))
 }
 if(id==='L09'){range(2,5);return block('lxrows',xs.map(row).join(''))}
 if(id==='L10'){
   need(p.focus,'式または定義');need(p.body,'読み方')
   return block('lxdefinition',lead()+div('lxformula',label(p.focus))+body(p.body))
 }
 if(id==='L11'||id==='L13'||id==='L15'){
   const fork=id==='L15',grid=id==='L13'
   range(grid?4:2,fork?2:4)
   const entries=div('lxentries',xs.map(row).join(''))
   return block(fork?'lxfork':grid?'lxgrid':'lxprocess',(fork?div('lxparent',lead()):'')+entries)
 }
 if(id==='L12'){
   range(1,3);check(xs.every(valid),'L12 根拠')
   return block('lxevidence',xs.map(body).join('')+result())
 }
 if(id==='L14'){
   check(Array.isArray(p.table)&&p.table.length>=2&&p.table.length<=6&&p.table.every(r=>Array.isArray(r)&&r.length>=2&&r.length<=5&&r.every(v=>typeof v==='string'||Number.isFinite(v))),'L14 表の範囲')
   return block('lxtable',lead()+table(p.table)+result())
 }
 throw Error('未対応の部品 '+id)
}
