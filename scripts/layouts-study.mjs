// Research and reporting layouts. Render all user text with the shared escaping helpers.
export const studyIds=['L16','L17','L18','L19','L20','L21','L22']
export function studyPart(p,{div,text,check,escape}){
 const {layout:id,items:x}=p
 const req=(ok,field)=>check(ok,id+' '+field+' を確認')
 const valid=v=>typeof v==='string'&&v.trim().length>0
 const field=(c,v)=>{req(valid(v),c);return text(c,v)}
 const body=v=>field('vtext',v),label=v=>field('vlabel',v)
 const cell=v=>field('vcell',Number.isFinite(v)?String(v):v)
 const group=(c,v)=>div('study '+c,v)
 const end=()=>div('studyEnd',label(p.result))
 const count=(min,max)=>req(Array.isArray(x)&&x.length>=min&&x.length<=max&&x.every(t=>t&&typeof t==='object'&&!Array.isArray(t)),'項目数')
 const entry=t=>div('studyEntry',label(t.label)+body(t.body))
 req(valid(p.title),'title')
 if(id==='L16'){
  count(2,2)
  return group('transition',body(p.lead)+div('studyPair',x.map(entry).join(''))+end())
 }
 if(id==='L17'||id==='L19'){
  const rows=p.table
  let main=''
  if(id==='L17'&&p.image){
   req(!rows&&!p.crop&&/^images\/[\w.-]+\.(png|jpg|jpeg|svg)$/i.test(p.image)&&valid(p.alt)&&valid(p.credit),'画像・出典・説明')
   main='<img class="studyImg" src="'+escape(p.image)+'" alt="'+escape(p.alt)+'">'+field('vnote vcredit',p.credit)
  }else{
   req(!p.image&&Array.isArray(rows)&&rows.length>=2&&rows.length<=5&&rows.every(r=>Array.isArray(r)&&r.length===rows[0].length&&r.length>=(id==='L19'?3:2)&&r.length<=4),'表の行列')
   if(id==='L19')req(Number.isInteger(p.highlight)&&p.highlight>=2&&p.highlight<=rows[0].length,'強調列')
   const values=rows.map((r,i)=>r.map((v,j)=>div('studyCell'+(i?'':' studyHead')+(id==='L19'&&j===p.highlight-1?' studyKey':''),cell(v))).join('')).join('')
   main=div('studyTable',values,'style="grid-template-columns:repeat('+rows[0].length+',minmax(0,1fr))"')
  }
  if(id==='L19')return group('period',body(p.lead)+main)
  count(1,3)
  return group('evidence',div('studySource',main)+div('studyAside',x.map(entry).join('')))
 }
 if(id==='L18'){
  count(2,2)
  req(valid(p.unit)&&valid(p.note),'単位と出典')
  for(const t of x)req(Array.isArray(t.rows)&&t.rows.length>=2&&t.rows.length<=4&&t.rows.every(r=>Array.isArray(r)&&r.length===2&&valid(r[0])&&Number.isFinite(r[1])&&r[1]>=0),'非負の値と項目名')
  const flags=x.map(t=>t.rows.map(r=>r[0]))
  req(new Set(flags[0]).size===flags[0].length&&JSON.stringify(flags[0])===JSON.stringify(flags[1]),'左右の項目と順序')
  const hi=Math.max(...x.flatMap(t=>t.rows.map(r=>r[1])))||1
  const panel=t=>div('series',label(t.label)+t.rows.map(([k,n])=>div('seriesRow',cell(k)+div('track',div('fill','','style="width:'+(n/hi*100)+'%"'))+cell(n+p.unit))).join(''))
  return group('charts',div('studyPair',x.map(panel).join(''))+end())
 }
 if(id==='L20'){
  count(2,2)
  req(Array.isArray(p.periods)&&p.periods.length>=2&&p.periods.length<=4&&p.periods.every(valid)&&new Set(p.periods).size===p.periods.length,'時点')
  const lanes=x.map(t=>{
   req(Array.isArray(t.events)&&t.events.length===p.periods.length&&t.events.every(v=>v===null||valid(v)),'時点別の出来事')
   return label(t.label)+t.events.map(v=>div('event'+(v===null?' blank':''),cell(v??'—'))).join('')
  }).join('')
  return group('timeline',div('lanes',div('corner','')+p.periods.map(cell).join('')+lanes,'style="grid-template-columns:0.85fr repeat('+p.periods.length+',1fr)"'))
 }
 if(id==='L21'){
  count(6,9);req([6,9].includes(x.length)&&valid(p.note),'６件か９件、出典')
  return group('metrics',x.map(t=>div('metricBox',cell(t.label)+label(t.value))).join(''))
 }
 if(id==='L22'){
  count(2,3)
  return group('combined',div('contributors',x.map(v=>label(v.label)).join(''))+div('shared',label(p.focus)+body(p.body)))
 }
 throw Error('未対応の部品')
}
