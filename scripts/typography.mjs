// [minimum, normal low, standard, normal high, maximum, increment] in CSS px
export const presets={"投影用":{"A":[56,62,68,82,92,4],
"B":[32,36,38,42,48,2],
"C":[50,56,62,74,84,4],
"D":[48,52,56,60,66,2],
"E":[36,40,42,46,50,2],
"F":[34,36,38,42,46,2],
"G":[28,30,32,36,38,2],
"H":[28,28,30,32,36,2],
"I":[22,24,26,28,30,2],
"J":[68,80,92,112,128,4],
"K":[36,40,44,50,58,2],
"L":[56,64,72,84,92,4],
"M":[52,58,64,76,88,4],
"N":[50,54,60,70,82,4],
"O":[42,46,50,58,64,2],
"P":[26,28,30,34,38,2],
"Q":[20,24,24,24,28,2]},"配布・閲覧用":{"A":[46,50,54,62,70,4],
"B":[26,28,30,34,38,2],
"C":[42,46,50,58,66,4],
"D":[40,42,44,48,54,2],
"E":[28,30,32,36,40,2],
"F":[26,26,28,30,32,2],
"G":[22,24,26,28,30,2],
"H":[22,22,24,26,28,2],
"I":[18,18,20,22,24,2],
"J":[52,60,68,80,92,4],
"K":[28,30,34,38,42,2],
"L":[38,42,46,54,62,4],
"M":[40,44,48,56,64,4],
"N":[36,40,44,52,60,4],
"O":[32,36,40,46,52,2],
"P":[20,22,24,26,30,2],
"Q":[16,18,18,18,20,2]},"投影・配布兼用":{"A":[56,60,68,80,92,4],
"B":[32,36,38,42,48,2],
"C":[48,52,56,68,76,4],
"D":[44,48,50,54,60,2],
"E":[32,36,38,42,46,2],
"F":[32,32,34,36,38,2],
"G":[26,28,30,32,34,2],
"H":[26,26,28,30,32,2],
"I":[20,20,22,24,26,2],
"J":[60,72,80,96,112,4],
"K":[32,36,40,44,50,2],
"L":[46,54,58,70,78,4],
"M":[52,56,64,76,88,4],
"N":[48,56,60,72,84,4],
"O":[42,46,50,58,64,2],
"P":[26,26,28,30,34,2],
"Q":[18,20,20,20,22,2]}}

export function profile(plan){
 const priority=plan.priority??'両立'
 if(!['両立','投影','配布'].includes(priority)||(plan.level!=='投影・配布兼用'&&priority!=='両立'))throw Error('兼用の優先条件を確認')
 const ranges=presets[plan.level]
 return Object.fromEntries(Object.entries(ranges).map(([k,[min,lo,std,hi,max,step]])=>{
   if(priority==='投影'&&'DFHP'.includes(k))min=lo=std
   const start=priority==='投影'&&!'IQ'.includes(k)?hi:priority==='配布'&&!'GHIQP'.includes(k)?lo:std
   return [k,{min,lo,std,hi,max,step,start}]
 }))
}

export function mark(html,p,rules){
 const roles={vtitle:p.role==='章扉'?'C':p.role==='表紙'?'A':'D',vtext:p.layout==='cover'?'B':p.role==='行動喚起'?'O':'F',
  vlabel:'E',vnote:'H',vvalue:'J',vmetric:'K',vcell:'P',vfocus:({cover:p.role==='章扉'?'C':'A',L05Q:'M',L05A:'N'})[p.layout]||'L',vquote:'L',vcredit:'I',vsupplement:'G'}
 return html.replace(/<(?:div|span) class="([\w ]+)"(?=[ >])/g,(match,cls)=>{
   const k=cls.split(' ').map(c=>roles[c]).filter(Boolean).at(-1)
   if(!k)return match
   const {min,start}=rules[k]
   return match+' data-type="'+k+'" data-floor="'+min+'" style="font-size:var(--size-'+k+','+start+'px)" '
 })
}

// Executed inside Chrome. Measure with loaded theme fonts and preserve the input text.
export function fitPages(){
 const output=[]
 for(const root of document.querySelectorAll('.vpage[data-fit]')){
  const spec=JSON.parse(root.dataset.fit)
  if(!Number.isInteger(Number(root.dataset.page)))throw Error('ページ番号')
  const nodes=[...root.querySelectorAll('[data-type]')]
  const keys=[...new Set(nodes.map(n=>n.dataset.type))]
  for(const k of keys)if(!/^[A-Q]$/.test(k)||!['min','lo','std','hi','max','step','start'].every(f=>Number.isInteger(spec[k][f])&&spec[k][f]>0&&spec[k][f]<=180))throw Error('文字サイズ範囲')
  const sizes=Object.fromEntries(keys.map(k=>[k,spec[k].start]))
  const frame=root.getBoundingClientRect(),style=getComputedStyle(root)
  const x=parseFloat(style.paddingLeft)*frame.width/1280,y=parseFloat(style.paddingTop)*frame.height/720
  function measure(){
   let bad=false,lines=0
   for(const el of nodes){
    const r=el.getBoundingClientRect()
    if(r.left<frame.left+x-1||r.right>frame.right-x+1||r.top<frame.top+y-1||r.bottom>frame.bottom-y+1||el.scrollWidth>el.clientWidth+1&&el.clientWidth)bad=true
    if(el.dataset.type!=='J'){
     const range=document.createRange()
     range.selectNodeContents(el)
     lines+=range.getClientRects().length
    }
   }
   const rects=nodes.filter(el=>el.dataset.type!=='J').map(el=>el.getBoundingClientRect())
   for(const [i,a] of rects.entries())for(const b of rects.slice(0,i)){
    if(Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2)bad=true
   }
   return {bad,lines}
  }
  function set(k,n){sizes[k]=n;root.style.setProperty('--size-'+k,n+'px')}
  let state=measure(),compact=state.bad
  if(compact){
   root.style.setProperty('--fit-gap','16px')
   state=measure()
  }
  for(const bound of ['lo','min']){
   let more=true
   while(state.bad&&more){
    more=false
    for(const k of keys){
     const n=Math.max(spec[k][bound],sizes[k]-spec[k].step)
     if(n>=sizes[k]||k==='E'&&n<sizes.F||k==='F'&&(n<sizes.H||n<sizes.G))continue
     set(k,n);more=true;state=measure()
     if(!state.bad)break
    }
   }
  }
  if(!compact)for(const k of keys.filter(k=>'ACJLMNO'.includes(k))){
   const s=spec[k],short=nodes.filter(n=>n.dataset.type===k).every(n=>n.textContent.length<=18)
   const cap=root.dataset.priority==='配布'?s.std:short||root.dataset.priority==='投影'?s.max:s.hi
   while(sizes[k]<cap){
    const before=sizes[k]
    set(k,Math.min(cap,before+s.step))
    const trial=measure()
    if(trial.bad||trial.lines>state.lines){set(k,before);break}
    state=trial
   }
  }
  const page=Number(root.dataset.page)
  const css=Object.entries(sizes).map(([k,n])=>'--size-'+k+':'+n+'px;').join('')+(compact?'--fit-gap:16px;':'')
  output.push({page,sizes,compact,blocked:state.bad,css:'.vpage[data-page="'+page+'"]{'+css+'}'})
 }
 return output
}
