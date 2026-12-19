import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {catalog,root} from './themes.mjs'
import {deck,levels,check} from './layout.mjs'

export async function generate(out,requested,mode='投影用'){
 const folder=join(root,'デザイン見本集')
 const {ids,info,order}=catalog()
 const publish=requested.includes('--index')
 const names=requested.filter(x=>x!=='--index')
 const pages=JSON.parse(readFileSync(join(folder,'共通原稿.json'),'utf8'))
 for(const name of names)check(ids.includes(name)||name==='base-design','テーマ未登録 '+name)
 for(const level of mode==='all'?Object.keys(levels):[mode]){
   const target=resolve(out,mode==='all'?level:'')
   mkdirSync(target,{recursive:true})
   for(const theme of ids.filter(t=>!names.length||order(t).some(x=>names.includes(x)))){
     const input=join(target,theme+'.md')
     writeFileSync(input,deck({theme,level,pages}))
     const r=spawnSync(process.execPath,[join(root,'scripts/render.mjs'),input,target,'8'],{stdio:'inherit',env:{...process.env,SLIDE_AUDIT:level}})
     if(r.status!==0){process.exitCode=r.status||1;continue}
     if(publish&&level==='投影用'){
       mkdirSync(join(folder,'プレビュー'),{recursive:true})
       copyFileSync(join(target,theme+'-3.png'),join(folder,'プレビュー',theme+'.png'))
     }
   }
 }
 if(publish&&!process.exitCode){
   const rows=ids.map((id,i)=>'## '+(i+1)+'　'+id+'　'+info[id].分類+'\n\n'+(info[id].印象||'')+'\n\n!['+id+'](プレビュー/'+id+'.png)')
   writeFileSync(join(folder,'README.md'),['# テーマ見本','架空の読書会を題材にした投影用の代表画像。スキル直下で node scripts/themes.mjs <作業先> --index を実行して更新します。SLIDE_LEVEL=all で3用途を検査します。',...rows].join('\n\n'))
   for(const category of new Set(ids.map(id=>info[id].分類))){
     const links=ids.filter(id=>info[id].分類===category||info[id].その他の用途?.includes(category.replace('向け',''))).map(id=>'- ['+id+'](../../デザイン見本集/プレビュー/'+id+'.png)')
     writeFileSync(join(root,'デザインテーマ集',category,'一覧.md'),'# '+category+'\n\n'+links.join('\n')+'\n')
   }
 }
}
