/** Reports exactly one revision's initial screening; never treats a snapshot as earned progress. */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [root,revision]=process.argv.slice(2);
if(!root||!revision)throw Error('Usage: node campaign-matrix-report.mjs <results directory> <revision>');
const difficulties=['normal','hard','inferno'];
const titles={win:'勝利',loss:'敗北',timeout:'計測打切',blocked:'出撃不可',error:'検証エラー',unrun:'未計測'};
const empty=()=>({win:0,loss:0,timeout:0,blocked:0,error:0,unrun:0});
const totals=Object.fromEntries(difficulties.map(d=>[d,empty()]));
const earned=empty();
const miss=Symbol('missing');
function read(subdir,mode,difficulty,mission){
  let raw;
  try{
    raw=readFileSync(join(root,subdir,`${mode}-${difficulty}-${mission}.json`),'utf8');
  }catch(e){if(e.code==='ENOENT')return miss;throw e;}
  const row=JSON.parse(raw);
  if(row.revision!==revision||row.difficulty!==difficulty||row.id!==mission||row.mode!==mode)
    throw Error(`Mismatched revision or scenario: ${subdir}/${mission}`);
  return row;
}
function classify(row,mission,mode){
  if(row===miss)return 'unrun';
  if(mode==='earned'&&(row.route!=='earned'&&(row.route!=='locked'||row.verdict!=='blocked')))
    throw Error(`Unexpected route in earned log: ${mission}`);
  if(row.verdict==='win'&&mission==='M40'&&(!row.phases?.some(p=>p.stage===1)||row.phases?.at(-1)?.stage!==2))
    throw Error('M40 campaign win is missing its two-stage route');
  return Object.hasOwn(titles,row.verdict)?row.verdict:'error';
}
function cell(row,mission,mode,counts){
  const status=classify(row,mission,mode);
  counts[status]++;
  const p=row===miss?undefined:row.phases?.at(-1);
  return p?`${titles[status]} R${p.round}/${p.limit}（${p.playersAlive}機）`:titles[status];
}
const rows=[];
let firstEarnedFailure;
for(let i=1;i<=40;i++){
  const mission=`M${String(i).padStart(2,'0')}`;
  const selected=difficulties.map(d=>cell(read(d,'snapshot',d,mission),mission,'snapshot',totals[d]));
  const e=read('earned-normal','earned','normal',mission);
  if(e!==miss&&e.verdict!=='win'&&e.route==='earned'&&!firstEarnedFailure)
    firstEarnedFailure={mission,status:e.verdict,phase:e.phases?.at(-1)};
  rows.push(`| ${mission} | ${selected.join(' | ')} | ${cell(e,mission,'earned',earned)} |`);
}
const format=(label,c)=>`| ${label} | ${Object.keys(titles).map(k=>c[k]).join(' | ')} |`;
console.log(`# モンスターウォーズ 全120条件の一次確認

対象コミット: \`${revision}\`

各難易度・ミッションを推奨レベルから個別に出撃させた一次確認です。Normalは基本戦術の汎用編成1種、Hard・Infernoは自動選定した対策編成1種で、無料装備を利用しています。結果は勝利ルートの初期探索であり、Normalの基本4編成中2編成という採用基準や、Hard・Infernoの対照試験を満たすことを意味しません。敗北・打切りは攻略不能の証明ではありません。別途確定した編成・戦術を使う個別検証とは区別します。

「Normal連続」は初回セーブから報酬と解禁を引き継ぐ別計測です。未解禁の場合は個別出撃へ自動で切り替えず、「出撃不可」と記録します。同一版で120条件を通し検証し、全難易度で進行確認を終えたという意味ではありません。

| 方式 | 勝利 | 敗北 | 計測打切 | 出撃不可 | 検証エラー | 未計測 |
|---|---:|---:|---:|---:|---:|---:|
${difficulties.map(d=>format(d,totals[d])).join('\n')}
${format('Normal連続',earned)}

${firstEarnedFailure?`Normal連続の最初の未クリア：${firstEarnedFailure.mission}（${titles[firstEarnedFailure.status]??'未クリア'}${firstEarnedFailure.phase?`、R${firstEarnedFailure.phase.round}、${firstEarnedFailure.phase.reason??''}`:''}）。\n`:''}

| ミッション | Normal | Hard | Inferno | Normal連続 |
|---|---|---|---|---|
${rows.join('\n')}`);
