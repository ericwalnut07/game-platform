import { compatible, equipment, loadoutItemCost, models, weapons, weaponFor } from '../../src/games/monster-wars/catalog';
import { enemyModels } from '../../src/games/monster-wars/encyclopedia';
import { fortConstructionHp } from '../../src/games/monster-wars/fortifications';
import { genesionForms } from '../../src/games/monster-wars/genesion-forms';
import { compatibleMagazines, magazineIds, magazines } from '../../src/games/monster-wars/magazines';
import { meritThreshold, officialMaxLevel, totalXp } from '../../src/games/monster-wars/campaign';
import { officialUnlocks, resolveOfficialReward } from '../../src/games/monster-wars/official-unlocks';
import { officialCost, officialEnemyLevel, officialEnemyScale, officialExp, officialRecommended, threeDifficulties } from '../../src/games/monster-wars/three-difficulty';
import type { Attribute, Metric, Model, Shape, Weapon } from '../../src/games/monster-wars/types';
import { attributes, btn, esc, statusNames, weaponDescription, weaponDirection } from './presentation';

const categories=[
  ['allies','自軍','基礎値、固定武装、装備枠と射撃相性。HP・ATKはLv1、装備・功績・難易度補正なし。'],
  ['enemies','敵','基礎値、武装、部位と耐性。ミッション・難易度・形態による実戦補正前の値。未遭遇の敵も含みます。'],
  ['weapons','武装','固定・追加・敵専用の全武装。威力、射程、連射、回数、向き、範囲と付随効果。'],
  ['merits','功績','モデルごとの獲得条件・段階あたりの効果。必要実績値は正式版の累計です。'],
  ['attributes','攻撃種別','8属性ごとの共通仕様。射程・範囲・付随効果は属性ではなく武装ごとに異なります。'],
  ['effects','付随効果','状態異常、支援、防御・攻撃補正の基準値。固有の例外や効果時間は各武装も参照。'],
  ['equipment','追加装備','装備ごとの効果、編成コスト、解禁条件。適用対象は編成画面で確認できます。'],
  ['magazines','マガジン','効果、解禁条件、装着可能なモデル。実際の適用には武装側の条件もあります。'],
  ['growth','育成・難易度','成長式、必要EXP、推奨レベル、編成上限とクリア報酬。'],
] as const;
export type InformationCategory=typeof categories[number][0];
type Field=readonly [string,string|number];
type RecordRow={id:string;title:string;tag:string;metrics?:Field[];fields:Field[];extra?:string};
const allyIds=Object.keys(models).filter(id=>!!models[id]?.slots);
const attrIds=Object.keys(attributes) as Attribute[];
const layer=(id:string)=>id==='air'?'空中':'地上';
const number=(n:number)=>n.toLocaleString('ja-JP');
const difficultyNames={normal:'Normal',hard:'Hard',inferno:'Inferno'} as const;
const shapes:Record<Shape,string>={single:'単体',line:'直線',cross:'十字',square:'方形',cone:'扇',perimeter:'周囲',carpet:'機首方向 5×3',diamond:'ひし形 13マス',bombStrip:'進行方向5×幅2（左／右指定）'};
const support:Record<NonNullable<Weapon['kind']>,string>={repair:'修理',medic:'救護',supply:'補給',flightBlock:'飛行阻害',analysis:'解析',barrier:'防護',command:'指揮',fortify:'陣地構築'};
export const recordMeritMetrics:Record<Metric,string>={
  blastDamage:'爆撃ダメージ',movedThree:'3マス以上移動後のダメージ',airPartBodyDamage:'空中部位を含む相手への本体ダメージ',blockedMovement:'拘束で阻害した移動',kills:'撃破数',damage:'与ダメージ',gun:'銃撃ダメージ',shell:'砲撃ダメージ',ground:'対地ダメージ',antiAirGun:'対空銃撃ダメージ',moved:'移動後ダメージ',area:'範囲ダメージ',large:'対大型ダメージ',frontal:'正面から受けたダメージ',healed:'回復量',repair:'修理回数',supplied:'補給量',supply:'補給回数',multiHit:'命中弾数',movedFour:'4マス以上移動後のダメージ',damageTaken:'被ダメージ',longRangeDamage:'距離7以上でのダメージ',airKills:'空中敵撃破数',airDamage:'対空ダメージ',partDamage:'部位ダメージ',commandBonusDamage:'指揮による増加ダメージ',commandTargets:'指揮が有効だった対象数',commandedDamage:'指揮下での与ダメージ',barrierReduction:'防護で軽減したダメージ',analysisCount:'有効な解析回数',analysisBonus:'解析による増加ダメージ',analysedDamage:'解析対象へのダメージ',effectiveSupport:'有効な補給・修理回数',largeBlast:'大型敵への爆撃ダメージ',aaReactionDamage:'対空迎撃ダメージ',multiEntityDamage:'複数の敵に同時に与えたダメージ',blastCells:'爆撃の命中座標数',robotElectric:'ロボットへの電撃ダメージ',flankDamage:'側面・背面からのダメージ',selectedDamage:'追加武装のダメージ',longRangeAir:'距離6以上での対空ダメージ',effectiveDisruption:'有効な電磁障害',effectiveBarrier:'有効な防護',effectiveBind:'有効な拘束',effectiveChill:'有効な冷却',effectiveChillFreeze:'有効な冷却・凍結',effectiveMovement:'有効な偵察移動距離',fortReduction:'陣地で軽減したダメージ',fortUses:'陣地が味方を守った回数',piercingDamage:'貫通武装のダメージ',weakenedDamage:'弱体中の敵へのダメージ',
};
const unlockGates=new Map(officialUnlocks.flatMap(([item,kind,d,m])=>{
  const id=resolveOfficialReward(item,kind);
  return id?[[id,m?difficultyNames[d]+' M'+String(m).padStart(2,'0')+' 初回クリア':'初期解禁'] as const]:[];
}));
const classification=(w:Weapon)=>w.kind?support[w.kind]:w.attribute?attributes[w.attribute]:'支援';
const weaponLabel=(id:string)=>weapons[id]?.name??id;
const list=(labels:string[])=>labels.join('、')||'なし';
const tiles=(m:Model)=>m.size==='long'?'1×2':m.size+'×'+m.size;

function modelStats(m:Model):Field[]{
  return [['HP',m.hp],['ATK',m.atk],['DEF',m.def],['MOV',m.move],...(m.slots?[['COST',m.cost] as const]:[])];
}
function labels(id:string,keys?:string[]){
  return keys?.map(key=>models[id]?.parts?.find(p=>p.id===key)?.label??key).join('・');
}
const formNames={'bio-dominant':'生体優勢','mechanical-dominant':'機械優勢','complete-fusion':'完全融合','bio-rampage':'生体暴走','mechanical-rampage':'機械暴走','fusion-collapse':'両核破壊'} as const;

function modelRecord(id:string,enemy=false):RecordRow {
  const m=models[id]!;
  const fields:Field[]=[
    ['活動層・占有',layer(m.layer)+' '+tiles(m)+(m.airCells?.length?' ／ 空中占有 '+m.airCells.length+'マス':'')],
    ['向き',m.facing?'あり':'なし'],['防御行動時の被害軽減',(m.defense??30)+'%'],
    ['武装',list(m.weapons.map((w)=>weaponLabel(w)+' ['+w+']'))],
    ['被ダメージ相性',attrIds.map(a=>attributes[a]+' '+(m.affinity?.[a]??100)+'%').join(' ／ ')],
  ];
  if(!enemy&&m.slots)fields.push(
    ['追加枠','武装 '+m.slots[0]+' ／ 装備 '+m.slots[1]],['解禁',unlockGates.get(id)??'―'],
    ['対応追加武装',list(Object.keys(weapons).filter(w=>compatible(id,w,'official')).map(w=>weaponLabel(w)+' ['+w+']'))],
    ['対応マガジン',list(compatibleMagazines(id).map(key=>key+' '+magazines[key].name))],
  );
  if(m.airMove!==undefined)fields.push(['飛行切替','空中MOV '+m.airMove+(m.flightParts?.length?' ／ 必要部位 '+labels(id,m.flightParts):'')]);
  if(m.regeneration!==undefined)fields.push(['基本再生',m.regeneration+'% ／ ラウンド開始時（状態・固有補正前）']);
  if(m.hardActions!==undefined)fields.push(['複数行動設定','Hard系 '+m.hardActions+'（形態・戦場補正あり）']);
  if(m.crush)fields.push(['移動特性','建物を破壊して通過可']);
  if(m.frontArmor)fields.push(['装甲','攻撃を受ける方向により軽減率が変化']);
  if(m.corePending)fields.push(['実装状況',m.corePending]);
  for(const p of m.parts??[])fields.push(['部位：'+p.label,'HP '+p.hp+' ／ '+layer(p.layer)+' ／ '+p.cells.length+'マス'+
    (p.airCells?.length?' ／ 空中判定＋'+p.airCells.length+'マス':'')+(p.followsFlight?' ／ 飛行層に追従':'')+
    (p.defense?' ／ 破壊時 DEF−'+p.defense:'')+(p.movement?' ／ 破壊時 MOV−'+p.movement:'')]);
  if(id==='B04')for(const [key,f] of Object.entries(genesionForms)){
    fields.push(['形態：'+formNames[key as keyof typeof formNames],'ATK '+f.attack+'% ／ DEF '+f.defense+' ／ MOV '+f.move+' ／ 再生 '+f.regeneration+
      '% ／ 障壁 '+f.barrier+'% ／ 生体・機械・融合武装 '+[f.organic,f.mechanical,f.fusion].join('/')+'% ／ 適応 '+f.adaptationSlots+'枠・'+f.adaptationReduction+'pt']);
  }
  return {id,title:m.name,tag:m.group,metrics:modelStats(m),fields};
}
function weaponSignature(w:Weapon){
  return (w.kind?'設定値 ':'威力 ')+w.power+(w.kind?'':'% ×'+(w.hits??1))+' ／ '+w.range.join('–')+'マス ／ '+w.layers.map(layer).join('・')+' ／ '+
    weaponDirection(w)+' ／ '+shapes[w.shape??'single']+' ／ '+(w.indirect?'間接':'直接')+
    (w.stationary?' ／ 移動後不可':w.afterMove!==undefined?' ／ 移動後 '+w.afterMove+'%':'');
}
function weaponRecord(id:string,w:Weapon):RecordRow{
  const fixed=Object.keys(models).filter(m=>models[m]!.weapons.includes(id));
  const optional=allyIds.filter(m=>compatible(m,id,'official'));
  const representative=fixed[0]??optional[0]??'';
  const details=weaponDescription(id==='genesionEmp'?representative:'',id);
  const fields:Field[]=[
    ['性能',weaponSignature(w)],
    ['使用回数',w.uses??'無制限'],
    ['補給コスト',w.uses===undefined?'対象外':(w.supplyPoints??1)+'pt／回（一部補給技に例外）'],
    ['使用条件',details.conditions.join(' ／ ')||'なし'],
    ['追加効果',details.effects.join(' ／ ')||'なし'],
  ];
  if(w.effectRounds!==undefined)fields.push(['効果持続（設定値）',w.effectRounds+'手番']);
  if(w.status)fields.push(['状態',statusNames[w.status]]);
  if(w.sourceLayer)fields.push(['発射層',layer(w.sourceLayer)]);
  if(w.operation)fields.push(['動作系統',{biological:'生体',mechanical:'機械',fusion:'融合'}[w.operation]]);
  if(w.originCell)fields.push(['特殊射撃起点',layer(w.originCell.layer)+' 相対座標 '+w.originCell.at.join(',')]);
  if(w.origin)fields.push(['射撃起点',w.origin==='front'?'前縁':labels(representative,[w.origin])!]);
  if(w.parts)fields.push(['必要部位（すべて）',labels(representative,w.parts)!]);
  if(w.anyPart)fields.push(['必要部位（いずれか）',labels(representative,w.anyPart)!]);
  if(w.facility)fields.push(['施設への攻撃・支援','対応（ミッション別例外あり）']);
  if(w.groundSight)fields.push(['地上への射線','地形・遮蔽物の判定あり']);
  if(fixed.length)fields.push(['固定武装を持つモデル',list(fixed.map(m=>models[m]!.name))]);
  if(optional.length){
    fields.push(['編成COST・解禁',loadoutItemCost(id,'official')+' ／ '+(unlockGates.get(id)??'―')],['追加できるモデル',list(optional.map(m=>models[m]!.name))]);
  }
  const variants=new Map<string,string[]>();
  for(const m of new Set([...fixed,...optional])){
    const signature=weaponSignature(weaponFor(m,id));
    if(signature!==weaponSignature(w))variants.set(signature,[...(variants.get(signature)??[]),models[m]!.name]);
  }
  for(const [signature,owners] of variants)fields.push(['モデル別補正',owners.join('・')+'：'+signature]);
  return {id,title:w.name,tag:classification(w),metrics:[[w.kind?'設定値':'威力',w.power+(w.kind?'':'%')],['ヒット',w.kind?'―':w.hits??1],['射程',w.range.join('–')],['範囲',shapes[w.shape??'single']]],fields};
}

const attributeRules:Record<Attribute,string>={
  gun:'連射の多い武装が中心。防御は1発ごとに適用されるため、高DEF相手では少ない回数の高威力武装より不利になりやすい。銃撃用マガジンの対象。',
  shell:'単発高威力の武装が多い。射撃方向・移動後の制限や、防御貫通の有無は武装ごとに異なる。',
  blast:'範囲武装が多いが、単体の爆撃武装もある。地上・対空、間接射撃、爆撃帯の指定は武装ごとに異なる。',
  heat:'燃焼や再生抑制を持つ武装がある。冷却中の対象には熱撃相性＋25pt（補正後上限200%）。',
  cold:'冷却・凍結を持つ武装がある。状態の付与条件・持続は武装ごとに異なる。',
  electric:'電子停止・電磁障害を持つ武装がある。対象は主に機械系で、耐性や例外がある。',
  beam:'遮蔽物との射線判定がある。貫通・両層・直線範囲が付くかは武装ごとに異なる。',
  impact:'近距離武装が多い。押し出しの有無と距離は武装ごとに異なる。',
};
const effectRows:RecordRow[]=[
  {id:'burn',title:'燃焼',tag:'状態異常',fields:[['持続','基本3ラウンド。武装・装備による例外あり。'],['継続ダメージ','毎ラウンド最大HPの5%（1マス）、4%（1×2）、3%（2×2）、2%（3×3以上）。一部大型・ボスは1%。'],['再生','燃焼中は自己再生量×0.5。']]},
  {id:'chill',title:'冷却',tag:'状態異常',fields:[['移動','通常MOV−2、一部大型は−1。'],['熱撃','被ダメージ相性＋25pt。'],['持続','基本2手番。武装別の持続設定を優先。']]},
  {id:'freeze-bound',title:'凍結・拘束',tag:'状態異常',fields:[['移動','標準の対象は移動不可。一部大型や耐性持ちは完全停止ではなく移動低下。'],['再付与','効果終了後に一時的な免疫。対象側の手番タイミングで適用。']]},
  {id:'armorBreak',title:'装甲破壊',tag:'状態異常',fields:[['防御','DEF×0.75、銃撃・爆撃の被ダメージ相性＋25pt。'],['持続','基本3手番。外殻破損と重複せず、施設・怪獣には無効。']]},
  {id:'shellBreak',title:'外殻破損',tag:'状態異常',fields:[['防御','DEF×0.5、銃撃の被ダメージ相性＋50pt。'],['持続','基本3手番。上書き時に装甲破壊を解除。一部モデルは無効。']]},
  {id:'suppression',title:'牽制（攻撃力低下）',tag:'状態異常',fields:[['火力','MG03は4ヒット以上の命中で与ダメージ−15%、MG08は命中で−10%。'],['対象外','予告攻撃には適用しない。併存時は15%を優先。']]},
  {id:'regeneration-suppressed',title:'再生抑制',tag:'状態異常',fields:[['自己再生','通常の25%。燃焼中はさらに半減。'],['外部回復','通常の25%、部位を持つ対象は50%。一部ボス・敵には無効。'],['持続','武装ごとの手番数。']]},
  {id:'emp',title:'電子停止・電磁障害',tag:'状態異常',fields:[['電子停止','対象の行動を停止。耐性持ちは低下した性能で行動できる場合がある。'],['電磁障害','通常の機械系はATK−20%。一部耐性・装備による軽減や固有処理あり。'],['対象','機械系・一部融合体。ジェネシオンの広域電子停止砲は通常、着弾地点だけ停止。']]},
  {id:'flight-block',title:'離陸阻害',tag:'状態異常',fields:[['効果','飛行切替ができるモデルへの離陸阻害。基本2手番、再付与免疫と条件あり。']]},
  {id:'repair-support',title:'修理・救護・補給',tag:'支援',fields:[['回復','修理／救護量はATK×武装設定倍率に功績・装備等を反映し、失ったHPを超えない。'],['対象','修理は歩兵以外、救護は歩兵。施設対象可否・回復量に個別例外あり。'],['補給','武装の残弾不足分を補充。補給ポイントや補給量は武装ごとに設定。']]},
  {id:'tactics',title:'指揮・解析・防護',tag:'支援',fields:[['指揮','対象味方の火力を強化。効果量と対象数は武装を参照。'],['解析','味方の対象へのダメージを増加。部位指定型もある。武装・功績による基礎上限30%、装備P40で追加10pt。'],['防護','対象の被ダメージを軽減（間接・予告に例外）。単体防護は武装・功績による基礎上限40%、装備P39で追加10pt。']]},
  {id:'fortify',title:'陣地構築',tag:'支援',fields:[['範囲','平地・道路の2×2。地上の自軍戦闘ユニットのみ保護。'],['軽減','30%＋功績1段階あたり2pt、最大40%。'],['耐久','築城時の工兵ATK×'+fortConstructionHp(1)+'で4マス共有。一時的な補正は耐久に反映しない。'],['破壊','味方地上ユニットの被弾で、失ったHPと同じ量を陣地HPから引く。0で一帯が消滅。']]},
  {id:'overwatch',title:'迎撃・押し出し',tag:'戦闘補正',fields:[['迎撃','対応武装を設定。基本威力80%で移動中の敵に反応。'],['押し出し','武装指定のマス数だけ移動。地形・占有・大型などで制限。']]},
  {id:'hp-hits',title:'防御・貫通・大型への範囲命中',tag:'戦闘補正',fields:[['基準','1発の攻撃力から貫通後のDEFを引き、相性、装甲の向き、防御行動、地形、状態などを反映。敵・技の個別ルールあり。'],['貫通','貫通率は原則加算し、100%を上限とする。MG01の段階的無視は別処理。'],['相性','標準100%。補正後は25〜200%の範囲。'],['複数マス命中','同一個体の最大値に、残りの命中マスの30%を加算。部位ダメージは別に集計。']]},
];

function growthRecords():RecordRow[]{
  const growth:RecordRow={id:'level',title:'レベル成長と必要EXP',tag:'育成',fields:[
    ['最大レベル',officialMaxLevel],['成長式（n＝Lv−1）','HP倍率＝1＋0.03n＋0.00025n(n−1) ／ ATK倍率＝1＋0.025n＋0.00025n(n−1)'],
    ['反映','HP・ATKは基礎値に成長倍率を適用して端数を処理。DEF・MOVの基礎値はレベルで加算しない。実値には装備・功績ほかの補正を反映。'],
  ],extra:'<table class="info-table"><caption>レベル到達までの兵種別EXP</caption><thead><tr><th scope="col">レベル</th><th scope="col">前レベルから</th><th scope="col">累計EXP</th></tr></thead><tbody>'+
    Array.from({length:officialMaxLevel},(_,i)=>'<tr><th scope="row">Lv'+(i+1)+'</th><td>'+number(i?totalXp(i+1)-totalXp(i):0)+'</td><td>'+number(totalXp(i+1))+'</td></tr>').join('')+'</tbody></table>'};
  return [growth,...threeDifficulties.map<RecordRow>(d=>({
    id:d,title:difficultyNames[d],tag:'難易度',fields:[
      ['解禁条件',d==='normal'?'M01は最初から、M02以降は直前のNormal作戦をクリア':d==='hard'?'同じ番号のNormal作戦をクリア':'Normal全40作戦をクリアすると全40作戦が解禁'],
      ['推奨レベル',officialRecommended(1,d)+'〜'+officialRecommended(40,d)],
      ['編成上限','100＋推奨レベル×3（'+officialCost(1,d)+'〜'+officialCost(40,d)+'）'],
      ['敵の基準','Lv'+officialEnemyLevel(1,d)+'〜'+officialEnemyLevel(40,d)+' ／ HP・ATKの基準係数 '+officialEnemyScale(d)+'%（ボス・ミッション・章の個別補正前）'],
      ...Array.from({length:5},(_,i)=>['第'+(i+1)+'章 クリアEXP','初回 '+number(officialExp(i*8+1,d,true))+' ／ 再挑戦 '+number(officialExp(i*8+1,d,false))] as const),
    ],extra:'<table class="info-table"><caption>ミッションごとの推奨値</caption><thead><tr><th scope="col">ミッション</th><th scope="col">推奨Lv</th><th scope="col">編成COST</th><th scope="col">敵の基準Lv</th></tr></thead><tbody>'+
      Array.from({length:40},(_,i)=>'<tr><th scope="row">M'+String(i+1).padStart(2,'0')+'</th><td>'+officialRecommended(i+1,d)+'</td><td>'+officialCost(i+1,d)+'</td><td>'+officialEnemyLevel(i+1,d)+'</td></tr>').join('')+'</tbody></table>',
  }))];
}

export function informationRows(kind:InformationCategory):RecordRow[]{
  switch(kind){
    case 'allies':return allyIds.map(id=>modelRecord(id));
    case 'enemies':return [...enemyModels.map(id=>modelRecord(id,true)),...['facility','transport'].map(id=>modelRecord(id,true))];
    case 'weapons':return Object.entries(weapons).map(([id,w])=>weaponRecord(id,w));
    case 'merits':return allyIds.flatMap(id=>{
      const m=models[id]!;
      return m.merits?.length?[{id,title:m.name,tag:m.group,fields:m.merits.map((rank,i)=>[
        '功績 '+(i+1),recordMeritMetrics[rank.metric]+' ／ Lv1〜5の必要累計 '+[1,3,6,10,15].map(n=>number(meritThreshold(rank.threshold,n,true))).join(' → ')+' ／ 1段階ごとの効果：'+rank.effect+' ＋'+rank.amount,
      ])}]:[];
    });
    case 'attributes':return attrIds.map(id=>{
      const set=Object.entries(weapons).filter(([,w])=>w.attribute===id&&!w.kind);
      return {id,title:attributes[id],tag:'攻撃属性',metrics:[['武装',set.length]],fields:[
        ['特性',attributeRules[id]],['相性','基準100% ／ モデル・部位ごとに倍率が異なる。'],['該当武装',list(set.map(([key,w])=>w.name+' ['+key+']'))],
      ]};
    });
    case 'effects':return effectRows;
    case 'equipment':return Object.entries(equipment).map(([id,e])=>({id,title:e.name,tag:'追加装備',metrics:[['編成COST',loadoutItemCost(id,'official')]],
      fields:[['効果',e.description],['解禁',unlockGates.get(id)??'―'],...(e.corePending?[['実装状況','実戦未接続'] as const]:[])]}));
    case 'magazines':return magazineIds.map(id=>({id,title:magazines[id].name,tag:'銃撃用',metrics:[['編成COST',0]],
      fields:[['効果',magazines[id].effect],['解禁',magazines[id].mission?'Normal M'+String(magazines[id].mission).padStart(2,'0')+' 初回クリア':'初期解禁'],
        ['対象モデル',list(allyIds.filter(m=>compatibleMagazines(m).includes(id)).map(m=>models[m]!.name))]]}));
    case 'growth':return growthRecords();
  }
}

function textKey(value:string){return value.normalize('NFKC').toLowerCase();}
function recordSearch(row:RecordRow){
  return textKey([row.id,row.title,row.tag,...(row.metrics??[]).flat(),...row.fields.flat()].join(' '));
}
function recordHTML(row:RecordRow){
  return '<details class="info-record-card" data-record="'+esc(row.id)+'"><summary>'+
    '<span class="info-name"><strong>'+esc(row.title)+'</strong><small>'+esc(row.tag)+' ／ '+esc(row.id)+'</small></span>'+
    (row.metrics?.length?'<span class="info-metrics">'+row.metrics.map(([k,v])=>'<span>'+esc(k)+' <b>'+esc(v)+'</b></span>').join('')+'</span>':'')+
    '</summary><dl>'+row.fields.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>'+(row.extra??'')+'</details>';
}

export const informationButton=()=>btn('情報録','information-record');
export function openInformationRecord(trigger:HTMLElement){
  if(document.querySelector('dialog.information-record[open]'))return;
  const dialog=document.createElement('dialog');
  dialog.className='information-record';
  dialog.setAttribute('aria-labelledby','information-record-title');
  dialog.innerHTML='<div class="info-shell"><div class="info-header"><div><p class="info-kicker">モンスターウォーズ ／ 仕様リファレンス</p><h2 id="information-record-title">情報録</h2></div>'+
    '<form method="dialog"><button type="submit">閉じる</button></form></div>'+
    '<nav class="info-category" aria-label="情報録のカテゴリ">'+categories.map(([id,name])=>
      '<button type="button" data-info-kind="'+id+'" aria-pressed="false">'+name+'</button>').join('')+'</nav>'+
    '<div class="info-tools"><label>検索 <input type="search" placeholder="名前・ID・属性・効果" aria-label="情報録を検索" autocomplete="off"></label>'+
    '<label class="info-filter">分類 <select aria-label="情報録の分類"></select></label><span class="info-count" role="status"></span></div><p class="info-help"></p><div class="info-results" aria-label="検索結果"></div></div>';
  const body=dialog.querySelector<HTMLElement>('.info-results')!;
  const search=dialog.querySelector<HTMLInputElement>('input')!;
  const classification=dialog.querySelector<HTMLSelectElement>('select')!;
  const summary=dialog.querySelector<HTMLElement>('.info-help')!;
  const count=dialog.querySelector<HTMLElement>('.info-count')!;
  let current:InformationCategory='allies';
  let rows=informationRows(current).map(row=>({row,search:recordSearch(row)}));
  const draw=()=>{
    const tokens=textKey(search.value.trim()).split(/\s+/).filter(Boolean);
    const visible=rows.filter(x=>(!classification.value||x.row.tag===classification.value)&&tokens.every(t=>x.search.includes(t)));
    count.textContent=visible.length+' / '+rows.length+' 件';
    body.innerHTML=visible.map(x=>recordHTML(x.row)).join('')||'<p class="info-empty">一致する項目がありません。</p>';
    body.scrollTop=0;
  };
  const activate=(next:InformationCategory)=>{
    current=next;
    rows=informationRows(current).map(row=>({row,search:recordSearch(row)}));
    for(const b of dialog.querySelectorAll<HTMLButtonElement>('[data-info-kind]'))b.setAttribute('aria-pressed',String(b.dataset.infoKind===current));
    const tags=[...new Set(rows.map(x=>x.row.tag))];
    classification.innerHTML='<option value="">すべて</option>'+tags.map(t=>'<option value="'+esc(t)+'">'+esc(t)+'</option>').join('');
    classification.parentElement!.hidden=tags.length<2;
    summary.textContent=categories.find(([id])=>id===current)![2];
    draw();
  };
  dialog.querySelector('nav')!.addEventListener('click',event=>{
    const next=(event.target as HTMLElement).closest<HTMLButtonElement>('button[data-info-kind]')?.dataset.infoKind as InformationCategory|undefined;
    if(next&&next!==current){search.value='';activate(next);}
  });
  search.addEventListener('input',draw);
  classification.addEventListener('change',draw);
  dialog.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.preventDefault();dialog.close();}
  });
  const fallback=trigger.closest('details')?.querySelector<HTMLElement>('summary');
  dialog.addEventListener('close',()=>{dialog.remove();if(trigger.isConnected&&trigger.offsetParent)trigger.focus();else if(fallback?.isConnected)fallback.focus();},{once:true});
  activate(current);
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector<HTMLElement>('[aria-pressed="true"]')?.focus();
}
