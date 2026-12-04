import { readdirSync,readFileSync,writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
const input=resolve(process.argv[2]??'.');
const label=process.argv[3]??'baseline';
const runs=readdirSync(input).filter(f=>/^(earned|snapshot|stage2)-(normal|hard|inferno)-M\d{2}\.json$/.test(f))
  .map(f=>JSON.parse(readFileSync(resolve(input,f),'utf8')));
const routes=['normal','hard','inferno'];
const order=(a,b)=>routes.indexOf(a.difficulty)-routes.indexOf(b.difficulty)||a.id.localeCompare(b.id);
const baseline=runs.filter(r=>r.mode!=='stage2'&&(r.difficulty==='normal'?r.mode==='earned':r.mode==='snapshot')).sort(order);
const extra=runs.filter(r=>r.mode==='stage2'||r.mode==='earned'&&r.difficulty!=='normal').sort(order);
const clean=(x)=>String(x??'').replace(/[\r\n]/g,' ').replaceAll('|','／');
const resultLabels={win:'勝利',loss:'敗北',retreat:'撤退',timeout:'検証打切',rejected:'操作拒否',error:'例外',blocked:'出撃不可'};
const routeLabels={earned:'獲得済み戦力',snapshot:'内部試遊',stage2:'第2段階のみ'};
const remaining=(p)=>[p?.enemyAlive===undefined?'':'敵'+p.enemyAlive+'体',p?.playersAlive===undefined?'':'自軍'+p.playersAlive+'機',
  ...(p?.assets??[]).map(a=>a.id+' HP'+a.hp),...(p?.targets??[]).map(a=>a.model+' HP'+a.hp),
  p?.requiredReinforcementsRemaining?.length?'未出現の必須増援 '+p.requiredReinforcementsRemaining.length+'体':''].filter(Boolean).join('、');
const detail=(r)=>{
  const p=r.phases.at(-1);const end=p?(p.stage===2?'第2段階 ':'')+'R'+p.round+'/'+p.limit:'―';
  return [r.difficulty,r.id,routeLabels[r.route]??r.route,resultLabels[r.verdict]??r.verdict,end,
    p?.reason??r.error,r.formationCost,remaining(p),r.actions.length].map(clean);
};
const revisions=[...new Set(runs.map(r=>r.revision))].join(', ');
const cols=['難易度','面','経路','結果','終了','理由','COST','終了時の状況','確定操作数'];
const table=(rows)=>'| '+cols.join(' | ')+' |\n| '+cols.map(()=>':--').join(' | ')+' |\n'+rows.map(r=>'| '+detail(r).join(' | ')+' |').join('\n');
const counts=(a,k)=>a.filter(r=>r.verdict===k).length;
const groups=routes.map(d=>{
 const a=baseline.filter(r=>r.difficulty===d);
 return [d,a.length,counts(a,'win'),counts(a,'loss'),a.length-counts(a,'win')-counts(a,'loss'),a.filter(r=>r.route==='earned').length];
});
const md='# モンスターウォーズ 全キャンペーン実走検証（'+label+'）\n\n'+
  '対象リビジョン：`'+revisions+'`。公式の戦闘処理と敵AIを使用し、自軍は固定の探索方針で合法なコマンドだけを実行。敗北はこの編成・操作での結果であり、攻略不可能を示さない。内部試遊は実際の進行・報酬を獲得した記録ではない。満了によるゲーム内の「時間切れ」と、検証の打切を区別する。\n\n'+
  '| 難易度 | 記録数 | 勝利 | 敗北 | その他 | 獲得済み戦力で出撃 |\n| :-- | --: | --: | --: | --: | --: |\n'+
  groups.map(a=>'| '+a.join(' | ')+' |').join('\n')+
  '\n\n## 全40面 × 3難易度\n\n'+table(baseline)+
  '\n\n## 追加の正規出撃・M40第2段階単独\n\n'+table(extra)+'\n';
const csv=[cols,...[...baseline,...extra].map(detail)].map(row=>row.map(v=>'"'+String(v).replaceAll('"','""')+'"').join(',')).join('\r\n');
writeFileSync(resolve(input,'campaign-report.md'),md);
writeFileSync(resolve(input,'campaign-report.csv'),'\uFEFF'+csv+'\r\n');
console.log(groups);
