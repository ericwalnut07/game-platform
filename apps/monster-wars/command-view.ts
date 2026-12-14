import { informationButton } from './information-record';
import { compatibleMagazines, magazineForWeapon, magazines } from '../../src/games/monster-wars/magazines';
import { modelGroups } from './model-groups';
import { threeDifficulties, isThreeDifficulty, officialExp } from '../../src/games/monster-wars/three-difficulty';
import { campaignProgress } from '../../src/games/monster-wars/official-campaign';
import { missionIdsOfficial } from '../../src/games/monster-wars/official-ids';
import { missionFortyStage } from '../../src/games/monster-wars/mission-forty';
import { entryToAdd, availableMagazines, directMission, directPendingEnemies, meritThreshold, missionFortySortieError, campaignMissionIds, campaignGroups, campaignMaxLevel, favoriteError, favoriteLimit, favoriteNameLimit, level, levelUpCost, incompatibleEquipment, meritRanks, rosterCost, rosterCosts, sortieError, available, key, validEntry, type Campaign } from '../../src/games/monster-wars/campaign';
import { designatedEquipment, designationTargetLabel, designationTargets, equipment, equipmentFor, models, modelFor, weaponFor, loadoutItemCost } from '../../src/games/monster-wars/catalog';
import { unit } from '../../src/games/monster-wars/battle-state';
import { movement } from '../../src/games/monster-wars/battle';
import { ceiling, debrief, missionFor, missionTerrain, recommended } from '../../src/games/monster-wars/missions';
import type { Difficulty, RosterEntry } from '../../src/games/monster-wars/types';
import { portrait } from './art';
import { btn, controlModeClass, controlModeLabel, esc, icons, meritCondition, weaponDescription, weaponInfo } from './presentation';

const difficulties:readonly Difficulty[]=['easy','normal'];
const difficultyName=(d:Difficulty)=>d==='easy'?'Easy':d==='normal'?'Normal':d==='hard'?'Hard':'Inferno';
const head=(title:string,actions:string,extra='')=>'<div class="command-head"><div><h1>'+title+'</h1>'+extra+'</div><nav>'+actions+'</nav></div>';
const commandOptions=()=>'<details class="command-options"><summary>オプション</summary>'+
  '<div class="command-menu">'+informationButton()+btn('キーボード設定','keyboard-settings')+btn('書き出す','export')+btn('戻る','go-home')+'</div></details>';
const panel=(title:string,content:string,extra='',footer='')=>
  '<section class="command-panel '+extra+'"><h2>'+title+'</h2><div class="command-scroll">'+content+'</div>'+footer+'</section>';
function image(id:string,large=false){
  const src=portrait(id);
  return src?'<img class="'+(large?'inspect-art':'model-thumb')+'" src="'+esc(src)+'" alt="">':'<span>'+esc(icons[id]??'？')+'</span>';
}
function mapPreview(m:ReturnType<typeof missionFor>){
  const tiles=missionTerrain(m);
  const route=new Set(m.escort?.route.map(({at:[x,y]})=>y*m.size+x));
  return '<div class="map-preview" role="img" aria-label="'+(route.size?'戦場の地形図と輸送車の予定経路':'戦場の地形図')+'" style="--map-size:'+m.size+'">'+tiles.map((t,i)=>'<i class="'+t+(route.has(i)?' route-preview':'')+'" aria-hidden="true"></i>').join('')+'</div>'+
    '<div class="map-legend">'+(['plain','road','forest','rubble','building'] as const).map((terrain,i)=>
      '<small><i class="'+terrain+'"></i>'+['平地','道路','森林','瓦礫','建物'][i]+'</small>').join('')+
      (route.size?'<small><i class="route-preview"></i>輸送車の予定経路</small>':'')+'</div>';
}
const tacticalNotes:Readonly<Record<string,string>>={
  M09:'間接攻撃ができる自走砲と修理車を組み合わせ、砲撃部隊を維持しながら進みましょう。',
  M10:'空中を攻撃できる武装を複数用意してください。スカイラは空中と地上を切り替えます。',
  M12:'施設に向かうデストロンを優先して足止めし、修理役の行動を確保しましょう。',
  M20:'自軍は輸送車の予定経路を塞がず、経路の側面から護衛してください。狭い曲がり角では先回りした敵を優先しましょう。',
  M31:'施設の耐久だけでなく、挟撃を受ける自軍の生存を優先しましょう。',
  M39:'最初に交戦する指定対象を一体に絞り、側面から接近しましょう。',
  M40:'第2段階では側面から接近し、再生抑制を持つ部隊を護衛しながら射程へ進めましょう。',
};
function tacticalNote(id:string,d:Difficulty,formal?:boolean){
  const note=formal&&(id==='M32'&&d==='normal'?
    '南西側で重火器と対空武装の射線を確保し、ネクサビーストを狙いましょう。予告範囲からは退避し、東側からの増援に注意してください。':tacticalNotes[id]);
  return note?'<p class="mission-tactical-note"><strong>攻略のヒント</strong> '+esc(note)+'</p>':'';
}
export function missionsView(c:Campaign,id:string,d:Difficulty,internal=false){
  const final=c.edition==='official'&&id==='M40';
  const m=final?missionFortyStage(d,1):missionFor(id,undefined,d);
  const second=final?missionFortyStage(d,2):undefined;
  const ids=campaignMissionIds(c);
  const list=ids.map(candidate=>{
    const v=missionFor(candidate,undefined,d),wins=c.wins[key(candidate,d)]??0,open=available(c,candidate,d);
    const label=candidate==='M40'?'M40 最終作戦':v.name;
    const reward=(first:boolean)=>v.formal&&isThreeDifficulty(d)?officialExp(v.number,d,first):debrief(d,first);
    const status=wins?'クリア済・再戦':!open?'未解禁':'初回';
    return '<button type="button" class="mission '+(id===candidate?'on':'')+'" data-a="mission" data-value="'+esc(candidate)+'"'+(!open?' disabled':'')+'>'+
      esc(label)+'<small>推奨Lv '+recommended(v,d)+' ／ '+status+' ／ '+reward(!wins)+' EXP</small></button>';
  }).join('');
  const choices=c.edition==='official'?threeDifficulties:difficulties;
  const actions=choices.map(value=>btn(difficultyName(value),'difficulty',value,false,d===value?'on':'')).join('')+(internal?btn('内部試遊・直接出撃','direct-picker'):'')+btn('兵種育成','training')+btn('図鑑','open-book')+commandOptions();
  const [first,replay]=m.formal&&isThreeDifficulty(d)?[officialExp(m.number,d,true),officialExp(m.number,d,false)]:[debrief(d,true),debrief(d,false)];
  const unlockNote=c.edition==='official'&&d==='inferno'&&!available(c,'M01','inferno')
    ?'<p>InfernoはHard全40作戦のクリアで解禁。Hardクリア数 '+campaignProgress(c.wins).byDifficulty.hard+' / 40</p>':'';
  const limits=unlockNote+'<p>推奨Lv '+recommended(m,d)+' ／ 編成上限 '+ceiling(m,d)+' ／ 最大 '+m.limit+'R</p>'+
    '<p>勝利条件　'+esc(m.briefing)+'</p>'+tacticalNote(id,d,m.formal)+(second?'<p>第2段階　'+esc(second.briefing)+' ／ 最大 '+second.limit+'R</p><p>'+esc(missionFortySortieError(c,d))+'</p>':'')+'<p>敗北条件　自軍全滅'+(m.goal==='defend'?'・施設破壊':'・制限ラウンド超過')+'</p>'+
    '<p>初回 '+first+' EXP ／ 再挑戦 '+replay+' EXP</p>'+
    (m.formal&&d==='hard'?'<p>Hardは対応するNormalの勝利後に挑戦できます。育成はNormalを先に進めるのが基本です。</p>':'');
  return '<main class="command-screen compact-command-screen">'+head('作戦選択',actions)+
    '<div class="command-grid mission-grid">'+panel('作戦一覧',list)+panel(esc(m.name)+' ・ '+difficultyName(d),
      '<div class="mission-overview"><div class="mission-preview">'+mapPreview(m)+'</div><div>'+limits+'</div></div>','mission-detail',
      '<div class="command-footer">'+btn('編成へ進む','formation','',!available(c,id,d),'primary')+'</div>')+'</div></main>';
}
function preview(c:Campaign,entry:RosterEntry,index:number,l:number,roster=c.roster){
  return unit({id:'preview',model:entry.model,at:[0,0],facing:0},'player',l,100,{...c,roster},index);
}
const groups=campaignGroups;
const gearNames=(e:RosterEntry)=>[...(e.magazine?[magazines[e.magazine].name]:[]),...e.weapons.map(id=>weaponFor(e.model,id).name),...e.equipment.map(id=>equipmentFor(id).name)].map(esc).join('・')||'標準装備';
function slotOptions(c:Campaign,entry:RosterEntry,which:'weapons'|'equipment',index:number){
  return c.open.filter(id=>{
    if(which==='weapons'?!id.startsWith('W'):!Object.hasOwn(equipment,id))return false;
    const next={...entry,[which]:[...entry[which].filter((_,j)=>index!==j),id]};
    if(which==='weapons'&&c.edition==='official'){
      const removed=incompatibleEquipment(next);
      next.equipment=next.equipment.filter(id=>!removed.includes(id));
    }
    return validEntry(c,next);
  });
}
function gearSlots(c:Campaign,entry:RosterEntry,which:'weapons'|'equipment',max:number){
  return Array.from({length:max},(_,i)=>{
    const allowed=slotOptions(c,entry,which,i);
    return '<label>'+(which==='weapons'?'武装':'追加装備')+' '+(i+1)+'<select data-change="gear" data-kind="'+which+'" data-index="'+i+'"><option value="">なし</option>'+
      allowed.map(id=>{
        const item=which==='equipment'?equipmentFor(id):weaponFor(entry.model,id);
        return '<option value="'+esc(id)+'"'+(entry[which][i]===id?' selected':'')+'>'+esc(item.name)+' ＋'+loadoutItemCost(id,c.edition)+'</option>';
      }).join('')+'</select></label>';
  }).join('');
}
function designationSelectors(entry:RosterEntry){
  return designatedEquipment.filter(key=>entry.equipment.includes(key)).map(key=>
    '<label>'+esc(equipmentFor(key).name)+'の対象<select data-change="gear-target" data-kind="'+key+'"><option value="">未指定</option>'+
    designationTargets(key,entry.model,entry.weapons).map(id=>'<option value="'+esc(id)+'"'+
      (entry.equipmentTargets?.[key]===id?' selected':'')+'>'+esc(designationTargetLabel(entry.model,id))+'</option>').join('')+
    '</select></label>').join('');
}
function magazineSlot(c:Campaign,entry:RosterEntry){
  const compatible=compatibleMagazines(entry.model);
  if(c.edition!=='official'||!compatible.length)return '';
  const owned=availableMagazines(c);
  return '<label>マガジン（COST 0）<select data-change="magazine"><option value="">未装着</option>'+
    compatible.map(id=>'<option value="'+id+'"'+(owned.includes(id)?'':' disabled')+(entry.magazine===id?' selected':'')+'>'+
      esc(magazines[id].name+' ／ '+(owned.includes(id)?magazines[id].effect:'未解禁'))+'</option>').join('')+'</select></label>';
}
function gearInfo(e:RosterEntry,edition?:Campaign['edition'],weaponSet=e.weapons){
  const magazine=e.magazine;
  const applied=magazine?[...modelFor(e.model).weapons,...weaponSet].filter(id=>magazineForWeapon(e,id,weaponFor(e.model,id))).map(id=>weaponFor(e.model,id).name):[];
  return (magazine?'<p>'+esc(magazines[magazine].name+' ／ '+magazines[magazine].effect+' ／ COST 0 ／ 適用武装 '+applied.join('・'))+'</p>':'')+
    e.weapons.map(id=>'<p>'+weaponInfo(e.model,id)+' ／ COST '+loadoutItemCost(id,edition)+'</p>').join('')+
    e.equipment.map(id=>'<p><strong>'+esc(equipmentFor(id).name)+'</strong> '+esc(equipmentFor(id).description)+' ／ COST '+loadoutItemCost(id,edition)+'</p>').join('');
}
function formationWeaponCard(c:Campaign,entry:RosterEntry,id:string,view:ReturnType<typeof unit>,cost:boolean){
  const description=weaponDescription(entry.model,id,view);
  return '<article class="formation-weapon" data-weapon-id="'+esc(id)+'">'+
    '<p>'+weaponInfo(entry.model,id,view)+(cost?' <small>／ COST '+loadoutItemCost(id,c.edition)+'</small>':'')+'</p>'+
    '<p><b>使用条件</b> '+esc(description.conditions.join(' ／ '))+'</p>'+
    '<p><b>追加効果</b> '+esc(description.effects.join(' ／ ')||'なし')+'</p></article>';
}
function formationWeaponGroup(c:Campaign,entry:RosterEntry,ids:readonly string[],view:ReturnType<typeof unit>,
  title:string,kind:'fixed'|'selected'|'options',empty:string){
  return '<section class="formation-weapons" data-weapon-group="'+kind+'" aria-label="'+esc(title)+'"><h3>'+esc(title)+'</h3>'+
    (ids.length?ids.map(id=>formationWeaponCard(c,entry,id,view,kind!=='fixed')).join(''):'<p class="muted">'+esc(empty)+'</p>')+'</section>';
}
export function directPickerView(){
  const ids=missionIdsOfficial.filter(id=>threeDifficulties.some(d=>directMission(id,d)));
  const list=ids.map(id=>{
    const actions=threeDifficulties.flatMap(d=>{
      const m=directMission(id,d);
      if(!m)return [];
      const pending=directPendingEnemies(id,d).length>0;
      const base=btn(difficultyName(d)+(pending?'（編成確認のみ）':''),'direct-select',id+':'+d);
      if(id!=='M40')return [base];
      return [base,...([1,2] as const).map(stage=>btn(difficultyName(d)+' 第'+stage+'段階のみ','direct-select',id+':'+d+':'+stage))];
    }).join('');
    return '<section class="panel"><h2>'+esc(id)+'</h2><div class="actions">'+actions+'</div></section>';
  }).join('');
  return '<main class="command-screen">'+head('内部試遊・直接出撃',btn('通常進行に戻る','direct-back'),
    '<p>難易度を選ぶと専用の編成を開きます。戦闘中の作戦は同じボタンから再開できます。</p>'+
    '<p>内部試遊の勝利は通常進行のクリア記録・解禁に反映されません。</p><p>推奨兵種Lv、功績Lv0。所有装備は想定進行と正式解禁表から算出します。</p><p>M40の難易度名のみのボタンは通し試遊です。第2段階のみは全員がHP・弾薬満タンで開始します。</p>')+list+'</main>';
}
export function formationView(c:Campaign,id:string,d:Difficulty,index:number,edit:RosterEntry|undefined,direct=false,stage?:1|2){
  const m=(direct?directMission(id,d,stage):undefined)??missionFor(id,undefined,d),cap=ceiling(m,d),cost=rosterCost(c.roster,c.edition),gate=sortieError(c,id,d,direct,stage),costs=rosterCosts(c.roster,c.edition);
  const sum=(field:'base'|'duplicate'|'weapon'|'gear')=>costs.reduce((n,line)=>n+line[field],0);
  const candidates=modelGroups(c.open.filter(model=>models[model]?.slots),model=>{
    const entry=entryToAdd(c,model);
    return preview(c,entry,0,level(c.levels[modelFor(model).group]??0),[entry]);
  },model=>{
    const def=modelFor(model),entry=entryToAdd(c,model),delta=rosterCost([...c.roster,entry],c.edition)-cost;
    return '<article class="formation-row">'+image(model)+'<div><strong>'+esc(def.name)+'</strong><small>'+esc(def.group)+' Lv'+level(c.levels[def.group]??0)+
      ' ／ 基本 '+def.cost+' ／ '+c.roster.filter(e=>e.model===model).length+'隊</small>'+
      (c.lastLoadout?.[model]?'<small>前回装備：'+gearNames(entry)+'</small>':'')+'</div>'+
      btn('追加 ＋'+delta,'add',model)+'</article>';
  });
  const lines=c.roster.map((e,i)=>'<article class="formation-row '+(index===i?'chosen':'')+'">'+image(e.model)+'<div><button type="button" class="select-entry" data-a="edit" data-value="'+i+'" aria-pressed="'+(index===i)+'">'+
    esc(modelFor(e.model).name)+' <small>Lv'+level(c.levels[modelFor(e.model).group]??0)+' ／ COST '+costs[i]?.total+'</small></button><small>'+gearNames(e)+'</small></div>'+
    btn('外す','remove',String(i))+'</article>').join('');
  const original=c.roster[index],entry=edit??original;
  let inspection='<p class="muted">編成の部隊を選択してください。</p>';
  if(entry&&original){
    const def=modelFor(entry.model),l=level(c.levels[def.group]??0);
    const edited=c.roster.map((e,i)=>i===index?entry:e),afterCost=rosterCost(edited,c.edition);
    const before=preview(c,original,index,l),after=preview(c,entry,index,l,edited);
    const uses=Object.keys({...before.capacity,...after.capacity}).map(weapon=>
      '<p>'+esc(weaponFor(entry.model,weapon).name)+' 使用回数 '+(before.capacity[weapon]??'–')+' → '+(after.capacity[weapon]??'–')+'</p>').join('');
    const stats=(u:ReturnType<typeof unit>)=>'HP '+u.maxHp+' ／ ATK '+u.atk+' ／ DEF '+def.def+' ／ MOV '+movement(u);
    const ranks=meritRanks(c,entry.model);
    const availableWeapons=[...new Set(Array.from({length:def.slots![0]},(_,i)=>slotOptions(c,entry,'weapons',i)).flat())]
      .filter(id=>!entry.weapons.includes(id));
    inspection='<div class="formation-unit-summary">'+image(entry.model,true)+'<div><h3>'+esc(def.name)+' ・ '+esc(def.group)+' Lv'+l+
      '</h3><p>'+stats(before)+'</p></div></div>'+
      formationWeaponGroup(c,entry,def.weapons,after,'固定武装','fixed','固定武装なし')+
      '<div class="gear">'+gearSlots(c,entry,'weapons',def.slots![0])+gearSlots(c,entry,'equipment',def.slots![1])+designationSelectors(entry)+magazineSlot(c,entry)+'</div>'+
      '<div class="formation-control-mode" role="group" aria-label="操作モード">'+[false,true].map(automatic=>
        '<button type="button" class="'+controlModeClass(automatic)+'" data-a="formation-mode" data-value="'+automatic+
        '" aria-pressed="'+(!!entry.automatic===automatic)+'">'+controlModeLabel(automatic)+'</button>').join('')+'</div>'+
      (edit?'<section class="gear-comparison"><h3>装備変更の比較</h3><p>変更後 '+stats(after)+'</p><p>編成COST '+cost+' → '+afterCost+
      ' ／ 残り '+(cap-afterCost)+'</p>'+uses+'<div class="gear-diff"><div><h3>現在</h3>'+ (gearInfo(original,c.edition)||'<p>標準装備</p>')+
      '</div><div><h3>候補</h3>'+(gearInfo(entry,c.edition)||'<p>標準装備</p>')+'</div></div></section>':'')+
      formationWeaponGroup(c,entry,entry.weapons,after,edit?'追加武装（変更候補）':'追加武装（装着中）','selected','装着なし')+
      formationWeaponGroup(c,entry,availableWeapons,after,'追加可能な武装','options','装着できる他の解禁済み武装なし')+
      (!edit&&(entry.equipment.length||entry.magazine)?'<section class="formation-weapons"><h3>追加装備・マガジン</h3>'+
        gearInfo({...entry,weapons:[]},c.edition,entry.weapons)+'</section>':'')+
      '<details class="formation-merits"><summary>功績を表示</summary>'+
      (def.merits??[]).map((merit,i)=>{
        const score=c.merits[entry.model]?.[merit.metric]??0,target=[1,3,6,10,15][ranks[i]??0];
        return '<p>'+esc(meritCondition(merit))+' ／ Lv'+ranks[i]+' ／ '+score+(target?' / '+meritThreshold(merit.threshold,target,c.edition==='official'):'（最大）')+'</p>';
      }).join('')+'</details>';
  }
  const gearActions=edit?'<div class="actions gear-actions">'+btn('装備変更を適用','apply-gear','',false,'primary')+
    btn('変更を取消','cancel-gear')+'</div>':'';
  const meter='<div class="formation-totals"><div class="cost-line">編成COST <strong data-cost="'+cost+'">'+cost+' / '+cap+'</strong> ／ 残り '+(cap-cost)+'</div>'+
    '<progress class="cost-gauge '+(cost>cap?'over':'')+'" aria-label="編成COST" value="'+Math.min(cost,cap)+'" max="'+cap+'"></progress>'+
    '<small class="cost-breakdown">基本 '+sum('base')+' ＋ 重複 '+sum('duplicate')+' ＋ 武装 '+sum('weapon')+' ＋ 装備 '+sum('gear')+'</small></div>';
  const actions=btn(direct?'試遊一覧へ':'作戦選択へ','missions')+(direct?'':btn('兵種育成','training',entry?modelFor(entry.model).group:''))+
    btn('お気に入り編成','favorites')+btn('配置へ','prepare','',!!gate,'primary')+commandOptions();
  return '<main class="command-screen compact-command-screen"><div class="command-head formation-head">'+
    '<div class="formation-heading"><h1>'+(direct?'内部試遊の出撃編成':'出撃編成')+'</h1><small>'+esc(m.name)+' ・ '+difficultyName(d)+(stage?' ・ 第'+stage+'段階のみ':'')+'</small></div>'+
    meter+'<nav>'+actions+'</nav></div>'+
    (gate?'<p class="error formation-gate">'+esc(gate)+'</p>':'')+tacticalNote(id,d,m.formal)+'<div class="command-grid formation-grid">'+panel('編成に追加',candidates)+
    panel('現在の編成',lines||'<p>編成が空です。</p>')+panel('装備・功績',inspection,'',gearActions)+'</div></main>';
}
export function trainingView(c:Campaign,selected:string){
  const list=groups(c).map(group=>{
    const l=level(c.levels[group]??0),cost=levelUpCost(c,group);
    const details=cost===undefined?'':c.open.filter(id=>models[id]?.slots&&modelFor(id).group===group).map(model=>{
      const pose={id:'growth',model,at:[0,0] as [number,number],facing:0 as const};
      const a=unit(pose,'player',l,100,c),b=unit(pose,'player',l+1,100,c);
      return '<p>'+esc(modelFor(model).name)+' ／ HP '+a.maxHp+' → '+b.maxHp+' ／ ATK '+a.atk+' → '+b.atk+'</p>';
    }).join('');
    return '<article class="training-unit'+(group===selected?' chosen':'')+'"><h3>'+esc(group)+' ・ Lv'+l+(cost===undefined?'':' → Lv'+(l+1))+'</h3>'+
      (cost===undefined?'<p>最大レベル（Lv'+campaignMaxLevel(c)+'）</p>':'<p>必要 '+cost+' EXP'+(cost>c.xp?' ／ 経験値不足（あと '+(cost-c.xp)+'）':'')+'</p>'+
      btn('レベルアップ','level-up',group,cost>c.xp,'primary')+'<details'+(group===selected?' open':'')+'><summary>モデル別の成長</summary>'+details+'</details>')+'</article>';
  }).join('');
  return '<main class="command-screen">'+head('兵種育成',btn('育成を閉じる','close-training'),'<p>共通の未使用経験値 <strong>'+c.xp+' EXP</strong></p>')+
    '<div class="command-grid">'+panel('兵種ごとのレベル','<div class="training-list">'+list+'</div>')+'</div></main>';
}
export function favoritesView(c:Campaign,id:string,d:Difficulty,direct=false,stage?:1|2){
  const slots=Array.from({length:favoriteLimit},(_,i)=>{
    const slot=i+1,f=c.favorites?.find(f=>f.slot===slot);
    const error=f?favoriteError(c,f.roster):'';
    const gate=f&&!error?sortieError({...c,roster:f.roster},id,d,direct,stage):error;
    return '<article class="favorite-slot" data-slot="'+slot+'"><h3>'+slot+'枠目'+(f?' ・ '+esc(f.name):' ・ 未登録')+'</h3>'+
      '<label>編成名<input type="text" maxlength="'+favoriteNameLimit+'" value="'+esc(f?.name??'')+'" autocomplete="off" placeholder="編成'+slot+'"></label>'+
      (f?'<p>'+f.roster.length+'隊'+(error?'':' ／ COST '+rosterCost(f.roster,c.edition))+' ／ '+(gate?esc(gate):'出撃可能')+'</p>'+
      '<details><summary>編成内容</summary>'+f.roster.map(e=>'<p>'+esc(models[e.model]?.name??e.model)+' ／ '+(error?esc([...e.weapons,...e.equipment].join('・')):gearNames(e))+'</p>').join('')+'</details>':'')+
      '<div class="actions">'+(f?btn('呼び出し','favorite-load',String(slot),!!error)+btn('名前変更','favorite-rename',String(slot))+btn('削除','favorite-delete',String(slot)):'')+
      btn(f?'現在の編成で上書き':'現在の編成を登録','favorite-save',String(slot))+'</div></article>';
  }).join('');
  return '<main class="command-screen">'+head('お気に入り編成',btn('編成へ戻る','formation'))+'<div class="command-grid">'+panel('登録枠',slots)+'</div></main>';
}
