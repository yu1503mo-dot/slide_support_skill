import {studyIds,studyPart} from './layouts-study.mjs'
import {extraLayouts,extraPart} from './layouts-extra.mjs'
import {profile,mark} from './typography.mjs'
import {readFileSync} from 'node:fs'
export const levels={'投影用':[50,34,28,44,72,56,48,6,4,3,3],'配布・閲覧用':[40,26,22,34,56,44,36,10,7,5,4],'投影・配布兼用':[48,32,26,42,64,48,40,7,5,4,3]}
export function check(ok,message){if(!ok)throw Error(message)}
export const escape=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replace(/\r?\n/g,'<br>')
const div=(cls,html,attr='')=>'<div class="'+cls+'" '+attr+'>'+html+'</div>'
const text=(cls,s)=>s==null||s===''?'':div(cls,escape(s))
const note=s=>text('vnote',s)
const allow={L01:['L02','L03'],L02:['L03'],L03:['L02'],L04:['L01','L02','L03','L06'],L05A:['L01','L02','L03'],L06:['L02','L03']}
function table(rows){
  check(rows.length>1&&rows.every(r=>r.length===rows[0].length),'表の列数')
  return div('vtable',rows.map((r,i)=>div(i?'vrow':'vrow vhead',r.map(c=>text('vcell',c??'—')||div('vcell','')).join(''))).join(''))
}
function part(p,modern=false){
  const items=p.items??[],type=p.layout
  if(studyIds.includes(type)){
    const charts=type==='L18'?2:['L17','L19'].includes(type)?1:0
    if(charts){
      check((p.figureCount==null||p.figureCount>=charts)&&({低:1,中:2,高:3}[p.density]??3)>=charts,'図表数と密度を確認')
    }
    return studyPart(p,{div,text,check,escape})
  }
  if(extraLayouts.includes(type))return extraPart(p,{div,text,table,check})
  if(['L01','L02','L06'].includes(type)){
    check(type==='L06'?items.length===3:type==='L01'?items.length===2:[1,2].includes(items.length),type+' 項目数')
    const share=p.share??50
    check([40,50,60].includes(share),'列比率')
    const columns=items.map(it=>{
      check(it.label&& (type==='L02'?it.value!=null:it.body),type+' 項目不足')
      return div('vcol',(type==='L02'?div('vmetric',escape(it.label)+'<span class="vunit">'+escape(it.join)+'<span class="vvalue">'+escape(it.value)+'</span></span>'):text('vlabel',it.label)+text('vtext',it.body))+note(it.note))
    })
    const widths=items.length===2?share+'fr '+(100-share)+'fr':'repeat('+items.length+',minmax(0,1fr))'
    return div('vcols',columns.join(''),'style="grid-template-columns:'+(p.vertical?'1fr':widths)+'"')+(p.table?table(p.table):'')
  }
  if(type==='L03') {check(p.quote,'引用不足');return text('vfocus vquote',p.quote)+text('vtext',p.after)}
  if(type==='L04'){check(p.title&&items.length>=1&&items.length<=3,'主張と根拠は1〜3件');return items.map(x=>text('vtext',x)).join('')}
  if(type==='L05Q')return text('vfocus',p.question)
  if(type==='L05A'){check(p.answer,'回答不足');return text('vfocus',p.answer)+text('vtext',p.body)}
  if(['M01','M02','M03','figure'].includes(type)){
    check(/^images\/[\w.-]+\.(png|jpg|jpeg|svg)$/i.test(p.image)&&p.alt,'画像パスまたは説明')
    check(!p.crop||(p.cropAllowed===true&&!p.record&&type!=='figure'),'切り抜き未許可または対象外')
    check(type!=='M03'||['表紙','章扉'].includes(p.role),'M03は表紙・章扉のみ')
    const img='<img class="vphoto" style="object-fit:'+(p.crop?'cover':'contain')+'" src="'+escape(p.image)+'" alt="'+escape(p.alt)+'">'
    const caption=div('vcap',text('vtitle',p.title)+text('vtext',p.body)+ (modern?text('vnote vcredit',p.credit):note(p.credit)))
    const w=p.share??50
    check([40,50,60].includes(w),'画像幅')
    return div('vmedia '+type,img+caption,'style="--cols:'+(p.right?(100-w)+'fr '+w+'fr':w+'fr '+(100-w)+'fr')+';--order:'+(p.right?2:0)+'"')
  }
  if(type==='cover') return text('vfocus',p.title)+text('vtext',p.body)
  if(type==='table') return table(p.table)
  throw Error('標準外の部品 '+type)
}
export function deck(plan){
 const {theme,level,pages}=plan
 check(/^[\w-]+$/.test(theme)&&Object.hasOwn(levels,level)&&pages.length,'テーマ・変換レベル・ページを指定')
 const [h,b,n,v,x,y,g]=levels[level]
 const css=readFileSync(new URL('layout.css',import.meta.url),'utf8')+(pages.some(p=>extraLayouts.includes(p.layout))?'\n'+readFileSync(new URL('layouts-extra.css',import.meta.url),'utf8'):'')
 const modern=plan.typography==='v1'
 check(plan.typography==null||modern,'未対応の文字設定')
 const rules=modern?profile(plan):null
 const studyCSS=pages.some(p=>studyIds.includes(p.layout))?'\n'+readFileSync(new URL('layouts-study.css',import.meta.url),'utf8'):''
 const answers=new Map()
 const slides=pages.map((p,i)=>{
   if(p.layout==='L05Q'){
     const a=p.answerPage-1
     check(p.question&&a>i&&pages[a]?.layout==='L05A'&&!answers.has(a)&&!p.sub&&!p.note&&!p.body,'問いと回答の対応 '+(i+1))
     answers.set(a,{i,q:p.question})
   }
   const pair=answers.get(i)
   if(p.layout==='L05A')check(pair,'問いなしの回答')
   const title=pair?(i-pair.i>1?pair.q:p.heading):p.title
   const inside=['M01','M02','M03','figure','cover','L05Q'].includes(p.layout)
   let body=div('vmain',part(p,modern))
   if(p.sub){
     const ratio=p.ratio??70,side=p.side??'bottom'
     check(allow[p.layout]?.includes(p.sub.layout)&&!p.sub.sub&&[80,70,60].includes(ratio)&&['right','bottom'].includes(side),'主部品と補助部品の組み合わせ')
     body=div('vsplit',body+div('vsub',part(p.sub,modern)+note(p.sub.note)),'style="grid-template-'+(side==='right'?'columns':'rows')+':'+ratio+'fr '+(100-ratio)+'fr"')
   }
   if(modern){
     const content=(!inside?text('vtitle',title):'')+body+(p.noteRole==='補足'?text('vnote vsupplement',p.note):note(p.note))
     return div('vpage '+p.layout+(p.vertical?' vertical':''),mark(content,p,rules),'data-page="'+(i+1)+'" data-priority="'+(plan.priority??'両立')+'" data-fit="'+escape(JSON.stringify(rules))+'"')
   }
   return div('vpage '+p.layout+(p.vertical?' vertical':''),(!inside?text('vtitle',title):'')+body+note(p.note),'data-page="'+(i+1)+'"')
 })
 return ['---','marp: true','theme: '+theme,'size: 16:9','paginate: false','---','','<style>',css+studyCSS+(modern?'\nsection .vpage[data-fit],.vpage[data-fit] .vmain,.vpage[data-fit] .vsub{gap:var(--fit-gap,24px)}':''),
 'section .vpage{--h:'+h+'px;--b:'+b+'px;--n:'+n+'px;--v:'+v+'px;--x:'+x+'px;--y:'+y+'px;--g:'+g+'px}', '</style>','',slides.join('\n\n---\n\n'),''].join('\n')
}
