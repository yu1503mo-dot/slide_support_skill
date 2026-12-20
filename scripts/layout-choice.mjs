import {suggest} from './reading-goal.mjs'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {deck,check} from './layout.mjs'
import {profile} from './typography.mjs'

// Visible fields are a contract. Never silently drop a condition to fit a template.
const fields={
 L01:'items table',L02:'items table',L03:'quote after',L04:'items',L05Q:'question answerPage',L05A:'answer body heading',
 L06:'items table',L07:'items current',L08:'items',L09:'items',L10:'lead focus body',L11:'items',L12:'items result',
 L13:'items',L14:'lead table result',L15:'lead items',L16:'lead items result',L17:'items table image credit alt',
 L18:'items unit result',L19:'lead table highlight',L20:'items periods',L21:'items',L22:'items focus body'
}
const contentKeys=new Set(Object.values(fields).join(' ').split(' '))
const names={L01:'同じ観点の二項比較',L02:'条件と値の組',L03:'引用の逐語保持',L04:'主張を先に示す',L05Q:'独立した問い',L05A:'指定された答え',L06:'同格の三項目',L07:'章と現在位置',L08:'親見出しと補足',L09:'項目名と説明の対応',L10:'式・定義と読み方',L11:'順序がある工程',L12:'根拠から結論へ',L13:'同格の四項目',L14:'表から結論を読む',L15:'共通条件から二分岐',L16:'変更の方向と効果',L17:'資料と解釈を併置',L18:'同じ尺度の二系列',L19:'指定列を強調する表',L20:'二系列の経過',L21:'独立した指標の一覧',L22:'複数の要因と共通目標'}
const itemFields={L02:'label value join note',L08:'label points',L18:'label rows',L20:'label events',L21:'label value',L22:'label'}
const strip=s=>String(s??'').replace(/\s/gu,'')
const pairs=xs=>xs.map(x=>({label:x.label,points:[x.body]}))
const relations=['比較','並列','対応','階層','手順','分岐','変化','収束']
function infer(p,source){
 if(p.relation){
  check(relations.includes(p.relation),'relation の指定を確認')
  return [p.relation,'原稿の意味を読んで指定']
 }
 const signal=[p.point,p.title,source].join(' ')
 if(/用語|内訳|項目別|記入欄|意味を説明/.test(signal))return ['対応','説明・用語の表現']
 if(/比較|対照|比べ|違い|異なる点|一方で/.test(signal))return ['比較','比較を示す表現']
 if(/要因|観点|特徴|種類|同格/.test(signal))return ['並列','列挙を示す表現']
 return ['未指定','項目の構造と長さ']
}
export function candidates(p,level,source=''){
 if(p.layout!=='auto')return [{page:p,score:0,reason:'指定を維持'}]
 check(!p.sub&&!p.chart&&!p.vertical&&p.share==null&&!p.crop&&!p.right,'複合部品・画像加工・列指定は明示配置で制作')
 const xs=p.items,n=xs?.length||0,first=xs?.[0],out=[]
 check(xs==null||Array.isArray(xs)&&n>0,'空の項目')
 check(!p.relation||relations.includes(p.relation),'relation の指定を確認')
 function add(id,score=100,why='',changes={}){
  const page={...p,...changes,layout:id}
  const keys=fields[id].split(' ')
  if([...contentKeys].some(k=>page[k]!=null&&!keys.includes(k)))return
  if(id==='L05Q'&&(p.note||p.title&&p.title!==p.question))return
  const allowed=(itemFields[id]||(['L01','L06'].includes(id)?'label body note':'label body')).split(' ')
  if(page.items?.some(x=>x==null||typeof x==='object'&&Object.keys(x).some(k=>!allowed.includes(k))))return
  if(['L01','L06','L09','L11','L13','L15','L16','L17'].includes(id)&&!page.items?.every(v=>v?.label&&v.body))return
  if(id==='L18'&&(p.density==='低'||p.figureCount<2))return
  out.push({page,score,reason:names[id]+(why?'。'+why:'')})
 }
 if(p.relation==='手順')check(!p.lead&&!p.result&&Array.isArray(xs)&&xs.every(x=>x?.label&&x.body),'手順には段階名と説明が必要')
 if(p.quote!=null)add('L03')
 else if(p.question!=null)add('L05Q')
 else if(p.answer!=null)add('L05A')
 else if(p.current!=null)add('L07')
 else if(p.periods)add('L20')
 else if(p.highlight!=null)add('L19')
 else if(p.table&&p.lead&&p.result)add('L14')
 else if(p.image||p.table&&xs&&!first?.value&&first?.value!==0)add('L17')
 else if(p.focus!=null)add(xs?'L22':'L10')
 else if(first?.rows)add('L18')
 else if(first?.points)add('L08')
 else if(first?.value!=null)add(n<=2?'L02':'L21')
 else if(typeof first==='string'){
  check(xs.every(x=>typeof x==='string'&&x.trim()),'根拠の形式')
  if(p.result!=null)add('L12')
  else add('L04')
 }else if(p.lead!=null){
  if(p.relation==='変化'&&p.result)add('L16')
  if(p.relation==='分岐'&&!p.result)add('L15')
 }else if(xs){
  const [rel,why]=infer(p,source)
  const projected=level==='投影用'
  const longest=Math.max(...xs.map(x=>[...strip(x?.body)].length))
  const wide=longest>(projected?35:level==='配布・閲覧用'?65:48)
  const context=why+'、最長'+longest+'字'
  if(['変化','分岐','収束'].includes(rel))throw Error('共通条件・結果などの原稿上の根拠が不足')
  if(rel==='手順'){
   check(n>=2&&n<=4,'工程の数を確認')
   add('L11',100,context)
  }else{
   if(n===2&&rel!=='階層')add('L01',rel==='比較'?100:rel==='対応'?48:wide?68:85,context)
   if((n===3||n===4)&&!['階層','比較'].includes(rel))add(n===3?'L06':'L13',rel==='対応'?48:wide?68:90,context)
   if(n>=2&&n<=5&&rel!=='階層')add('L09',rel==='対応'?100:rel==='比較'?62:wide?87:72,context)
   if(n<=3&&xs.every(x=>Object.keys(x??{}).every(k=>['label','body'].includes(k)))&&!xs.some(t=>t?.note)&&xs.every(t=>t?.label&&t.body)&&!['手順','比較'].includes(rel))add('L08',rel==='階層'?100:wide?83:60,context,{items:pairs(xs)})
  }
 }
 if(p.relation){
  const compatible={手順:['L11'],変化:['L16'],分岐:['L15'],収束:['L22'],階層:['L08'],比較:['L01','L09','L14','L17','L18','L19','L20'],対応:['L01','L06','L09','L13','L08'],並列:['L01','L06','L09','L13','L08','L21']}
  check(out.every(c=>compatible[p.relation].includes(c.page.layout)),'指定した関係と項目が一致しない')
 }
 check(out.length,'内容を保てる候補なし。入力形式・意味関係を確認')
 return out.sort((a,b)=>b.score-a.score)
}

// Rank only equivalent, successfully rendered alternatives. No bonus for novelty.
export function evaluate(c,render,rules,warn=false){
 const problems=render.findings||[]
 const ids=[...new Set(problems.map(f=>f.id))]
 const fit=render.typography
 const loss=Object.entries(fit?.sizes||{}).reduce((s,[k,v])=>s+Math.max(0,(rules[k].start-v)/rules[k].step),0)
 const blocked=!!(warn||fit?.blocked||problems.some(f=>['重大','要修正','未確認'].includes(f.level))||c.page.keep?.some(x=>!strip(render.text).includes(strip(x))))
 const penalty=problems.length*9+(fit?.compact?6:0)+loss*4
 return {...c,blocked,issues:ids,penalty,final:c.score-penalty}
}

function probe(work,plan,pages){
 const dir=join(work,'layout-check')
 mkdirSync(dir,{recursive:true})
 const input=join(dir,'choices.md')
 const md=deck({...plan,pages})
 for(const s of plan.private||[])check(!s||!strip(md).includes(strip(s)),'非公開情報が候補に混入')
 writeFileSync(input,md)
 const script=fileURLToPath(new URL('render.mjs',import.meta.url))
 const run=spawnSync(process.execPath,[script,input,dir,String(pages.length),'--probe'],{encoding:'utf8',env:{...process.env,SLIDE_AUDIT:plan.level}})
 check([0,2].includes(run.status),'比較描画に失敗 '+(run.stderr||'').slice(-300))
 const report=JSON.parse(readFileSync(join(dir,'choices.json'),'utf8'))
 check(report.pages?.length===pages.length,'比較枚数の不一致')
 return report
}
export function choose(plan,speech,work,render=probe){
 const lines=speech.split(/\r?\n/)
 const choices=[],trial=[],rules=profile(plan),log=[],hints=[]
 const save=()=>writeFileSync(join(work,'layout-selection.json'),JSON.stringify(log,null,2))
 for(const [i,p] of plan.pages.entries()){
  if(p.layout==='auto')p.title ||= p.question||p.answer||p.point
  const source=(p.lines??[]).map(n=>lines[n-1]).join('\n')
  try{
   const options=candidates(p,plan.level,source)
   const goals=p.layout==='auto'?suggest(source,p.task||p.point||''):[]
   hints.push(goals)
   if(!p.relation&&options.length>1)for(const c of options){
    const signal=goals.find(h=>h.id===c.page.layout)
    if(signal){c.score+=signal.weight*3;c.reason+='。'+signal.goal}
   }
   choices.push(options)
   if(options.length>1)for(const c of options){c.index=trial.length;trial.push(c.page)}
  }catch(e){log.push({page:i+1,error:e.message});save();throw Error('p.'+(i+1)+' '+e.message)}
 }
 const report=trial.length?render(work,plan,trial):null
 const failed=[]
 const pages=choices.map((options,i)=>{
  const fixed=plan.pages[i].layout!=='auto'
  let ranked=options
  if(options.length>1){
   const original=strip(report.pages[options[0].index].text)
   ranked=options.map(c=>{
    const r=report.pages[c.index]
    const warn=report.warnings.some(w=>w.startsWith('Slide '+(c.index+1)+':'))
    const item=evaluate(c,r,rules,warn)
    if(strip(r.text)!==original){item.blocked=true;item.issues.push('表示内容の差')}
    return item
   }).sort((a,b)=>a.blocked-b.blocked||b.final-a.final)
  }
  const best=ranked[0]
  if(best.blocked)failed.push(i+1)
  const revisit=!fixed&&hints[i].length>0&&!hints[i].some(h=>best.page.layout.startsWith(h.id))
  log.push({page:i+1,reading:hints[i],revisit,mode:fixed?'指定':report&&options.length>1?'比較描画':'構造で決定',selected:best.blocked?null:best.page.layout,
   candidates:ranked.map(({page,reason,score,penalty,blocked,issues})=>({layout:page.layout,reason,score,penalty,blocked,issues}))})
  return fixed?best.page:{...best.page,reasoning:[best.page.reasoning,best.reason].filter(Boolean).join('。')}
 })
 save()
 check(!failed.length,'全候補が検査不合格。原稿を変えず確認 p.'+failed.join(','))
 return pages
}
