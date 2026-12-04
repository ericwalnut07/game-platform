import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
const root=resolve(process.argv[2]??'.');
const tags=['base','changed','base-audit','changed-audit'];
const diffs=['normal','hard','inferno'];
const groups=Object.fromEntries(tags.map(tag=>[tag,new Map(existsSync(join(root,tag))?readdirSync(join(root,tag))
  .filter(f=>/^(snapshot|stage2|earned)-(normal|hard|inferno)-M\d{2}\.json$/.test(f)).map(f=>[f,JSON.parse(readFileSync(join(root,tag,f),'utf8'))]):[])]));
const terminal=r=>r?.verdict==='win'||r?.verdict==='loss';
const last=r=>r?.phases?.at(-1);
const sameRoster=(a,b)=>!!(a&&b)&&JSON.stringify(a.campaign.roster)===JSON.stringify(b.campaign.roster);
const phase=r=>last(r)?.stage??'';
const rounds=r=>last(r)?.round??'';
const causes=r=>last(r)?.reason??r?.error??'未測定';
const result=r=>r?.verdict??'未測定';
const repairs=r=>last(r)?.assets?.map(x=>x.id+':'+x.hp).join('/')??'';
const fired=r=>r?.specialShots?.map(x=>x.weapon+'@'+x.stage+'R'+x.round).join('/')??'';
const hops=r=>r?.transitions?.map(x=>x.from+'→'+x.to+' R'+x.round+' 自軍'+x.survivors).join('/')??'';
const spawns=r=>r?.roundAudit?.filter(x=>x.newSpawn.length).map(x=>'R'+x.round+':'+x.newSpawn.length).join('/')??'';
const lines=[];
for(const d of diffs)for(let n=1;n<=40;n++){
  const id='M'+String(n).padStart(2,'0');
  const k='snapshot-'+d+'-'+id+'.json',o=groups.base.get(k),p=groups.changed.get(k);
  lines.push({d,id,o,p,match:sameRoster(o,p)});
}
const overview=diffs.map(d=>[d,...['base','changed'].flatMap(tag=>{
  const rows=lines.filter(r=>r.d===d).map(x=>tag==='base'?x.o:x.p).filter(Boolean);
  return [rows.length,rows.filter(x=>x.verdict==='win').length,rows.filter(x=>x.verdict==='loss').length];
}),lines.filter(r=>r.d===d&&r.match).length]);
const paired=[...groups['base-audit']].sort().map(([key,o])=>({key,o,p:groups['changed-audit'].get(key)}));
const rosterText=r=>r?.campaign?.roster?.map(x=>[x.model,...x.weapons,...x.equipment].join('/')).join('・')??'';
const threats=r=>r?.counters?.threats?.slice(0,5).map(x=>x.model+'('+x.count+')').join('・')??'';
const columns=['難易度','面','変更前結果','変更前到達段階','変更前最終R','変更前敗因／勝因','変更前残存対象HP','変更前敵数',
  '変更後結果','変更後到達段階','変更後最終R','変更後敗因／勝因','変更後残存対象HP','変更後敵数','同一編成','変更前編成','変更後編成','主要敵'];
const detail=lines.map(x=>[x.d,x.id,result(x.o),phase(x.o),rounds(x.o),causes(x.o),repairs(x.o),last(x.o)?.enemyAlive??'',
  result(x.p),phase(x.p),rounds(x.p),causes(x.p),repairs(x.p),last(x.p)?.enemyAlive??'',x.match?'同一':x.o&&x.p?'相違':'未比較',
  rosterText(x.o),rosterText(x.p),threats(x.o)]);
const cells=['項目','前','後','同一編成','前到達段階・R','後到達段階・R','前対象HP','後対象HP','前増援','後増援','前の実射','後の実射','前の段階移行','後の段階移行'];
const audit=paired.map(({key,o,p})=>[key,result(o),result(p),sameRoster(o,p)?'同一':p?'相違':'未比較',phase(o)+'R'+rounds(o),phase(p)+'R'+rounds(p),
  repairs(o)||last(o)?.targets?.find(t=>t.model==='B04')?.hp||'',repairs(p)||last(p)?.targets?.find(t=>t.model==='B04')?.hp||'',
  spawns(o),spawns(p),fired(o),fired(p),hops(o),hops(p)]);
const table=(h,rows)=>'| '+h.join(' | ')+' |\n| '+h.map(()=>':--').join(' | ')+' |\n'+rows.map(row=>'| '+row.join(' | ')+' |').join('\n');
const csv=(h,rows)=>'\uFEFF'+[h,...rows].map(row=>row.map(x=>'"'+String(x).replaceAll('"','""')+'"').join(',')).join('\r\n')+'\r\n';
writeFileSync(join(root,'counter-matrix.csv'),csv(columns,detail));
writeFileSync(join(root,'counter-audit.csv'),csv(cells,audit));
writeFileSync(join(root,'counter-results.md'),'# モンスターウォーズ：敵構成に合わせた編成・変更前後の検証\n\n'+
  '同じCoreの合法コマンドで運用。敵データと獲得済み戦力を参照し、対空、装甲、耐性、施設優先の脅威、回復等で編成を選ぶ。敗北は当該の編成・操作の結果。独立試遊であり、正規進行での全クリアとは別。\n\n'+
  '## 全120面\n\n'+table(['難易度','変更前記録','変更前勝利','変更前敗北','変更後記録','変更後勝利','変更後敗北','同一編成'],overview)+
  '\n\n## 同一編成の個別再検証\n\n'+table(cells,audit)+
  '\n\n増援数は各状態更新後の記録。第2段階単独の記録は、自然な段階到達や通し勝利とは異なる。\n');
console.log(JSON.stringify({overview,paired:paired.length,auditComplete:paired.filter(x=>terminal(x.o)&&terminal(x.p)).length,
  identicalPaired:paired.filter(x=>sameRoster(x.o,x.p)).length,bothTerminal:lines.filter(x=>terminal(x.o)&&terminal(x.p)).length}));
