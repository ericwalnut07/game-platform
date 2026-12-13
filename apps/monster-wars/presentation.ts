import { bossStopIsCenterOnly } from '../../src/games/monster-wars/boss-balance';
import { compatibleMagazines, magazineForWeapon, magazineIds, magazines, magazineWeapon } from '../../src/games/monster-wars/magazines';
import { omnicronBarrier, omnicronPhase } from '../../src/games/monster-wars/omnicron';
import { battleEnemyGrowth, battleMission, effectiveAttack, genesionFormOf, name as unitName } from '../../src/games/monster-wars/battle-state';
import { effectiveAffinity, effectiveDefense } from '../../src/games/monster-wars/attack';
import { layerName, type Battle, type Unit } from '../../src/games/monster-wars/battle-state';
import { movement } from '../../src/games/monster-wars/battle';
import { availableMagazines, level, type Campaign } from '../../src/games/monster-wars/campaign';
import { compatible, equipment, modelFor, weapons, weaponFor } from '../../src/games/monster-wars/catalog';
import { campaignEnemyModels, unlockedModels } from '../../src/games/monster-wars/encyclopedia';
import { portrait } from './art';
import { arrows as directionMarks } from './projection';
import { cellsOf } from '../../src/games/monster-wars/grid';
import type { Attribute, Weapon } from '../../src/games/monster-wars/types';

export const esc=(s:unknown)=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
export const controlModeClass=(automatic:boolean|undefined)=>automatic?'control-auto':'control-manual';
export const controlModeLabel=(automatic:boolean|undefined)=>automatic?'オート':'マニュアル';
export const btn=(label:string,action:string,data='',disabled=false,css='')=>'<button type="button" class="'+css+'" data-a="'+action+'" data-value="'+esc(data)+'"'+(disabled?' disabled':'')+'>'+esc(label)+'</button>';
export { arrows } from './projection';
export const icons:Record<string,string>={infantry:'歩',apc:'装',tank:'戦',heavy:'重',helicopter:'ヘ',aa:'空',lightArt:'砲',heavyArt:'重砲',repair:'修',supply:'補',sniper:'狙',facility:'基',transport:'輸',K01:'グ',K03:'シ',K04:'フ',K06:'ガ',K11:'レ',K21:'バ'};
export const attributes:Record<Attribute,string>={gun:'銃撃',shell:'砲撃',blast:'爆撃',heat:'熱撃',cold:'冷撃',electric:'電撃',beam:'光線',impact:'衝撃'};
const shapes={single:'単体',line:'直線',cross:'十字',square:'方形',cone:'扇',perimeter:'周囲',carpet:'縦5×横3（機首方向）',diamond:'ひし形13マス',bombStrip:'進行方向5×幅2（着弾位置から左／右）'};
export const statusNames={shellBreak:'外殻破損',armorBreak:'装甲破壊',bound:'拘束',burn:'燃焼',chill:'冷却'};
export const roles:Record<string,string>={
  infantry:'地形を使う低COSTの歩兵。装備で救護や対大型を担当。',sniper:'長射程から本体と部位を狙う狙撃兵。',
  apc:'高機動で小型敵に対応する装甲車。',tank:'砲撃で高DEF敵に対応する前衛。',heavy:'向きと占有範囲を管理する重前衛。',
  helicopter:'空中から地上・航空敵へ対応。',aa:'航空敵への迎撃・射撃担当。',lightArt:'間接射撃で複数マスを攻撃。',
  heavyArt:'長射程の間接射撃と範囲攻撃を担当。',repair:'地上機械や防衛施設を修理。',supply:'有効な消費武装へ弾薬を補給。',
  K01:'近くの同種に応じて群体打撃を強化。',K03:'防御姿勢で被害を軽減。',K04:'空中戦と地上への急降下。',K06:'複数セルを占有し、正面突進で押し出す。',
  K11:'地上と空中を射程に収める光線。',K21:'両層を占有。頭部と胸部に制約される予告光線を使用する。',
};
const metrics:Record<string,string>={kills:'撃破数',damage:'与ダメージ',gun:'銃撃ダメージ',shell:'砲撃ダメージ',ground:'対地ダメージ',antiAirGun:'対空銃撃',moved:'移動後ダメージ',area:'範囲ダメージ',large:'対大型ダメージ',frontal:'正面被弾',healed:'回復量',repair:'修理回数',supplied:'補給量',supply:'補給回数',multiEntityDamage:'複数の敵に同時に与えたダメージ',blastCells:'爆撃の実命中座標数'};

export const partEffect=(p:{id:string;defense?:number;movement?:number})=>p.defense?'DEF −'+p.defense:p.movement?'MOV −'+p.movement:p.id==='head'?'頭部光線・予告光線を停止':p.id==='chest'?'予告光線を停止':'対応する武装を制限';
const weaponDirections:Record<NonNullable<Weapon['directed']>,string>={
  front:'前方・側方',frontRight:'右前方',frontLeft:'左前方',frontRightCone:'右前方の扇',frontCone:'前方の扇',
  right:'右半面',left:'左半面',cardinal:'正面直線',rear:'後方',rearCone:'後方の扇',
};
export const weaponDirection=(w:Weapon)=>w.directed?weaponDirections[w.directed]:w.shape==='cone'?
  (w.aimCone||w.status==='burn'?'任意方向の扇':'前方の扇'):'全方向';
const kindName:Record<NonNullable<Weapon['kind']>,string>={
  repair:'修理',medic:'救護',supply:'補給',flightBlock:'飛行阻害',analysis:'解析',barrier:'防護',command:'指揮',fortify:'陣地構築',
};
export function weaponInfo(model:string,id:string,u?:Unit,b?:Battle){
  const base=weaponFor(model,id), w=u?magazineWeapon(u,id,base):base;
  const magazine=u&&magazineForWeapon(u,id,base);
  const emp=id==='genesionEmp'&&model==='B04'?(b&&u?
    (bossStopIsCenterOnly(b,u,id)?'電子停止は着弾マスのみ':'電子停止は十字範囲'):
    '電子停止は着弾マスのみ（完全融合・旧仕様を除く）'):undefined;
  return '<strong>'+esc(w.name)+'</strong> <small>'+[
    w.kind?kindName[w.kind]:w.attribute?attributes[w.attribute]:'支援','射程 '+w.range.join('–'),shapes[w.shape??'single'],
    w.layers.map(layerName).join('・'),weaponDirection(w),w.indirect?'間接':'直接',
    ...(w.uses===undefined?[]:['回数 '+(u?.capacity[id]??w.uses)+(id==='droneSupply'?'pt':'')]),...(w.power?[w.kind==='supply'?'補給 '+w.power:'威力 '+w.power+'%'+(w.hits?' ×'+w.hits:'')]:[]),
    ...(w.corePending?['実戦未接続']:[]),...(w.status?[statusNames[w.status]]:[]),...(w.suppressionRounds?['再生抑制 '+w.suppressionRounds+'手番']:[]),...(w.push?['押し出し '+w.push]:[]),...(w.telegraph?['予告攻撃']:[]),
    ...(magazine?[magazines[magazine].name]:[]),...(emp?[emp]:[]),
  ].join(' ／ ')+'</small>';
}
// The formation catalogue uses the same weapon parameters and saved capacity as the Core.
export function weaponDescription(model:string,id:string,u?:Unit){
  const w=weaponFor(model,id), conditions:string[]=[], effects:string[]=[];
  if(w.layers.length===1)conditions.push(layerName(w.layers[0]!)+'のみ対象');
  if(w.sourceLayer)conditions.push(layerName(w.sourceLayer)+'からのみ使用可');
  if(w.sameLayer)conditions.push('自機と同じ層のみ対象');
  if(w.directed||w.shape==='cone')conditions.push(weaponDirection(w));
  if(w.stationary)conditions.push('移動後は使用不可（その場での向き変更のみなら使用可）');
  else if(w.afterMove!==undefined&&w.afterMove!==100){
    const power=u?.equipment.includes('P22')?(100+w.afterMove)/2:w.afterMove;
    conditions.push('移動後の威力は'+power+'%');
  }
  if(['longRangeAAMissile','W15','W39'].includes(id))conditions.push('使用後は移動不可');
  if(w.cooldown)conditions.push('再使用まで'+w.cooldown+'ラウンド');
  if(w.telegraph)conditions.push('予告後に発動');
  if(w.indirect)conditions.push('遮蔽物越しに使用可');
  else if(w.attribute==='beam')conditions.push('射線が必要');
  if(w.corePending)conditions.push('実戦未接続');
  if(w.shape==='bombStrip')conditions.push('着弾点の左／右を指定');
  if(w.uses!==undefined){
    const amount=u?.capacity[id]??w.uses;
    conditions.push(id==='droneSupply'?'補給残量の上限 '+amount+'pt':'使用上限 '+amount+'回');
  }else conditions.push('使用回数の上限なし');
  if(id==='W48')conditions.push('未破壊の部位を指定');
  const gear=u?.equipment, bonusRange=w.kind?'P37':'P28';
  if(gear?.includes(bonusRange)&&u?.equipmentTargets?.[bonusRange]===id)conditions.push('追加装備で最大射程＋1');

  if(w.pierce)effects.push('対象のDEFを'+w.pierce+'%無視');
  if(w.partBonus)effects.push('部位ダメージ補正＋'+w.partBonus+'pt');
  if(w.largeBonus)effects.push('対大型ダメージ補正＋'+w.largeBonus+'%');
  if(w.both)effects.push('地上・空中の両層に同時に作用');
  if(w.overwatch)effects.push('迎撃に設定可');
  if(w.push)effects.push('命中対象を'+w.push+'マス押し出す');
  if(w.freeze)effects.push('凍結で移動を制限（耐性あり）');
  else if(w.status==='bound')effects.push('拘束で移動を制限（耐性あり）');
  else if(w.status==='burn')effects.push('燃焼で継続ダメージ');
  else if(w.status==='chill')effects.push('冷却で移動力を低下');
  else if(w.status==='armorBreak')effects.push('装甲破壊で対象のDEFを低下（対象制限あり）');
  else if(w.status==='shellBreak')effects.push('外殻破損で対象のDEFを低下（対象制限あり）');
  if(w.suppressionRounds)effects.push('再生抑制：対象の自己再生と外部回復を弱める（基本'+w.suppressionRounds+'手番、耐性あり）');
  if(w.electronicEffect==='stop')effects.push(id==='genesionEmp'&&model==='B04'?
    '機械系に電子停止。完全融合・旧仕様を除き着弾マスのみ（ダメージは十字範囲）':'機械系の対象に電子停止（耐性あり）');
  if(w.electronicEffect==='disruption')effects.push('機械系の対象に電磁障害を付与し、ATKを低下');
  if(w.kind==='repair')effects.push('歩兵以外の味方のHPを回復'+(w.facility?'（施設も対象）':'（施設を除く）'));
  if(w.kind==='medic')effects.push('味方歩兵のHPを回復');
  if(w.kind==='supply')effects.push('未補充の弾薬を持つ味方に補給。弾薬によって補給に必要なポイントが異なる');
  if(w.kind==='flightBlock')effects.push('飛行切替ができる対象の飛行を阻害（耐性あり）');
  if(w.kind==='analysis')effects.push(id==='W48'?'指定部位への味方ダメージを増加':'解析対象への味方ダメージを増加');
  if(w.kind==='barrier')effects.push('味方を防護し、間接・予告以外の攻撃によるダメージを軽減');
  if(w.kind==='command')effects.push('範囲内の味方の攻撃を強化');
  if(w.kind==='fortify')effects.push('指定マスを起点に2×2の陣地を作り、自軍地上ユニットの被ダメージを軽減。最大HPは構築時のATK×7（一時補正なし）で固定。被弾で陣地HPも減り、0で崩壊');
  if(w.maxTargets)conditions.push('最大'+w.maxTargets+'機');
  const mg=u&&magazineForWeapon(u,id,w);
  if(mg)effects.push(magazines[mg].name+'：'+magazines[mg].effect);
  return {conditions,effects};
}

function affinities(id:string,b?:Battle,u?:Unit){
  return '<dl class="affinities">'+(Object.keys(attributes) as Attribute[]).map(k=>'<div><dt>'+attributes[k]+'</dt><dd>'+(b&&u?effectiveAffinity(b,u,k):modelFor(id).affinity?.[k]??100)+'%</dd></div>').join('')+'</dl>';
}
export const meritMetricName=(metric:string)=>metrics[metric]??metric;
export const meritCondition=(m:{metric:string;threshold:number;effect:string;amount:number})=>
  meritMetricName(m.metric)+' '+m.threshold+'〜 → '+m.effect+' '+m.amount;
export function unitDetails(b:Battle,u:Unit){
  const m=modelFor(u.model);
  return '<section class="panel details" aria-label="戦闘詳細"><h3>戦闘詳細</h3><p>'+esc(roles[u.model]??m.group)+'</p>'+affinities(u.model,b,u)+
    '<p>ATK '+effectiveAttack(b,u)+' ／ DEF '+effectiveDefense(u,b)+' ／ MOV '+(m.move?movement(u,b.round):0)+'</p>'+
    u.weapons.map(id=>'<p>'+weaponInfo(u.model,id,u,b)+'</p>').join('')+
    (m.parts??[]).map(p=>'<div class="row"><span>'+esc(p.label)+'（'+layerName(p.layer)+'）</span><small>'+u.parts[p.id]+'/'+u.partMax[p.id]+' ／ '+partEffect(p)+'</small></div>').join('')+
    u.equipment.map(id=>'<p>'+esc(equipment[id]?.name)+' <small>'+esc(equipment[id]?.description)+'</small></p>').join('')+
    (u.burn?'<p>燃焼 残り'+u.burn.remaining+'R</p>':'')+(u.chill?'<p>冷却 R'+u.chill.through+'の対象手番終了まで</p>':'')+
    (u.model==='B02'?'<p>'+(u.chimeraMode?.biological?'生体モード':'機械モード')+'</p>':'')+
    (u.robotAdaptation?'<p>適応 '+attributes[u.robotAdaptation.attribute]+'耐性＋25pt</p>':'')+
    (u.bound&&u.bound.through>=b.round?'<p>'+(u.bound.frozen?'凍結':'拘束')+'</p>':'')+
    (u.armorBreak?'<p>装甲破壊 残り'+u.armorBreak+'手番</p>':'')+
    (u.regenerationSuppressed?'<p>再生抑制 残り'+u.regenerationSuppressed+'手番</p>':'')+
    (u.shellBreak?'<p>外殻破損 残り'+u.shellBreak+'手番</p>':'')+'</section>';
}
export function encyclopediaPage(c:Campaign,faction:'ally'|'enemy'|'magazine',selected:string){
  const magazineTab=c.edition==='official'?btn('マガジン','book-tab','magazine',false,faction==='magazine'?'on':''):'';
  if(faction==='magazine'){
    const owned=availableMagazines(c);
    return '<main class="encyclopedia"><div class="actions">'+btn('図鑑を閉じる','close-book')+btn('自軍図鑑','book-tab','ally')+
      btn('敵軍図鑑','book-tab','enemy')+magazineTab+'</div><section class="panel">'+magazineIds.map(id=>{
        const item=magazines[id];
        if(!owned.includes(id))return '<p>？？？ ／ 未取得</p>';
        const eligible=unlockedModels(c).filter(model=>compatibleMagazines(model).includes(id)).map(model=>modelFor(model).name);
        return '<h3>'+esc(item.name)+'</h3><p>'+esc(item.effect)+' ／ COST 0</p><p>'+esc(eligible.join('・'))+'</p>';
      }).join('')+'</section></main>';
  }
  const seen=new Set(c.bestiary??[]),ids=faction==='ally'?unlockedModels(c):campaignEnemyModels(c);
  const grouped=new Map<string,string[]>();
  for(const id of ids){
    const group=modelFor(id).group;
    const entries=grouped.get(group)??[];entries.push(id);grouped.set(group,entries);
  }
  const known=ids.includes(selected)&&(faction==='ally'||seen.has(selected));
  const visible=(id:string)=>faction==='ally'||seen.has(id);
  const detail=()=>{
    if(!known)return '<section class="panel"><p>登録済みの個体を選択してください。</p></section>';
    const m=modelFor(selected),size=m.size==='long'?'1×2':m.size+'×'+m.size,slots=m.slots;
    const image=portrait(selected);
    return '<section class="panel encyclopedia-detail"><div class="catalog-hero"><h2>'+
      (image?'':'<span class="catalog-mark">'+esc(icons[selected]??'？')+'</span> ')+esc(m.name)+'</h2>'+
      (image?'<img class="catalog-portrait" src="'+esc(image)+'" alt="'+esc(m.name)+'の全身図"><span class="catalog-mark portrait-fallback">'+esc(icons[selected]??'？')+'</span>':'')+'</div>'+
      '<p>'+esc(roles[selected]??m.group)+'</p><h3>基礎能力（Lv1）</h3><p>HP '+m.hp+' ／ ATK '+m.atk+' ／ DEF '+m.def+' ／ MOV '+m.move+(slots?' ／ COST '+m.cost:'')+'</p>'+
      '<p>'+size+' ／ '+(m.airCells?'地上・空中':layerName(m.layer))+' ／ '+(m.facing?'向き管理あり':'向き管理なし')+'</p>'+
      '<h3>被ダメージ相性</h3>'+affinities(selected)+'<h3>'+(slots?'固定武装':'攻撃・能力')+'</h3>'+
      m.weapons.map(id=>'<p>'+weaponInfo(selected,id)+'</p>').join('')+
      (slots?'<h3>装備適合</h3><p>選択武装 '+slots[0]+'枠 ／ 追加装備 '+slots[1]+'枠</p><p>'+Object.keys(weapons).filter(id=>weapons[id]?.cost&&compatible(selected,id,c.edition)).map(id=>esc(weaponFor(selected,id).name)).join('、')+'</p><p>'+
        Object.keys(equipment).filter(id=>compatible(selected,id,c.edition)).map(id=>esc(equipment[id]?.name)).join('、')+'</p><h3>功績</h3>'+(m.merits??[]).map(x=>'<p>'+esc(meritCondition(x))+'</p>').join(''):'')+
      (m.parts?.length?'<h3>部位</h3>'+m.parts.map(p=>'<p>'+esc(p.label)+'（'+layerName(p.layer)+'）耐久 '+p.hp+' ／ '+partEffect(p)+'</p>').join(''):'')+'</section>';
  };
  return '<main class="encyclopedia"><div class="actions">'+btn('図鑑を閉じる','close-book')+btn('自軍図鑑','book-tab','ally',false,faction==='ally'?'on':'')+
    btn('敵軍図鑑','book-tab','enemy',false,faction==='enemy'?'on':'')+magazineTab+'<strong>登録 '+(faction==='ally'?ids.length:seen.size)+(faction==='enemy'?' / '+ids.length:'')+'</strong></div>'+
    '<div class="columns"><section class="panel">'+[...grouped].map(([g,entries])=>'<h2>'+esc(g)+'</h2><div class="stack">'+entries.map(id=>
      visible(id)?btn(modelFor(id).name,'book-model',id,false,selected===id?'on':''):'<button disabled aria-label="未登録">？？？</button>').join('')+'</div>').join('')+'</section>'+detail()+'</div></main>';
}

const formLabels={'bio-dominant':'生体優勢','mechanical-dominant':'機械優勢','complete-fusion':'完全融合',
  'bio-rampage':'生体暴走','mechanical-rampage':'機械暴走','fusion-collapse':'融合崩壊'};
const genesionPartEffects:Record<string,string>={evolutionCore:'生体進化停止・形態分岐に影響',adaptationCore:'属性適応停止・形態分岐に影響',
  regenOrgan:'自己再生停止',reactor:'障壁停止',fusionCore:'融合武装弱体化・形態変化',wingL:'翼武装の威力低下',wingR:'翼武装の威力低下'};

export function showUnitPopup(b:Battle,u:Unit,campaign:Campaign,trigger:HTMLElement){
  const m=modelFor(u.model), parts=m.parts??[];
  const dialog=document.createElement('dialog');
  dialog.className='unit-popup';
  dialog.dataset.battleState=b.id+':'+b.revision;
  dialog.setAttribute('aria-labelledby','unit-popup-title');
  const row=(text:string)=>'<p>'+esc(text)+'</p>';
  const levelNow=u.side==='enemy'?battleEnemyGrowth(battleMission(b),b.difficulty,b.rules)[0]:level(campaign.levels[m.group]??0);
  const unitLayers=[...new Set(cellsOf(u).map(cell=>layerName(cell.layer)))].join('・');
  const partWeapons=(state:Unit,id:string)=>{
    const w=weaponFor(state.model,id);
    return !!w.parts?.some(part=>!state.parts[part])||!!w.anyPart?.every(part=>!state.parts[part]);
  };
  const tabs=[
    ['能力・相性','<img class="unit-popup-portrait" src="'+esc(portrait(u.model)??'')+'" alt="">'+
      row('Lv '+levelNow+' ／ '+unitLayers+(m.facing?' ／ 向き '+directionMarks[u.facing]:''))+
      row('HP '+u.hp+' / '+u.maxHp+' ／ ATK '+effectiveAttack(b,u)+' ／ DEF '+effectiveDefense(u,b)+' ／ MOV '+(m.move?movement(u,b.round):0))+
      affinities(u.model,b,u)],
    ['武装',u.weapons.map(id=>{
      const w=weaponFor(u.model,id),cd=Math.max(0,(u.cooldown[id]??0)-b.round);
      return '<div>'+weaponInfo(u.model,id,u)+row((m.weapons.includes(id)?'固定武装':'選択武装')+' ／ '+
        (w.kind?'支援資源 ':'残弾 ')+(u.capacity[id]===undefined?'無制限':u.ammo[id]+' / '+u.capacity[id])+
        ' ／ CD残り '+cd+'R'+(partWeapons(u,id)?' ／ 部位破壊により使用不能':''))+'</div>';
    }).join('')||row('武装なし')],
    ['特殊・状態',
      row('移動 '+(u.move?'可能':'不可')+' ／ 主行動 '+(u.main?u.attacksLeft??1:0)+'回')+
      row(roles[u.model]??m.group)+
      (m.defense?row('防御時の被害軽減 '+m.defense+'%'):'')+
      (m.regeneration?row('所属ターン開始時に自己再生 '+m.regeneration+'%'):'')+
      (u.magazine?row('マガジン '+magazines[u.magazine].name+' ／ '+magazines[u.magazine].effect):'')+
      (u.suppression?row('牽制 '+u.suppression.percent+'% ／ R'+u.suppression.through+'の対象手番終了まで'):'')+
      (u.guarding?row('防御中'):'')+(u.overwatch?row('迎撃待機・'+weaponFor(u.model,u.overwatch).name):'')+
      (u.burn?row('燃焼 残り'+u.burn.remaining+'R'):'')+
      ([['冷却',u.chill?.through],[u.bound?.frozen?'凍結':'拘束',u.bound?.through],['飛行阻害',u.flightBlock?.through],
        [u.electronicStop?.reduced?'電子停止軽減':'電子停止',u.electronicStop?.through],['電磁障害',u.disruptionThrough]] as const)
        .filter(([,until])=>until!==undefined&&until>=b.round).map(([label,until])=>row(label+' R'+until+'まで')).join('')+
      ([['外殻破損',u.shellBreak],['装甲破壊',u.armorBreak],['再生抑制',u.regenerationSuppressed]] as const)
        .filter(([,count])=>!!count).map(([label,count])=>row(label+' 残り'+count+'手番')).join('')+
      (u.model==='R18'?row(u.titanMode?.melee?'近接モード':'砲撃モード'):'')+
      (u.model==='B02'?row(u.chimeraMode?.biological?'生体モード':'機械モード'):'')+
      (u.model==='R20'?row('現在の形態 '+omnicronPhase(u)+' ／ 自己障壁 '+omnicronBarrier(b,u)+'%'):'')+
      (u.model==='B04'?row('現在の形態 '+formLabels[u.genesionForm??'bio-dominant']+' ／ 形態再生 '+(u.parts.regenOrgan?genesionFormOf(u)!.regeneration:0)+'%'):'')+
      (u.genesionEvolution?row('生体進化 '+u.genesionEvolution):'')+
      [...(u.genesionAdaptation??[]),...(u.resistAdaptations??[]),...(u.robotAdaptation?[u.robotAdaptation]:[])]
        .map(entry=>row(attributes[entry.attribute]+'適応 R'+entry.until+'の自軍手番開始まで')).join('')+
      (u.usedOrgans?.length?row('使用済み器官 '+u.usedOrgans.map(id=>parts.find(part=>part.id===id)?.label??id).join('・')):'')+
      u.equipment.map(id=>row('装備 '+equipment[id]?.name+' ／ '+equipment[id]?.description)).join('')+
      (u.side==='player'?(m.merits??[]).map((merit,index)=>row('功績 Lv'+(u.ranks[index]??0)+' ／ '+meritCondition(merit))).join(''):'')],
    ...(parts.length?[['部位',parts.map(part=>{
      const linked=u.weapons.filter(id=>{
        const w=weaponFor(u.model,id);
        return w.parts?.includes(part.id)||w.anyPart?.includes(part.id);
      });
      const stopped=linked.filter(id=>!u.parts[part.id]&&partWeapons(u,id));
      return row(part.label+'（'+(part.airCells?.length?'地上・空中':layerName(part.layer))+'） '+u.parts[part.id]+'/'+u.partMax[part.id]+
        (u.parts[part.id]===0?' ／ 破壊済み':'')+' ／ '+(u.model==='B04'&&genesionPartEffects[part.id]||partEffect(part))+
        (linked.length?' ／ 関連武装 '+linked.map(id=>weaponFor(u.model,id).name).join('・'):'')+
        (stopped.length?' ／ 停止 '+stopped.map(id=>weaponFor(u.model,id).name).join('・'):''));
    }).join('')]]:[]),
  ];
  dialog.innerHTML='<header><h2 id="unit-popup-title">'+esc(unitName(u))+'</h2><form method="dialog"><button>閉じる</button></form></header>'+
    '<nav aria-label="詳細の分類">'+tabs.map(([label],i)=>'<button type="button" data-unit-tab="'+i+'" aria-pressed="'+(i===0)+'">'+esc(label)+'</button>').join('')+'</nav>'+
    '<div class="unit-popup-body">'+tabs.map(([,body],i)=>'<section data-unit-panel="'+i+'"'+(i?' hidden':'')+'>'+body+'</section>').join('')+'</div>';
  dialog.addEventListener('click',event=>{
    const tab=(event.target as HTMLElement).closest<HTMLElement>('[data-unit-tab]');
    if(!tab)return;
    for(const button of dialog.querySelectorAll<HTMLElement>('[data-unit-tab]'))button.setAttribute('aria-pressed',String(button===tab));
    for(const panel of dialog.querySelectorAll<HTMLElement>('[data-unit-panel]'))panel.hidden=panel.dataset.unitPanel!==tab.dataset.unitTab;
    dialog.querySelector('.unit-popup-body')?.scrollTo(0,0);
  });
  dialog.addEventListener('close',()=>{
    dialog.remove();
    (trigger.isConnected?trigger:document.querySelector<HTMLElement>('.battle-field'))?.focus({preventScroll:true});
  },{once:true});
  document.body.append(dialog);
  dialog.showModal();
}
