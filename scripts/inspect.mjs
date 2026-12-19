// Runs in the rendered page. Return geometry separately from private source data.
export function inspect(s,limits){
 const [h,b,n,v,x,y,g,one,two,three,notes]=limits
 const root=s.querySelector('.vpage')
 const frame=s.getBoundingClientRect(),sx=1280/frame.width,sy=720/frame.height
 const rect=r=>({x:(r.left-frame.left)*sx,y:(r.top-frame.top)*sy,w:r.width*sx,h:r.height*sy})
 const findings=[],runs=[],lines=[]
 const add=(level,id,what,box)=>findings.push({level,id,what,box})
 const gap=(value,min,box)=>{if(value+0.01<min)add(value<min*.8?'要修正':'注意','space',value.toFixed(1)+'px / '+min+'px',box)}
 if(root){
  for(const col of root.querySelectorAll('.vcols,.vsplit,.vmedia.M01')){
   const cs=getComputedStyle(col)
   if(cs.gridTemplateColumns.split(' ').length>1)gap(parseFloat(cs.columnGap),g,rect(col.getBoundingClientRect()))
  }
  for(const el of root.querySelectorAll('.vtitle,.vfocus,.vtext,.vnote,.vcell,.vmetric,.vlabel,.vvalue')){
   const box=rect(el.getBoundingClientRect()),sz=parseFloat(getComputedStyle(el).fontSize)
   const min=Number(el.dataset.floor)||(el.matches('.vtitle')?h:el.matches('.vvalue')?v:el.matches('.vnote')?n:b)
   if(sz+.01<min)add(el.matches('.vtitle')?'注意':'要修正','font',sz+'px / '+min+'px',box)
   const byLine=[]
   const tree=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),rg=document.createRange()
   while(tree.nextNode()){
    const nd=tree.currentNode
    for(let i=0;i<nd.length;){
     const start=i;i+=nd.data.codePointAt(i)>65535?2:1
     rg.setStart(nd,start);rg.setEnd(nd,i)
     const r=rect(rg.getBoundingClientRect())
     if(!r.w||!r.h)continue
     const prev=byLine.at(-1)
     if(prev&&Math.min(prev.y+prev.h,r.y+r.h)-Math.max(prev.y,r.y)>.4*Math.min(prev.h,r.h)){
       prev.text+=rg.toString();prev.w=Math.max(prev.w,r.x+r.w-prev.x)
     }else byLine.push({...r,text:rg.toString()})
    }
   }
   if(el.matches('.vvalue'))continue
   const cols=el.closest('.vcols'),cnt=cols?getComputedStyle(cols).gridTemplateColumns.split(' ').length:1
   const max=el.matches('.vtitle')?2:el.matches('.vnote')?notes:([one,two,three][cnt-1]||one)
   if(byLine.length>max&&!el.matches('.vfocus'))add('注意','lines',byLine.length+'行 / '+max+'行',box)
   byLine.forEach((r,i)=>{
     lines.push(r)
     gap(Math.min(r.x,1280-r.x-r.w),x,r);gap(Math.min(box.y,720-box.y-box.h),y,box)
     if(i){
      const before=byLine[i-1].text.trim(),after=r.text.trim()
      if((/\d$/.test(before)&&/^(?:[0-9円人分食件秒日年月時個回％%万億]|kg|cm|mm|px)/.test(after))||(/(?:約|最大|最低|最小)$/.test(before)&&/^\d/.test(after))||/[（「『【(]$/.test(before)||/^[。、」』）】)]/.test(after))
        add('要修正','break',before+'／'+after,r)
      else if([...after].length===1||(/[\p{Script=Katakana}a-zA-Z]$/u.test(before)&&/^[\p{Script=Katakana}a-zA-Z]/u.test(after)))add('注意','word',before+'／'+after,r)
     }
   })
  }
  for(const img of root.querySelectorAll('img')){
   const r=rect(img.getBoundingClientRect())
   if(!img.naturalWidth)add('重大','image','画像を読み込めません',r)
   else if(img.naturalWidth<r.w*.65&&!/\.svg$|^data:image\/svg/i.test(img.src))add('注意','resolution',img.alt,r)
   if(img.closest('.vmedia.M03'))add('注意','band','帯と被写体を拡大確認',rect(img.nextElementSibling.getBoundingClientRect()))
   else lines.push(r)
  }
  for(const [i,r] of lines.entries()){
    if(r.x< -1||r.x+r.w>1281||r.y< -1||r.y+r.h>721)add('要修正','outside','表示範囲外',r)
    for(const a of lines.slice(0,i)){
      const l=Math.max(r.x,a.x),t=Math.max(r.y,a.y),w=Math.min(r.x+r.w,a.x+a.w)-l,h=Math.min(r.y+r.h,a.y+a.h)-t
      if(w>2&&h>2)add('要修正','overlap','重なり候補',{x:l,y:t,w,h})
    }
  }
 }
 const walker=document.createTreeWalker(s,NodeFilter.SHOW_TEXT)
 while(walker.nextNode()){
   const t=walker.currentNode,el=t.parentElement
   if(el.closest('style,script,svg title,math,annotation,header,footer')||!el.getClientRects().length||getComputedStyle(el).visibility==='hidden')continue
   runs.push(t.data)
 }
 return {text:runs.join(''),findings}
}
