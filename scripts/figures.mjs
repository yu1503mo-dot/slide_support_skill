import {escape as e,check} from './layout.mjs'
const text=(x,y,t,anchor='middle')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'">'+e(t)+'</text>'
const line=(x,y,a,b)=>'<path stroke="#35475b" stroke-width="3" d="M'+x+' '+y+' L'+a+' '+b+'"/>'
const rect=(x,y,w,h,c)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+c+'"/>'
const colors=['#135878','#b34c23','#246952','#644ca1']
export function figure({kind,rows,unit,xUnit,series}){
 check(rows?.length>0&&rows.every(Array.isArray),'図表のデータ不足')
 let out=''
 const dx=960/rows.length
 if(kind==='tree'){
   const names=rows.map(r=>r[0])
   check(new Set(names).size===names.length&&rows.filter(r=>r[1]==null).length===1,'単一の根が必要')
   const depth=(name,path=[])=>{
     check(names.includes(name)&&!path.includes(name),'親の欠落・循環')
     const parent=rows[names.indexOf(name)][1]
     return parent==null?0:1+depth(parent,[...path,name])
   }
   const d=names.map(n=>depth(n))
   const xy=d.map((v,i)=>[1120*(d.slice(0,i).filter(t=>t===v).length+.5)/d.filter(t=>t===v).length,52+v*320/Math.max(...d,1)])
   rows.forEach(([n,parent],i)=>{
     const [x,y]=xy[i]
     check([...n].length*30<1120/d.filter(t=>t===d[i]).length,'ラベルが長すぎます')
     if(parent!=null){const [a,b]=xy[names.indexOf(parent)];out+=line(a,b+12,x,y-32)}
     out+=text(x,y,n)
   })
 }else{
   check(unit&&rows.every(r=>r.length>=2&&r.slice(1).every(Number.isFinite)),'単位・数値を確認。欠測の補完不可')
   if(kind==='stack'){
     check(series?.length>=2&&series.length<=4&&rows.every(r=>r.length===series.length+1&&r.slice(1).every(x=>x>=0)&&Math.abs(r.slice(1).reduce((a,b)=>a+b,0)-100)<1e-6),'構成比の合計と系列を確認')
     series.forEach((s,i)=>{const x=180+i*225;out+=rect(x,18,27,27,colors[i])+text(x+36,43,s,'start')})
     rows.forEach(([label,...values],i)=>{
       const y=75+330*(i+.5)/rows.length
       out+=text(155,y+10,label,'end')
       let x=180
       values.forEach((v,j)=>{const w=v*9;check(!v||w>String(v).length*18+25,'割合ラベルが重なるため表を検討');out+=rect(x,y-28,w,56,colors[j]);if(v)out+='<g fill="white">'+text(x+w/2,y+10,v+'%')+'</g>';x+=w})
     })
   }else{
     check(['bar','line','scatter'].includes(kind),'グラフ種類')
     const scatter=kind==='scatter'
     check(rows.every(r=>r.length===2)&&(!scatter||xUnit&&rows.every(r=>Number.isFinite(r[0]))),'座標を確認')
     const ys=rows.map(r=>r[1]),xs=rows.map(r=>r[0])
     const min=Math.min(0,...ys),max=Math.max(0,...ys),lo=scatter?Math.min(...xs):0,hi=scatter?Math.max(...xs):0
     const Y=v=>315-(v-min)*230/(max-min||1)
     const X=(x,i)=>scatter?125+(x-lo)*900/(hi-lo||1):100+dx*(i+.5)
     out+=text(90,35,unit,'start')+line(100,62,100,333)+line(100,Y(0),1060,Y(0))
     for(const v of new Set([0,min,max]))out+=text(90,Y(v)+8,v,'end')
     if(scatter)out+=text(125,374,lo)+text(1025,374,hi)+text(575,404,xUnit)
     rows.forEach(([label,val],i)=>{
       const x=X(label,i),y=Y(val)
       if(!scatter)out+=text(x,377,label)+text(x,y+(val<0?32:-14),val)
       if(kind==='bar')out+=rect(x-dx*.25,Math.min(y,Y(0)),dx*.5,Math.abs(y-Y(0)),colors[0])
       else{
         if(i&&!scatter)out+=line(X(xs[i-1],i-1),Y(ys[i-1]),x,y)
         out+='<circle cx="'+x+'" cy="'+y+'" r="9" fill="#136c75"/>'
       }
     })
   }
 }
 return '<svg xmlns="http://www.w3.org/2000/svg" width="1120" height="420" viewBox="0 0 1120 420" fill="#192e43" font-family="sans-serif" font-size="30">'+out+'</svg>'
}
