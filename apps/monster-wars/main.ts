import { informationButton, openInformationRecord } from './information-record';
import { ArtworkFacingMemory } from './art-facing';
import { actionForKey, availableFocus, confirmKeyboard, keyboardDialog, keyStroke, loadKeyboard } from './keyboard';
import { directMagazineRights, magazineForWeapon, magazineIds, magazines, magazineWeapon } from '../../src/games/monster-wars/magazines';
import { changeModelGrouping, rememberModelGroups } from './model-groups';
import { isThreeDifficulty } from '../../src/games/monster-wars/three-difficulty';
import { effectiveAttack } from '../../src/games/monster-wars/battle-state';
import './style.css';
import { designatedEquipment, designationTargets, weaponFor, modelFor, equipmentFor } from '../../src/games/monster-wars/catalog';
import { available, entryToAdd, removeRosterEntry, campaignMissionIds, changeFavorite, directCampaign, directMission, freshCampaign, incompatibleEquipment, levelUp, sortieError, validEntry, type DirectSortie } from '../../src/games/monster-wars/campaign';
import { battleMission, controllableUnit, createBattle, deploy, layerName, name, playerUnits, type Battle, type Order, type Target, type Unit } from '../../src/games/monster-wars/battle-state';
import { act, autoAction, canOrderGuardPoint, command, enemyAction, legalTargets, movement, paths, predictMove, validOrder, type Action } from '../../src/games/monster-wars/battle';
import { cellsOf, dirs, poseKey, same, type Step } from '../../src/games/monster-wars/grid';
import { decode as decodeEnvelope, encode, upgradeSave, type Envelope, type Progress } from '../../src/games/monster-wars/save';
import { settleBattle } from '../../src/games/monster-wars/battle-report';
import { VfxTrial } from './vfx/trial';
import { DamageNumbers, damageMark } from './damage-numbers';
import { EffectsPlayer, getMode, saveMode } from './vfx/player';
import { modeLabels, modes, type Mode } from './vfx/timeline';
import { resultView } from './result-view';
import { effectiveDefense } from '../../src/games/monster-wars/attack';
import { controlModeClass, controlModeLabel, arrows, btn, esc, encyclopediaPage, statusNames, unitDetails, showUnitPopup, weaponDirection } from './presentation';
import { ArtPreview } from './art-preview';
import { installArt } from './art';
import { installPan, renderBoard, type LayerView } from './board';
import { BattleCamera, hpGauge, roster, unitLayer, unitStatus } from './battle-view';
import { directPickerView, favoritesView, formationView, missionsView, trainingView } from './command-view';
import { openStorage } from './storage';
import type { Cell, Difficulty, Direction, Layer, Pose, RosterEntry } from '../../src/games/monster-wars/types';

installArt();
const root=document.querySelector<HTMLElement>('#app')!;
const camera=new BattleCamera();
const keyboard=loadKeyboard(localStorage);
let cursor:Cell=[0,0];
let importTrigger:HTMLElement|undefined;
let keyboardInput=false;
let renderedScreen='';
const effects=new EffectsPlayer();
const damageNumbers=new DamageNumbers();
const damageKey='monster-wars:damage-numbers';
let showDamage=true;
try{showDamage=localStorage.getItem(damageKey)!=='off';}catch{/* Session-only preference. */}
let effectMode=getMode();
const collapsed={left:false,right:false};
const listScroll=new Map<string,number>();
let logFollow=true, optionsOpen=false, conditionsOpen=false;
const mapPreference='monster-wars:battle-layout';
let fullMap=false;
try{fullMap=localStorage.getItem(mapPreference)==='map';}catch{/* Session-only preference. */}
let mapCommands=false;
let mapInfo='';
let lastMapTap:{battle:Battle;unit:string;time:number}|undefined;
const mapMode=()=>fullMap&&screen==='battle';

let intelJump:'top'|'choice'|undefined;
const file=document.querySelector<HTMLInputElement>('#import')!;
declare const __MONSTER_WARS_OFFICIAL__:boolean;
const official=typeof __MONSTER_WARS_OFFICIAL__!=='undefined'&&__MONSTER_WARS_OFFICIAL__;
const edition=official?'official':'prototype';
declare const __MONSTER_WARS_DIRECT__:boolean;
const internal=official&&typeof __MONSTER_WARS_DIRECT__!=='undefined'&&__MONSTER_WARS_DIRECT__;
const release=official&&!internal;
let direct:DirectSortie|undefined;
const decode=(value:unknown)=>decodeEnvelope(value,edition,direct);
const makeSaveId=()=>globalThis.crypto?.randomUUID?.()??'mw-'+Date.now()+'-'+Math.random();
const newCampaign=()=>freshCampaign(official?'official':undefined);
let store:Awaited<ReturnType<typeof openStorage>>|undefined;
let saved:Envelope|undefined, backup:Envelope|undefined, draft:Battle|undefined, difficulty:Difficulty=official?'normal':'easy', mission=campaignMissionIds(newCampaign())[0];
let normalSession:{store:typeof store;saved:typeof saved;backup:typeof backup;temporary:boolean;corrupt:boolean;mission:string;difficulty:Difficulty}|undefined;
let pickerFrom='title';
let artPreview:ArtPreview|undefined;
let vfxTrial:VfxTrial|undefined;
let screen='title', message='', busy=false, corrupt=false, temporary=false, blocked=false, retrySave:(()=>void)|undefined;
let selected='', weapon='', mode='', planned:Pose|undefined, target:Target|undefined, layer:Layer='ground', gear=-1;
let orderPanel=false, orderIds=new Set<string>(), orderScope:'unit'|'all'='unit', pickOrder:'focus'|'guard'|undefined;
let scheduled:Battle|undefined;
let trainingFrom='base', trainingGroup='';
const commandScroll=new Map<string,number>();
let layerView:LayerView='both', detail=false, inspectCell:Cell|undefined;
let bookFrom='base', bookTab:'ally'|'enemy'|'magazine'='ally', bookModel='', draftGear:RosterEntry|undefined;
installPan(root,(pane,scale,from,to)=>{
  if(pane.closest('.battle-workspace'))camera.pinch(pane,scale,from,to);
},element=>{
  const b=active(),id=element.closest<HTMLElement>('[data-hold-unit]')?.dataset.holdUnit;
  if(!mapMode()||pickOrder||!b||!id||b.side!=='player'||b.result||b.rules===1||busy||blocked||effects.playing||b.automation)return;
  const unit=playerUnits(b).find(v=>v.id===id);
  if(unit)return ()=>{
    if(!mapMode()||active()!==b||busy||blocked||effects.playing||!element.isConnected)return false;
    void battleAction({type:'configure',ids:[id],automatic:!unit.automatic});
    return true;
  };
},()=>{lastMapTap=undefined;});
const campaign=()=>{
  const base=saved!.payload.campaign;
  if(!direct)return base;
  const rights=directMagazineRights(Number(direct.mission.slice(1)),direct.difficulty);
  return rights.every(id=>base.open.includes(id))?base:{...base,open:[...new Set([...base.open,...rights])]};
};
const active=()=>saved?.payload.battle;
const activeUnit=(b:Battle)=>b.units.find(v=>v.id===selected&&v.hp>0);
// Even when no target or path is available, a remaining action right permits Wait.
const hasAction=(u:Unit)=>u.move||u.main;
const canAutoAct=(b:Battle)=>playerUnits(b).some(u=>u.automatic&&hasAction(u));
const orderUnits=(b:Battle,selectedUnit?:Unit)=>playerUnits(b).filter(v=>
  orderScope==='all'?v.automatic:orderIds.size?orderIds.has(v.id):v.id===selectedUnit?.id);
const orderHint=()=>pickOrder==='guard'?'自軍ユニット・防衛施設・輸送車・空きマスを選択':'集中攻撃する敵を選択';
const orderTargetAvailable=(b:Battle,v:Unit,recipients:readonly string[])=>!!pickOrder&&
  (orderScope==='all'||!recipients.includes(v.id))&&validOrder(b,{kind:pickOrder,target:v.id});
const orderTargetButton=(v:Unit)=>btn(controllableUnit(v)?v.id+' '+name(v):name(v),'order-target',v.id);
const error=(e:string)=>{message=e;render();};
function clearChoice(){lastMapTap=undefined;pickOrder=undefined;mode='';weapon='';planned=undefined;target=undefined;}
function selectUnit(u:Unit,view?:Layer){
  selected=u.id;cursor=u.at;layer=view??modelFor(u.model).layer;detail=false;inspectCell=undefined;
  intelJump='top';clearChoice();mapCommands=true;
}
function tapMapUnit(b:Battle,u:Unit){
  const now=performance.now();
  if(lastMapTap?.battle===b&&lastMapTap.unit===u.id&&now-lastMapTap.time<=800){
    lastMapTap=undefined;
    const field=root.querySelector<HTMLElement>('.battle-field');
    if(field&&!document.querySelector('dialog.unit-popup[open]'))showUnitPopup(b,u,campaign(),field);
    return true;
  }
  message='';
  selectUnit(u,layerView==='both'?undefined:layerView);
  lastMapTap={battle:b,unit:u.id,time:now};
  return false;
}
// Display-layer filtering and tap/confirmation share the same legal target list.
function visibleAim(b:Battle,u:Unit,id:string){
  return legalTargets(b,u,id).filter(a=>layerView==='both'||a.target.layer===layerView);
}
function selectAimLayer(b:Battle,u:Unit,next:Layer){
  layer=next;
  if(layerView!=='both')layerView=next;
  if(!target)return;
  const at=target.at;
  const choices=visibleAim(b,u,weapon).filter(a=>a.target.layer===next&&same(a.target.at,at));
  const matched=choices.find(a=>a.target.ammo===target!.ammo&&a.target.part===target!.part&&a.target.strip===target!.strip)??choices[0];
  target=matched?.target;
}
function chooseAim(next:Target){
  target=next;cursor=next.at;layer=next.layer;
  if(layerView!=='both')layerView=layer;
  intelJump='choice';
}
const artworkFacing=new ArtworkFacingMemory();
function resetBattleView(){
  artworkFacing.clear();damageNumbers.clear(root);
  camera.start();listScroll.clear();orderPanel=false;orderScope='unit';orderIds.clear();logFollow=true;optionsOpen=false;conditionsOpen=false;mapInfo='';mapCommands=false;
}
async function save(payload:Progress,replace=false,afterSave?:()=>void){
  if(busy)return false;
  busy=true;
  try{
    const id=saved?.saveId??makeSaveId();
    const next=encode(payload,id,saved,direct);
    decode(next);
    if(temporary)backup=saved;
    else if(store){await store.save(next,saved,replace);if(saved)backup=saved;}
    else throw Error('端末保存を利用できません');
    saved=next;corrupt=false;blocked=false;retrySave=undefined;message='';afterSave?.();
    return true;
  }catch(e){message=(e as Error).message;blocked=true;retrySave=()=>{void save(payload,replace,afterSave).then(ok=>{
      if(ok && screen==='battle'&&payload.battle?.result)screen='result';
      else if(ok && screen==='setup'&&payload.battle){draft=undefined;orderIds.clear();if(fullMap)camera.overview();else camera.start();mapCommands=false;screen='battle';}
      else if(ok && screen==='title')screen=payload.battle?'battle':'base';
      render();
    });};return false;}
  finally{busy=false;}
}
function changeRoster(change:(roster:RosterEntry[])=>void){
  const c=campaign(),roster=structuredClone(c.roster);
  change(roster);
  if(roster.every(e=>validEntry(c,e)))void save({campaign:{...c,roster},battle:active()}).then(render);
}
async function battleAction(action:Action){
  const b=active();
  if(!b||busy||blocked||effects.playing)return;
  const next=act(b,command(b,action));
  if(!next){error('現在の手番・射線・行動権では実行できません');return;}
  const c=campaign();
  const progress=direct?{
    campaign:next.result==='win'?{...c,receipts:{...c.receipts,[next.id]:0}}:c,battle:next,
  }:settleBattle(c,next);
  const artwork=artworkFacing.forBattle(b);
  if(await save(progress,false,()=>artworkFacing.advance(b,next))){
    try{
      const playback=effects.play(root,b,next,effectMode,layerView,artwork,marks=>{
        if(showDamage)damageNumbers.show(root,b,layerView,marks);
      });
      if(playback)await playback;
      else if(showDamage){
        const marks=(next.events??[]).flatMap(event=>{
          if(event.kind!=='damage')return [];
          const unit=b.units.find(u=>u.id===event.target)??next.units.find(u=>u.id===event.target);
          const mark=unit&&damageMark(event,unit);
          return mark?[mark]:[];
        });
        damageNumbers.show(root,b,layerView,marks);
      }
    }catch{
      // The saved battle remains authoritative if presentation cannot start.
      effects.skip();
    }
    if(next.result||next.stage!==b.stage){
      const remaining=damageNumbers.remaining(b);
      if(remaining){
        busy=true;
        await new Promise(resolve=>window.setTimeout(resolve,remaining));
        busy=false;
      }
    }
    clearChoice();mapCommands=false;
    if(['move','attack','watch','guard','wait'].includes(action.type))intelJump='top';
    if(next.result)screen='result';
    render();
    root.dispatchEvent(new CustomEvent('battle-presentation',{detail:{id:next.id,revision:next.revision,events:next.events??[]}}));
  }else render();
}
function schedule(b:Battle){
  if(scheduled===b||busy||blocked||effects.playing||b.result)return;
  const action=()=>b.automation?autoAction(b):b.side==='enemy'?enemyAction(b):{type:'end'} as const;
  if(b.side==='player'&&!b.automation&&playerUnits(b).some(hasAction))return;
  scheduled=b;
  setTimeout(()=>{
    if(scheduled!==b)return;
    scheduled=undefined;
    if(screen==='battle'&&active()===b&&!blocked&&!busy)void battleAction(action());
  },60);
}
function exportSave(e=saved){
  if(!e)return;
  const a=document.createElement('a'), url=URL.createObjectURL(new Blob([JSON.stringify(e,null,2)],{type:'application/json'}));
  a.href=url;a.download=direct?'monster-wars-direct-'+direct.mission+'-'+direct.difficulty+(direct.stage===undefined?'':'-'+direct.stage)+'.json':official?'monster-wars-official-v2-save.json':'monster-wars-save.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
const status=(text:string)=>'<p class="notice" role="status">'+esc(text)+'</p>';
function titlePage(){
  return '<main class="title"><h1>モンスターウォーズ</h1>'+(internal?'<p>正式版・内部開発ビルド</p>':release?'<p>オフライン完成版</p>':'')+'<p class="muted">地球防衛軍　作戦司令部</p><section class="panel"><h2>作戦開始</h2><div class="actions">'+
    (saved?btn(active()&&!active()?.result?'戦闘を再開':'作戦司令部','continue','',false,'primary'):
      btn(store?'新規開始':'一時プレイを開始','new','',corrupt,'primary'))+
    (active()?.result?btn('戦闘結果を表示','continue-result'):'')+(saved?btn('セーブを書き出す','export'):'' )+btn('セーブを読み込む','import')+(internal?btn('内部試遊・直接出撃','direct-picker'):'')+(!release?btn('描画検証マップ','preview-open')+btn('戦闘演出の試遊','vfx-open'):'')+
    (saved?btn('図鑑','open-book'):'')+(backup?btn('直前のセーブを復元','restore'):'' )+'</div>'+
    (corrupt?'<p class="error">現在のセーブを確認できません。直前のセーブまたはJSONから復元できます。</p>':'')+
    (!store?'<p class="error">端末への自動保存を利用できません。一時プレイの進行はJSONで保管できます。</p>':'')+
    '</section><section class="panel"><h2>戦闘画面の表示</h2><div class="actions">'+
    btn('標準表示','battle-layout','standard',!fullMap,!fullMap?'on':'')+
    btn('マップ全画面','battle-layout','map',fullMap,fullMap?'on':'')+
    '</div><p class="muted">マップ全画面では、左右のパネルを閉じ、地図上の部隊をタップして操作します。</p></section></main>';
}
const effectSetting=()=>'<label class="vfx-setting">演出速度 <select data-vfx-mode>'+modes.map(mode=>
    '<option value="'+mode+'"'+(mode===effectMode?' selected':'')+'>'+modeLabels[mode]+'</option>').join('')+
    '</select></label>';
async function enterDirect(id:string,d:Difficulty,stage?:1|2){
  if(!internal||screen!=='direct-picker'||!directMission(id,d,stage))return;
  busy=true;
  let next:typeof store;
  let envelope:Envelope|undefined,prior:Envelope|undefined;
  const selection:DirectSortie={mission:id,difficulty:d,...(stage===undefined?{}:{stage})};
  try{
    next=await openStorage('official',selection);
    const raw=await next.read();
    if(raw!==undefined)envelope=decodeEnvelope(raw,'official',selection);
    const prev=await next.backup();
    if(prev!==undefined)try{prior=decodeEnvelope(prev,'official',selection);}catch{/* Keep the current trial. */}
    if(!envelope){
      envelope=encode({campaign:directCampaign(id,d)},makeSaveId(),undefined,selection);
      await next.save(envelope,undefined);
    }
  }catch(e){next?.close();error((e as Error).message);return;}
  finally{busy=false;}
  normalSession={store,saved,backup,temporary,corrupt,mission,difficulty};
  direct=selection;
  store=next;saved=envelope;backup=prior;temporary=false;corrupt=false;
  mission=id;difficulty=d;draft=undefined;draftGear=undefined;gear=0;
  const b=active();
  screen=b?(b.result?'result':'battle'):'formation';
  if(b){resetBattleView();const v=playerUnits(b)[0];if(v)selectUnit(v);}
}
function leaveDirect(){
  if(normalSession){
    store?.close();
    ({store,saved,backup,temporary,corrupt,mission,difficulty}=normalSession);
    normalSession=undefined;direct=undefined;draft=undefined;draftGear=undefined;gear=-1;
  }
  screen='direct-picker';
}
function renderBattle(b:Battle,setup:boolean){
  const u=activeUnit(b),own=!!u&&u.side==='player'&&controllableUnit(u),controllable=b.side==='player'&&!busy&&!blocked&&!b.automation,ready=own&&controllable;
  const mapOnly=fullMap&&!setup;
  const reachable=ready&&mode==='move'?paths(b,u!):new Map<string,Step[]>();
  const allAim=ready&&mode==='attack'&&u&&weapon?legalTargets(b,u,weapon):[];
  const legal=allAim.filter(a=>layerView==='both'||a.target.layer===layerView);
  const aimWeapon=u&&mode==='attack'&&weapon?magazineWeapon(u,weapon,weaponFor(u.model,weapon)):undefined;
  const aimControls=aimWeapon?'<div class="actions" aria-label="攻撃対象の層">'+(['ground','air'] as const).map(l=>
    btn(layerName(l),'layer',l,!aimWeapon.layers.includes(l),layer===l?'on':'')).join('')+'</div>':'';
  const aimHint=aimWeapon&&u?esc(aimWeapon.name)+' ／ '+aimWeapon.layers.map(layerName).join('・')+' ／ '+weaponDirection(aimWeapon)+
    (aimWeapon.directed||aimWeapon.shape==='cone'&&weaponDirection(aimWeapon)!=='任意方向の扇'?'（実際の向き '+arrows[u.facing]+'）':'')+
    ' ／ 基本射程 '+aimWeapon.range.join('–'):'';
  const noAim='射程・射線・向き・対象層を満たすマスがありません';
  const plannedPath=planned?reachable.get(poseKey(planned)):undefined;
  const forecast=u&&plannedPath?predictMove(b,u,plannedPath):null;
  const selectedAttack=target?legal.find(a=>a.target.layer===target!.layer&&a.target.ammo===target!.ammo&&a.target.part===target!.part&&a.target.strip===target!.strip&&same(a.target.at,target!.at)):undefined;
  const route=plannedPath?.map((p:Pose)=>p.at)??[];
  const board=renderBoard(b,layerView,camera.cell||16,u?.id,setup,{
    moves:new Set([...reachable.keys()].map(k=>k.split(':')[0]!)),targets:new Set(legal.map(a=>String(a.target.at))),
    route,area:selectedAttack?.plan.area??[],...(selectedAttack?{origin:selectedAttack.plan.origin}:{}),
    ...(u?.order?.kind==='guardPoint'?{guardPoint:u.order.at}:{}),
  },undefined,artworkFacing.forBattle(b),mapOnly&&!mode&&!pickOrder, mapOnly?(planned?.at??target?.at):undefined,mapOnly);
  const allies=b.units.filter(v=>v.side==='player'&&v.hp>0),enemies=b.units.filter(v=>v.side==='enemy'&&v.hp>0);
  const unitMeta=u?'<p class="muted">'+(own?'移動 '+(u.move?'可':'済')+' ／ 主行動 '+(u.main?'可':'済')+' ／ '+('<span class="unit-control-mode '+controlModeClass(u.automatic)+'">'+controlModeLabel(u.automatic)+'</span>'):(u.side==='enemy'?'敵軍':'防衛対象'))+
    (unitStatus(u,b.round)?' ／ '+unitStatus(u,b.round):'')+'</p><p class="unit-values">ATK '+effectiveAttack(b,u)+' ／ DEF '+effectiveDefense(u,b)+
    ' ／ MOV '+(modelFor(u.model).move?movement(u,b.round):0)+'</p>':'';
  const weaponButtons=u?u.weapons.filter(id=>mode!=='watch'||weaponFor(u.model,id).overwatch).map(id=>{
    const w=magazineWeapon(u,id,weaponFor(u.model,id)),ammo=u.ammo[id];
    return btn((mode==='watch'?'迎撃・':'')+w.name+'　'+w.range.join('–')+' '+w.layers.map(layerName).join('/')+'　'+(ammo===undefined?'∞':ammo+'/'+u.capacity[id]),'weapon',id,!u.main||ammo===0,weapon===id?'on':'');
  }).join(''):'';
  const actionPanel=u?'<section class="unit-info"><h2>'+esc(name(u))+'</h2><p>HP '+u.hp+'/'+u.maxHp+' ／ '+unitLayer(u)+' '+(modelFor(u.model).facing?arrows[u.facing]:'')+'</p>'+hpGauge(u)+
    (setup&&own?'<p>移動先を出撃区画から選択</p><div class="actions">'+(modelFor(u.model).facing?dirs.map(d=>btn(arrows[d],'deployface',String(d),false,u.facing===d?'on':'')).join(''):'')+'</div>'+unitMeta:
      ready?'<nav class="tactical-actions">'+btn('移動','move','',!u.move,mode==='move'?'on':'')+btn('防御','guard','',!u.main)+btn('待機','wait','',!u.main&&!u.move)+btn('迎撃','watch','',!u.main,mode==='watch'?'on':'')+'</nav>'+
      unitMeta+'<div class="stack">'+weaponButtons+'</div>':unitMeta+(u.side==='enemy'&&u.weapons.length?'<p class="muted">'+u.weapons.map(id=>esc(weaponFor(u.model,id).name)).join(' ／ ')+'</p>':''))+
      btn(detail?'詳細を閉じる':'詳細を開く','detail')+'</section>':'';
  const validPoses=planned?dirs.filter(d=>reachable.has(poseKey({...planned!,facing:d}))):[];
  // The standard sidebar can select a target in another layer and reveal that layer.
  const listedAim=mapOnly?legal:allAim;
  const targetList=mode==='attack'?(target?listedAim.filter(a=>same(a.target.at,target!.at)):listedAim.slice(0,30)):[];
  function tacticLabel(tactic:NonNullable<ReturnType<typeof legalTargets>[number]['plan']['tactic']>){
    const victim=b.units.find(v=>v.id===tactic.id)!;
    if(tactic.kind==='barrier')return name(victim)+' ／ 防護障壁 '+tactic.bonus+'%';
    const part=modelFor(victim.model).parts?.find(p=>p.id===tactic.part);
    return name(victim)+' ／ '+(part?.label??'本体')+'解析 ＋'+tactic.bonus+'%';
  }
  const choice=mode==='move'?(planned?
    '<p>目的地 '+planned.at.map(n=>n+1).join(',')+'　移動費 '+(plannedPath?.at(-1)?.cost??0)+'</p><div class="actions">'+validPoses.map(d=>btn(arrows[d],'face',String(d),false,planned?.facing===d?'on':'')).join('')+btn('移動を確定','confirmmove','',!plannedPath,'primary')+'</div>'+
    (forecast&&forecast.hp!==u?.hp?'<small>迎撃予測後のHP '+forecast.hp+'</small>':''):'<p>青緑のマスから目的地を選択</p>'):
    mode==='attack'?aimControls+(aimHint?'<p class="muted aim-conditions">'+aimHint+'</p>':'')+
    (selectedAttack?'<p>射撃起点 '+selectedAttack.plan.origin.map(n=>n+1).join(',')+' → '+target!.at.map(n=>n+1).join(',')+' '+layerName(target!.layer)+'</p>'+
    '<p class="muted">'+(selectedAttack.plan.weapon.directed==='cardinal'?'前方直線':selectedAttack.plan.weapon.directed==='front'?'前方・側方':selectedAttack.plan.weapon.shape==='cone'?'扇の方向制約':'全方向')+
    ' ／ '+(selectedAttack.plan.weapon.indirect?'間接':'直接')+' ／ '+(u?.ammo[weapon]===undefined?'消費なし':'消費1')+
    (()=>{
      const id=u&&magazineForWeapon(u,weapon,weaponFor(u.model,weapon));
      return id?' ／ '+esc(magazines[id].name)+'（'+esc(magazines[id].effect)+'）':'';
    })()+
    (selectedAttack.plan.weapon.status?' ／ '+statusNames[selectedAttack.plan.weapon.status]+'（生存時）':'')+'</p>'+
    selectedAttack.plan.hits.map(h=>{
      const victim=b.units.find(v=>v.id===h.id)!;
      return '<p>'+esc(name(victim))+' −'+h.damage+' ／ HP '+victim.hp+' → '+Math.max(0,victim.hp-h.damage)+' ／ 相性 '+h.affinity+'%'+(Object.keys(h.parts).length?'／部位 '+Object.entries(h.parts).map(([id,n])=>esc(modelFor(victim.model).parts!.find(p=>p.id===id)!.label)+' '+victim.parts[id]+' → '+Math.max(0,(victim.parts[id]??0)-n)).join('、'):'')+'</p>';}).join('')+
    (selectedAttack.plan.tactic?'<p>'+esc(tacticLabel(selectedAttack.plan.tactic))+'</p>':'')+
    (selectedAttack.plan.construct?'<p>構築陣地 2×2 ／ HP '+selectedAttack.plan.construct.hp+' ／ 味方地上ユニットの被害を '+selectedAttack.plan.construct.percent+'% 軽減</p>':'')+
    (selectedAttack.plan.flightBlock?'<p>離陸阻害：対象の2ターン</p>':'')+
    (selectedAttack.plan.support?'<p>有効量 '+selectedAttack.plan.support.amount+(selectedAttack.plan.support.ammo?'／'+esc(weaponFor(b.units.find(v=>v.id===selectedAttack.plan.support!.id)!.model,selectedAttack.plan.support.ammo).name):'')+'</p>':'')+btn('実行を確定','confirmattack','',false,'primary'):'<p>'+ (listedAim.length?'オレンジのマスまたは候補を選択':noAim)+'</p>')+
    '<div class="tactical-list">'+targetList.map(a=>btn(layerName(a.target.layer)+' '+a.target.at.map(n=>n+1).join(',')+' '+(a.target.strip==='left'?'左幅 ':a.target.strip==='right'?'右幅 ':'')+(a.plan.tactic?tacticLabel(a.plan.tactic):a.plan.support?.ammo?' 補給 '+weaponFor(b.units.find(v=>v.id===a.plan.support!.id)!.model,a.plan.support.ammo).name:a.plan.hits.map(h=>name(b.units.find(v=>v.id===h.id)!)).join('・')),'target',a.target.layer+','+a.target.at+','+(a.target.ammo??'')+','+(a.target.part??'')+','+(a.target.strip??''))).join('')+'</div>':
    mode==='watch'&&weapon?btn('迎撃を確定','confirmwatch','',false,'primary'):
    mode==='weapons'?'<p>武装を選択してください。Z／Xまたは1〜9でも選択できます。</p>':'';
  const canOrder=!setup&&b.rules!==1&&controllable;
  const automate=canOrder&&!pickOrder&&canAutoAct(b);
  const picked=orderUnits(b,u).map(v=>v.id);
  const automaticCount=playerUnits(b).filter(v=>v.automatic).length;
  const orderText=(v:Unit)=>{
    const order=v.order;
    if(!order||order.kind==='free')return '自由行動';
    if(order.kind==='guardPoint')return '護衛地点：'+order.at.map(n=>n+1).join(',');
    const objective=b.units.find(x=>x.id===order.target);
    return (order.kind==='focus'?'集中攻撃':'護衛')+'：'+(objective?name(objective):'対象消失');
  };
  const optionsForOrder=pickOrder?b.units.filter(v=>orderTargetAvailable(b,v,picked)):[];
  const bulkControls=btn('全員オート','automode','all-on',!canOrder)+btn('全員マニュアル','automode','all-off',!canOrder);
  const controls=canOrder?'<section class="panel">'+
    (mapOnly?'':'<div class="actions">'+bulkControls+btn('作戦指示','orders','',false,orderPanel?'on':'')+'</div>')+(own?'<p>'+esc(orderText(u!))+'</p>'+(mapOnly?'':btn(u!.automatic?'マニュアルへ切替':'オートへ切替','automode',u!.automatic?'unit-off':'unit-on')):'')+
    (orderPanel?'<div class="actions">'+btn('個別指示','order-scope','unit',false,orderScope==='unit'?'on':'')+
    btn('全体指示（オート'+automaticCount+'機）','order-scope','all',!automaticCount,orderScope==='all'?'on':'')+'</div>'+
    (orderScope==='unit'?'<div class="unit-list">'+playerUnits(b).map(v=>btn(v.id+' '+name(v),'order-unit',v.id,false,picked.includes(v.id)?'on':'')).join('')+'</div>':
      '<p class="muted">オートの全機に同じ指示を出します。マニュアル機は変更しません。</p>')+'<div class="actions">'+
    btn('自由行動','set-order','free',!picked.length)+btn('集中攻撃','set-order','focus',!picked.length)+btn('護衛','set-order','guard',!picked.length)+'</div>'+
    (pickOrder?'<p role="status">'+orderHint()+'</p><div class="tactical-list">'+optionsForOrder.map(orderTargetButton).join('')+'</div>'+btn('取り消す','cancel-choice'):''):'')+'</section>':'';
  const announcer=b.warning&&b.units.find(unit=>unit.id===b.warning?.source);
  const warningWeapon=announcer&&b.warning?weaponFor(announcer.model,b.warning.weapon):undefined;
  const m=battleMission(b),facility=b.units.find(v=>!controllableUnit(v));
  const enemyLeft=enemies.length;
  const waiting=m.waves.filter(w=>!b.spawned.includes(w.id)&&(w.required||m.goal==='defend'&&(b.rules??3)>=3)).length;
  const inspect=inspectCell?b.units.filter(v=>v.hp>0).flatMap(v=>cellsOf(v).filter(c=>same(c.at,inspectCell!)).map(c=>
    btn(layerName(c.layer)+' '+name(v),'inspect-unit',v.id+','+c.layer))):[];
  const panelToggle=(side:'left'|'right',label:string)=>'<button type="button" data-a="panel" data-value="'+side+
    '" aria-expanded="'+!collapsed[side]+'" aria-label="'+label+(collapsed[side]?'を開く':'を折りたたむ')+'">'+label+'</button>';
  const layerButtons=(['both','ground','air'] as const).map(l=>
    btn(l==='both'?'両層':l==='ground'?'地上表示':'空中表示','view-layer',l,false,l===layerView?'on':'')).join('');
  const damageOption='<label class="damage-option"><input type="checkbox" data-damage-display'+(showDamage?' checked':'')+'> ダメージ表記</label>';
  const saveOptions=informationButton()+btn('キーボード設定','keyboard-settings')+effectSetting()+damageOption+(saved?btn('書き出す','export'):'')+
    (setup?btn('編成に戻る','abortsetup'):(direct?btn('試遊を中断','direct-suspend'):'')+btn('撤退','retreat','',busy||blocked||!!b.automation))+btn('戻る','go-home');
  const escortNext=facility&&m.escort?.route[(facility.escortIndex??0)+1];
  const terms=esc(m.briefing)+(escortNext?' ｜ 次の経由点 '+escortNext.at.join(','):'')+(m.goal==='escort'?' ｜ 輸送車撃破・自軍全滅・時間切れで敗北':m.goal==='defend'?' ｜ 施設破壊または自軍全滅で敗北':' ｜ 自軍全滅で敗北');
  const log=b.log.length?'<ol>'+b.log.map(line=>'<li>'+esc(line)+'</li>').join('')+'</ol>':'<p class="muted">出撃後に行動を記録します</p>';
  const notice=message||blocked?'<div class="battle-notice" role="status">'+esc(message)+(blocked?btn('保存を再試行','retry')+btn('再読み込み','reload'):'')+'</div>':'';
  if(mapOnly){
    const autoRoundControl=b.rules!==1&&!b.result&&playerUnits(b).some(v=>v.automatic)?
      btn(b.automation?'オート行動中':'オート行動実行','auto-round','',!automate,'primary map-auto-round'):'';
    const availableCount=controllable?playerUnits(b).filter(v=>v.move||v.main).length:0;
    const categories=[['ally','自軍情報'],['enemy','敵軍情報'],['log','行動ログ'],['auto','オート/マニュアル切替'],['orders','作戦指示'],['mission','勝敗条件']];
    const info=mapInfo==='ally'?roster('自軍情報',allies,selected,b.round,availableCount):
      mapInfo==='enemy'?roster('敵軍情報',enemies,selected,b.round):
      mapInfo==='log'?'<section class="battle-log"><h2>行動ログ</h2><div class="log-scroll" data-scroll="log">'+log+'</div></section>':
      mapInfo==='auto'?'<div class="actions">'+bulkControls+'</div>':
      mapInfo==='orders'?controls||'<p>自軍の操作可能な手番に指示できます。</p>':
      mapInfo==='mission'?'<p>'+esc(m.name)+'　R'+b.round+' / '+m.limit+' ｜ 残敵 '+enemyLeft+' ｜ 予定増援 '+waiting+'</p><p>'+terms+'</p>'+
        (b.warning&&warningWeapon?'<p class="error">敵軍R'+b.warning.due+'に'+esc(warningWeapon.name)+'発動予定'+
          (warningWeapon.parts?.length?'。対応部位の破壊で中断':'')+'</p>':''):'';

    const menu='<details class="map-options" data-menu="options"'+(optionsOpen?' open':'')+'><summary>オプション</summary>'+
      '<div class="map-options-panel" data-scroll="map-options"><div class="actions">'+categories.map(([id,label])=>btn(label!,'map-info',id,false,id===mapInfo?'on':'')).join('')+'</div>'+
      (info?'<div class="map-options-info">'+info+'</div>':'')+
      (u?'<div class="actions">'+btn('ユニット詳細','unit-popup')+(ready?btn('迎撃','watch','',!u.main||u.automatic):'')+'</div>':'')+
      '<div class="actions">'+layerButtons+btn('俯瞰','overview')+btn('−','zoom','-1')+btn('＋','zoom','1')+'</div>'+
      '<div class="actions">'+btn(b.automation?'オート行動中':b.side==='enemy'?'敵軍行動中':'ターン終了','end','',!controllable,'primary')+'</div>'+
      '<div class="actions">'+saveOptions+'</div></div></details>';
    const orderBox=pickOrder?'<section class="map-unit-menu" aria-label="作戦指示の対象選択"><div class="map-command-scroll">'+
      '<strong>'+(orderScope==='all'?'全体指示':'個別指示')+'</strong>'+
      (pickOrder==='guard'?optionsForOrder.filter(v=>!controllableUnit(v)).map(orderTargetButton).join(''):'')+
      '<span role="status">'+orderHint()+'</span></div>'+
      btn('対象一覧','order-list')+btn('取り消す','cancel-choice')+'</section>':'';
    const commandBox=ready&&u&&mapCommands&&!u.automatic&&!pickOrder?
      '<section class="map-unit-menu" aria-label="'+esc(name(u))+'の行動" data-unit="'+esc(u.id)+'">'+
      '<strong class="map-model-name" title="'+esc(name(u))+'">'+esc(name(u))+'</strong>'+
      '<div class="map-command-scroll" data-scroll="map-actions:'+mode+'">'+
      (!mode?'<nav class="map-action-grid" aria-label="行動">'+btn('移動','move','',!u.move)+btn('攻撃','map-weapons','',!u.main||!u.weapons.some(id=>u.ammo[id]!==0))+
        btn('防御','guard','',!u.main)+btn('待機','wait','',!u.move&&!u.main)+'</nav>'+ (inspect.length?'<div class="actions">'+inspect.join('')+'</div>':''):
      mode==='weapons'||mode==='watch'&&!weapon?'<div class="map-weapon-list" aria-label="武装">'+weaponButtons+'</div>':
      (mode==='attack'&&aimHint?'<div class="map-aim-preview aim-conditions">'+aimHint+'</div>'+(aimWeapon!.layers.length>1?aimControls:''):'')+
      '<div class="map-aim" role="status">'+(mode==='move'?(planned?'同じマスをもう一度タップで移動':'移動できるマスをタップ'):(mode==='attack'?(target?'同じマスをもう一度タップで実行':legal.length?'オレンジの対象マスをタップ':noAim):'迎撃を設定'))+'</div>'+
        (mode==='move'&&planned?'<div class="actions">'+validPoses.map(d=>btn(arrows[d],'face',String(d),false,planned?.facing===d?'on':'')).join('')+'</div>':'')+
        (mode==='attack'&&selectedAttack?'<div class="map-aim-preview">'+layerName(selectedAttack.target.layer)+' '+(selectedAttack.target.strip==='left'?'左幅 ':selectedAttack.target.strip==='right'?'右幅 ':'')+
          (selectedAttack.plan.construct?'陣地2×2 ／ HP '+selectedAttack.plan.construct.hp+' ／ 軽減'+selectedAttack.plan.construct.percent+'%':selectedAttack.plan.hits.map(h=>esc(name(b.units.find(v=>v.id===h.id)!))+' −'+h.damage).join('、'))+'</div>':'')+
        (mode==='attack'&&target&&targetList.length>1?'<div class="map-aim-choices">'+targetList.map(a=>{
           const l=a.target;
           const label=(l.strip==='left'?'左幅 ':l.strip==='right'?'右幅 ':'')+layerName(l.layer)+' '+(a.plan.tactic?tacticLabel(a.plan.tactic):a.plan.support?.ammo?weaponFor(b.units.find(v=>v.id===a.plan.support!.id)!.model,a.plan.support.ammo).name:a.plan.hits.map(h=>name(b.units.find(v=>v.id===h.id)!)).join('・'));
           return btn(label,'target',l.layer+','+l.at+','+(l.ammo??'')+','+(l.part??'')+','+(l.strip??''),false,a===selectedAttack?'on':'');
        }).join('')+'</div>':'')+
        (mode==='watch'?choice:''))+'</div>'+(mode?btn('取り消す','cancel-choice'):'')+'</section>':'';
    return '<main class="battle-shell battle-workspace map-full'+(!mode&&!pickOrder?' map-idle':'')+'"><section class="board-panel battle-field" tabindex="0" aria-label="戦闘マップ。Pキーでオプションへ">'+
      board+notice+'<div class="map-round" aria-label="ラウンド数 / 最大ラウンド">'+b.round+' / '+m.limit+'</div>'+menu+'<div class="map-command-dock">'+orderBox+commandBox+autoRoundControl+'</div></section></main>';
  }
  return '<main class="battle-shell battle-workspace'+(collapsed.left?' fold-left':'')+(collapsed.right?' fold-right':'')+
    '"><section class="battle-status" aria-label="ミッション情報"><div class="mission-strip"><strong>'+(direct?'内部試遊 ／ ':'')+esc(m.name)+'　'+
    (setup?'出撃配置':'R'+b.round+' / '+m.limit)+'</strong><span>'+(b.side==='player'?'自軍':'敵軍')+'ターン'+
    (facility?' ／ '+(facility.model==='transport'?'輸送車':'施設')+'HP '+facility.hp+'/'+facility.maxHp:'')+' ／ 残敵 '+enemyLeft+' ／ 予定増援 '+waiting+'</span></div>'+
    '<div class="mission-tools">'+panelToggle('left','自軍')+panelToggle('right','敵軍')+
    '<details name="battle-menu" data-menu="conditions"'+(conditionsOpen?' open':'')+'><summary>勝敗条件</summary><div class="battle-popover">'+terms+'</div></details>'+
    btn('俯瞰','overview')+btn('−','zoom','-1')+btn('＋','zoom','1')+
    '<details name="battle-menu" data-menu="options"'+(optionsOpen?' open':'')+'><summary>オプション</summary><div class="battle-popover">'+saveOptions+'</div></details></div></section>'+
    (collapsed.left?'':'<aside class="battle-sidebar allied-sidebar">'+roster('自軍',allies,selected,b.round,controllable?playerUnits(b).filter(v=>v.move||v.main).length:0)+
      '<section class="battle-log"><h2>行動ログ</h2><div class="log-scroll" data-scroll="log">'+log+'</div></section></aside>')+
    '<section class="board-panel battle-field" tabindex="0" aria-label="戦闘マップ。Pキーで操作パネルへ">'+board+
      (message||blocked?'<div class="battle-notice" role="status">'+esc(message)+(blocked?btn('保存を再試行','retry')+btn('再読み込み','reload'):'')+'</div>':'')+
    '</section>'+
    (collapsed.right?'':'<aside class="battle-sidebar opposing-sidebar">'+roster('敵軍',enemies,selected,b.round)+
      '<div class="intel battle-intel" data-scroll="intel">'+
      (b.warning&&warningWeapon?'<p class="error">敵軍R'+b.warning.due+'に'+esc(warningWeapon.name)+'発動予定'+
        (warningWeapon.parts?.length?'。対応部位の破壊で中断':'')+'</p>':'')+
      (inspect.length?'<div class="actions" aria-label="同座標の部隊">'+inspect.join('')+'</div>':'')+
      (u?btn('ユニット詳細','unit-popup'):'')+actionPanel+(choice?'<section class="battle-choice">'+choice+btn('選択を取り消す','cancel-choice')+'</section>':'')+
      (detail&&u?unitDetails(b,u):'')+controls+
      (b.rules===1?'<p class="muted">初回試遊版の戦闘を再開しています</p>':b.rules===2?'<p class="muted">第1回調整版の戦闘を再開しています</p>':'')+
      '</div>'+
      '<div class="battle-commands"><div class="layer-commands">'+layerButtons+'</div><div class="primary-commands">'+
      (setup?btn('出撃','launch','',false,'primary'):
        btn('オート行動実行','auto-run','',!automate)+btn(b.automation?'オート行動中':b.side==='enemy'?'敵軍行動中':'ターン終了','end','',!controllable,'primary'))+
      '</div></div></aside>')+'</main>';

}
function render(){
  const previous=document.activeElement;
  const oldField=previous instanceof HTMLElement&&!!previous.closest('.battle-field');
  const preserve=previous instanceof HTMLElement&&root.contains(previous)&&!oldField;
  const previousControls=preserve?availableFocus(root):[];
  const b=screen==='setup'?draft:active();
  const field=!!b&&!artPreview&&!vfxTrial&&(screen==='setup'||screen==='battle');
  const popup=document.querySelector<HTMLDialogElement>('dialog.unit-popup[open]');
  if(popup&&(!field||popup.dataset.battleState!==b.id+':'+b.revision))popup.close();
  const oldPoint=camera.read(root);
  const previewScroll=artPreview||vfxTrial?root.querySelector('.board-scroller'):null;
  const previewPosition=previewScroll?[previewScroll.scrollLeft,previewScroll.scrollTop] as const:undefined;
  if(field){
    for(const element of root.querySelectorAll<HTMLElement>('.battle-workspace [data-scroll]')){
      const key=element.dataset.scroll!;
      listScroll.set(key,key.startsWith('map-actions:')?element.scrollLeft:element.scrollTop);
      if(key==='log')logFollow=element.scrollHeight-element.clientHeight-element.scrollTop<8;
    }
    if(root.querySelector('.battle-workspace')){
      optionsOpen=!!root.querySelector('[data-menu="options"][open]');
      conditionsOpen=!!root.querySelector('[data-menu="conditions"][open]');
    }
  }
  for(const [i,element] of [...root.querySelectorAll<HTMLElement>('.command-scroll')].entries()){
    commandScroll.set(element.closest('main')!.dataset.screen+'-'+i,element.scrollTop);
  }
  const compactCommand=!!saved&&!artPreview&&!vfxTrial&&(screen==='base'||screen==='formation'||screen==='result');
  root.classList.toggle('compact-command-layout',compactCommand);
  root.innerHTML=(field||compactCommand?'':'<header><strong>モンスターウォーズ</strong><nav class="top-actions">'+
    (saved?btn('書き出す','export'):'')+btn('キーボード設定','keyboard-settings')+
    '<details class="command-options info-top-options"><summary>オプション</summary><div class="command-menu">'+informationButton()+'</div></details>'+
    (!artPreview&&!vfxTrial&&screen!=='title'?btn('戻る','go-home'):'')+'</nav></header>')+
    '<div class="rotate-message">横画面でのプレイに対応しています</div>'+
    (!field&&message?status(message):'')+(!field&&blocked?'<div class="actions">'+btn('保存を再試行','retry')+btn('再読み込み','reload')+'</div>':'')+
    (vfxTrial?vfxTrial.render(effectSetting()):artPreview?artPreview.render():field?renderBattle(b,screen==='setup'):screen==='direct-picker'?directPickerView():screen==='title'||!saved?titlePage():screen==='result'&&b?resultView(b,campaign(),!!direct):screen==='book'?encyclopediaPage(campaign(),bookTab,bookModel):screen==='formation'?formationView(campaign(),mission,difficulty,gear,draftGear,!!direct,direct?.stage):
      screen==='training'?trainingView(campaign(),trainingGroup):screen==='favorites'?favoritesView(campaign(),mission,difficulty,!!direct,direct?.stage):missionsView(campaign(),mission,difficulty,internal));
  const command=root.querySelector<HTMLElement>('.command-screen');
  if(command){
    command.dataset.screen=screen;
    for(const [i,element] of [...command.querySelectorAll<HTMLElement>('.command-scroll')].entries()){
      element.scrollTop=commandScroll.get(screen+'-'+i)??0;
    }
    if(screen==='training'&&trainingGroup)command.querySelector('.training-unit.chosen')?.scrollIntoView({block:'nearest'});
  }
  if(field){
    camera.restore(root,b.size,oldPoint);
    if(showDamage)damageNumbers.paint(root,b,layerView);
    for(const tile of root.querySelectorAll<HTMLButtonElement>('.battle-field [data-a="map"]'))tile.tabIndex=-1;
    drawCursor(false);
    for(const element of root.querySelectorAll<HTMLElement>('.battle-workspace [data-scroll]')){
      const key=element.dataset.scroll!;
      if(key.startsWith('map-actions:'))element.scrollLeft=listScroll.get(key)??0;
      else element.scrollTop=key==='log'&&logFollow?element.scrollHeight:listScroll.get(key)??0;
    }
    const intel=root.querySelector<HTMLElement>('.battle-intel');
    if(intel&&intelJump==='top')intel.scrollTop=0;
    if(intel&&intelJump==='choice'){
      const choice=intel.querySelector('.battle-choice');
      if(choice)intel.scrollTop+=choice.getBoundingClientRect().top-intel.getBoundingClientRect().top;
    }
    if(intel)intelJump=undefined;
  }else if((artPreview||vfxTrial)&&previewPosition){
    root.querySelector('.board-scroller')?.scrollTo(...previewPosition);
  }
  if(field&&(oldField||renderedScreen!==screen)){
    fieldElement()?.focus({preventScroll:true});
    drawCursor(renderedScreen!==screen&&!mapMode());
  }else if(preserve){
    const controls=availableFocus(root);
    const action=previous.dataset.a, value=previous.dataset.value;
    const match=action&&renderedScreen===screen?controls.find(el=>el.dataset.a===action&&el.dataset.value===value):undefined;
    const next=match??controls[renderedScreen===screen?Math.max(0,previousControls.indexOf(previous)):0]??controls[0];
    next?.focus({preventScroll:true});
  }
  renderedScreen=screen;
  if(screen==='battle'&&b)schedule(b);
}
const fieldElement=()=>root.querySelector<HTMLElement>('.battle-field');
const actionButton=(a:string,value?:string)=>[...root.querySelectorAll<HTMLButtonElement>('button[data-a="'+a+'"]')]
  .find(el=>!el.disabled&&(value===undefined||el.dataset.value===value));
function drawCursor(follow:boolean){
  const board=fieldElement();
  if(!board)return;
  board.querySelector('.keyboard-cell')?.classList.remove('keyboard-cell');
  const tile=actionButton('map',String(cursor));
  if(!tile)return;
  tile.classList.add('keyboard-cell');
  if(follow){
    const pane=tile.closest<HTMLElement>('.board-scroller')!;
    const cell=tile.getBoundingClientRect(),view=pane.getBoundingClientRect();
    if(cell.left<view.left||cell.right>view.right)pane.scrollLeft+=(cell.left+cell.right-view.left-view.right)/2;
    if(cell.top<view.top||cell.bottom>view.bottom)pane.scrollTop+=(cell.top+cell.bottom-view.top-view.bottom)/2;
  }
}
function closeChoice(){
  const menu=root.querySelector<HTMLDetailsElement>('[data-menu][open]');
  if(menu){menu.open=false;return;}
  if(target)target=undefined;
  else if(planned)planned=undefined;
  else if(inspectCell)inspectCell=undefined;
  else if(detail)detail=false;
  else if(mode==='attack'){mode='weapons';weapon='';}
  else if(mode==='watch'&&weapon)weapon='';
  else if(mode||pickOrder)clearChoice();
  else if(orderPanel)orderPanel=false;
  else {selected='';mapCommands=false;}
  render();
}

document.addEventListener('pointerdown',()=>{keyboardInput=false;});
document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.keyCode===229||event.ctrlKey||event.metaKey||event.altKey)return;
  keyboardInput=true;
  const focused=event.target instanceof HTMLElement?event.target:undefined;
  if(focused?.closest('textarea,input:not([type="checkbox"]):not([type="radio"]),[contenteditable]:not([contenteditable="false"])'))return;
  const stroke=keyStroke(event),key=actionForKey(stroke,keyboard.bindings);
  const modal=document.querySelector<HTMLDialogElement>('dialog[open]');
  const cancel=key==='cancel';
  if(modal){
    if(modal.matches('.keyboard-settings'))return;
    if(cancel||key==='detail'&&modal.matches('.unit-popup')){
      event.preventDefault();
      if(!event.repeat)modal.close();
    }else if(event.repeat&&['Enter',' ','Backspace'].includes(event.key))event.preventDefault();
    return;
  }
  const board=fieldElement();
  if(board&&key==='focus'&&keyboard.enabled){
    event.preventDefault();
    if(event.repeat)return;
    if(board.contains(focused??null)&&!focused?.closest('.map-options')){
      (board.querySelector<HTMLElement>('.map-options summary')??actionButton('unit-popup')??actionButton('panel','right'))?.focus();
    }else{board.focus({preventScroll:true});drawCursor(true);}
    return;
  }
  if(!board||!board.contains(focused??null)||focused?.closest('.map-options, .map-unit-menu')||!keyboard.enabled){
    if(event.repeat&&(event.key==='Enter'||event.key===' ')){event.preventDefault();return;}
    if(!focused?.matches('select')&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(event.key)&&!event.shiftKey){
      const controls=availableFocus(root);
      if(!controls.length)return;
      event.preventDefault();
      const index=focused?controls.indexOf(focused):-1;
      const step=event.key==='ArrowUp'||event.key==='ArrowLeft'?-1:1;
      controls[index<0?0:(index+step+controls.length)%controls.length]?.focus();
    }
    if(board&&keyboard.enabled&&cancel&&!focused?.matches('select')){
      event.preventDefault();
      if(!event.repeat)closeChoice();
    }else if(event.key==='Backspace')event.preventDefault();
    return;
  }
  if(!key)return;
  event.preventDefault();
  const movementKeys={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]} as const;
  const cameraKeys={cameraUp:[0,-1],cameraDown:[0,1],cameraLeft:[-1,0],cameraRight:[1,0]} as const;
  const b=screen==='setup'?draft:active();
  if(!b)return;
  if(key in movementKeys){
    const [dx,dy]=movementKeys[key as keyof typeof movementKeys];
    cursor=[Math.max(0,Math.min(b.size-1,cursor[0]+dx)),Math.max(0,Math.min(b.size-1,cursor[1]+dy))];
    drawCursor(true);return;
  }
  if(key in cameraKeys){
    const [dx,dy]=cameraKeys[key as keyof typeof cameraKeys];
    board.querySelector('.board-scroller')?.scrollBy(dx*64,dy*64);return;
  }
  if(event.repeat)return;
  if(cancel){closeChoice();return;}
  const u=activeUnit(b);
  if(key==='detail'){if(u)showUnitPopup(b,u,campaign(),board);else error('部隊を選択してください');return;}
  if(key==='center'){if(u?.side==='player'){camera.focus(u,b.size);render();}return;}
  if(key==='zoomReset'){camera.start();if(u)camera.focus(u,b.size);render();return;}
  if(key==='zoomIn'||key==='zoomOut'){actionButton('zoom',key==='zoomIn'?'1':'-1')?.click();return;}
  if(key==='previousUnit'||key==='nextUnit'||key==='previousReady'||key==='nextReady'){
    const ready=key==='previousReady'||key==='nextReady';
    const units=playerUnits(b).filter(v=>!ready||b.side==='player'&&!v.automatic&&(v.move||v.main));
    if(!units.length){error(ready?'未行動の手動部隊がありません':'自軍部隊がありません');return;}
    const index=units.findIndex(v=>v.id===selected),step=key==='previousUnit'||key==='previousReady'?-1:1;
    const next=units[index<0?(step===1?0:units.length-1):(index+step+units.length)%units.length]!;
    selectUnit(next);camera.focus(next,b.size);render();return;
  }
  if(b.side!=='player'||busy||blocked||effects.playing||b.automation){
    if(key==='decide'&&!mode&&!pickOrder&&!busy&&!effects.playing)actionButton('map',String(cursor))?.click();
    else error('現在は戦闘操作を実行できません');
    return;
  }
  if(collapsed.right){collapsed.right=false;render();}
  if(key==='decide'){
    if(mode==='weapons'){
      const item=actionButton('weapon');if(item)item.focus();else error('使用可能な武装がありません');
      return;
    }
    const action=planned&&mode==='move'&&same(cursor,planned.at)?'confirmmove':target&&mode==='attack'&&same(cursor,target.at)?'confirmattack':weapon&&mode==='watch'?'confirmwatch':'map';
    if(mapMode()&&(action==='confirmmove'||action==='confirmattack')){
      actionButton('map',String(cursor))?.click();return;
    }
    const button=actionButton(action,action==='map'?String(cursor):undefined);
    if(button)button.click();else error('現在の選択では実行できません');
    return;
  }
  if(key==='end'){actionButton('end')?.click();return;}
  if(!u||u.side!=='player'||!controllableUnit(u)||u.automatic&&screen!=='setup'){
    error('手動で操作できる自軍部隊を選択してください');return;
  }
  if(key==='face'){
    const pose=screen==='setup'?u:planned;
    if(!pose){error('先に移動先を選択してください');return;}
    const legal=screen==='setup'?dirs.filter(facing=>!!deploy(b,u.id,{at:u.at,facing})):
      dirs.filter(facing=>paths(b,u).has(poseKey({...pose,facing})));
    const next=legal[(legal.indexOf(pose.facing)+1)%legal.length];
    if(next!==undefined)actionButton(screen==='setup'?'deployface':'face',String(next))?.click();
    return;
  }
  if(key==='attack'){
    if(!u.main||screen==='setup'){error('現在は武装を使用できません');return;}
    clearChoice();mode='weapons';mapCommands=true;render();return;
  }
  if(key==='move'||key==='guard'||key==='wait'){
    if(mapMode()&&!mapCommands){mapCommands=true;render();}
    const button=actionButton(key);
    if(button)button.click();else error('現在の行動権では実行できません');
    return;
  }
  if(key==='previousWeapon'||key==='nextWeapon'||key.startsWith('weapon')){
    const buttons=[...root.querySelectorAll<HTMLButtonElement>('button[data-a="weapon"]')];
    const enabled=buttons.filter(button=>!button.disabled);
    const index=enabled.findIndex(el=>el.dataset.value===weapon),step=key==='previousWeapon'?-1:1;
    const next=index<0?(step===1?0:enabled.length-1):(index+step+enabled.length)%enabled.length;
    const button=key.startsWith('weapon')?buttons[Number(key.slice(6))-1]:enabled[next];
    if(button&&!button.disabled)button.click();else error('使用可能な武装を選択してください');
  }
});
root.addEventListener('toggle',ev=>{
  if(!(ev.target instanceof HTMLDetailsElement)||!root.contains(ev.target))return;
  if(ev.target.matches('[data-model-label]'))rememberModelGroups(root);
  if(ev.target.matches('.map-options'))lastMapTap=undefined;
},true);
root.addEventListener('click',ev=>{
  const button=(ev.target as HTMLElement).closest<HTMLElement>('[data-model-expand]');
  if(!button)return;
  for(const group of root.querySelectorAll<HTMLDetailsElement>('details[data-model-label]'))group.open=button.dataset.modelExpand==='all';
  rememberModelGroups(root);
});
root.addEventListener('click',async ev=>{
  const el=(ev.target as HTMLElement).closest<HTMLElement>('button[data-a], [data-a="map-actor"]');
  if(!el||busy){lastMapTap=undefined;return;}
  const {a,value=''}=el.dataset;
  const byKey=ev.detail===0;
  if(byKey||!['map','map-actor'].includes(a??''))lastMapTap=undefined;
  const ask=(text:string)=>byKey?
    confirmKeyboard(text,document.activeElement instanceof HTMLElement?document.activeElement:el):Promise.resolve(confirm(text));
  if(a==='information-record'){openInformationRecord(el);return;}
  if(a==='keyboard-settings'){keyboardDialog(keyboard,el);return;}
  if(effects.playing){
    if(a==='vfx-skip'){effects.skip();return;}
    if(!['overview','zoom','panel','view-layer','export','vfx-close','map-info'].includes(a??''))return;
    effects.skip();
  }
  const b=screen==='setup'?draft:active(),u=b&&activeUnit(b);
  if((byKey||mapMode())&&screen==='battle'&&u?.automatic&&['move','weapon','watch','guard','wait','confirmmove','confirmattack','confirmwatch'].includes(a??'')){
    error('手動で操作できる自軍部隊を選択してください');return;
  }
  if(a==='unit-popup'&&b&&u){showUnitPopup(b,u,campaign(),el);return;}
  if(a==='vfx-open'){vfxTrial=new VfxTrial();render();return;}
  if(vfxTrial){
    if(a==='vfx-close')vfxTrial=undefined;
    else if(a==='view-layer')vfxTrial.changeView(value);
    else if(a==='zoom')vfxTrial.changeZoom(value);
    else if(a==='vfx-play'||a==='vfx-warning'){
      const player=vfxTrial,scene=player.scene;
      const demo=a==='vfx-warning'?scene.warning:scene;
      if(!demo)return;
      const {before,after}=demo;
      player.shown=undefined;render();
      if(after){
        const selection=root.querySelector<HTMLSelectElement>('[data-vfx-trial]');
        if(selection)selection.disabled=true;
        const playback=effects.play(root,before,after,effectMode,player.view);
        if(playback)await playback;
        if(vfxTrial===player){
          player.shown=after;render();
        }
      }
      return;
    }
    render();return;
  }
  if(a==='preview-open'){artPreview=new ArtPreview();render();return;}
  if(artPreview){
    if(a==='preview-close')artPreview=undefined;
    else artPreview.handle(a,value);
    render();
    return;
  }
  if(a==='overview'||a==='zoom'||a==='panel'){
    if(a==='overview')camera.overview();
    if(a==='zoom')camera.zoom(Number(value));
    if(a==='panel'&&(value==='left'||value==='right'))collapsed[value]=!collapsed[value];
    render();return;
  }
  if(blocked&&!['retry','reload','export','restore','import'].includes(a??''))return;
  if(screen==='battle'&&b?.automation&&!['retry','reload','export','view-layer','unit','inspect-unit','detail','map-info','go-home'].includes(a??''))return;
  const orderRecipients=()=>b?orderUnits(b,u).map(v=>v.id):[];
  const setOrder=(order:Order)=>void battleAction(orderScope==='all'?{type:'orderAuto',order}:{type:'configure',ids:orderRecipients(),order});
  const isOrderTarget=(v:Unit)=>!!b&&orderTargetAvailable(b,v,orderRecipients());
  switch(a){
    case 'battle-layout':
      fullMap=value==='map';try{localStorage.setItem(mapPreference,fullMap?'map':'standard');}catch{/* Session-only preference. */}
      break;
    case 'map-info':clearChoice();mapInfo=mapInfo===value?'':value;if(mapInfo==='orders')orderPanel=true;break;
    case 'go-home':
      if(direct)leaveDirect();
      clearChoice();resetBattleView();draft=undefined;draftGear=undefined;screen='title';
      break;
    case 'map-weapons':clearChoice();mode='weapons';mapCommands=true;break;
    case 'map-actor':{
      const v=b?.units.find(v=>v.id===value&&v.hp>0);
      if(v&&b&&mapMode()&&!mode&&!pickOrder){
        if(!byKey&&tapMapUnit(b,v))return;
        if(byKey)selectUnit(v);
        if(b.units.some(other=>other.id!==v.id&&other.hp>0&&cellsOf(other).some(c=>same(c.at,v.at))))inspectCell=v.at;
      }
      break;
    }
    case 'direct-picker':
      if(internal&&!direct&&(screen==='title'||screen==='base')){pickerFrom=screen;screen='direct-picker';}
      break;
    case 'direct-suspend':if(direct&&screen==='battle')leaveDirect();break;
    case 'direct-back':if(screen==='direct-picker')screen=pickerFrom;break;
    case 'direct-select':{
      const [id,d,stage]=value.split(':');
      if(id&&d&&isThreeDifficulty(d))await enterDirect(id,d,stage==='1'?1:stage==='2'?2:undefined);
      render();return;
    }
    case 'retry':retrySave?.();return;
    case 'reload':location.reload();return;
    case 'new':
      if(!store&&!await ask('端末に自動保存できません。一時プレイを開始しますか？'))return;
      temporary=!store;
      if(await save({campaign:newCampaign()}))screen='base';
      break;
    case 'continue-result':if(active()?.result)screen='result';break;
    case 'continue':
      screen=active()&&!active()?.result?'battle':'base';
      if(b){mission=b.mission;difficulty=b.difficulty;resetBattleView();const v=playerUnits(b)[0];if(v)selectUnit(v);if(mapMode()){camera.overview();mapCommands=false;}}
      break;
    case 'export':exportSave();el.closest('.command-options')?.removeAttribute('open');return;
    case 'import':importTrigger=byKey?el:undefined;file.click();return;
    case 'restore':
      try{if(backup&&await ask('直前の保存時点へ戻しますか？')&&await save(upgradeSave(backup),corrupt))screen='title';}
      catch(e){return error((e as Error).message);}
      break;
    case 'mission':if(available(campaign(),value,difficulty))mission=value;break;
    case 'difficulty':
      if(official?isThreeDifficulty(value):value==='easy'||value==='normal'){difficulty=value as Difficulty;if(!available(campaign(),mission,difficulty))mission=campaignMissionIds(newCampaign()).find(id=>available(campaign(),id,difficulty))??'M01';}
      break;
    case 'formation':
      if(direct||available(campaign(),mission,difficulty)){screen='formation';if(gear<0&&campaign().roster.length)gear=0;}
      break;
    case 'missions':if(direct)leaveDirect();else screen='base';break;
    case 'favorites':if(screen==='formation')screen='favorites';break;
    case 'training':
      if(['base','formation','result'].includes(screen)){trainingFrom=screen;trainingGroup=value;screen='training';}
      break;
    case 'close-training':if(screen==='training')screen=trainingFrom;break;
    case 'level-up':{
      if(screen!=='training')return;
      const current=campaign(),next=levelUp(current,value);
      if(next===current)return;
      trainingGroup=value;
      await save({campaign:next,battle:active()});
      break;
    }
    case 'favorite-save':case 'favorite-rename':case 'favorite-delete':case 'favorite-load':{
      if(screen!=='favorites')return;
      const c=campaign(),slot=Number(value);
      const previous=c.favorites?.find(f=>f.slot===slot);
      const name=el.closest('[data-slot]')?.querySelector('input')?.value??'';
      if(a==='favorite-save'&&previous&&!await ask('「'+previous.name+'」を現在の編成で上書きしますか？'))return;
      if(a==='favorite-delete'&&previous&&!await ask('「'+previous.name+'」を削除しますか？'))return;
      if(a==='favorite-load'&&previous&&(draftGear||JSON.stringify(c.roster)!==JSON.stringify(previous.roster))&&
         !await ask('現在の編成を「'+previous.name+'」で置き換えますか？'))return;
      const action=a==='favorite-save'?{kind:'save',slot,name} as const:a==='favorite-rename'?{kind:'rename',slot,name} as const:
        {kind:a==='favorite-load'?'load':'delete',slot} as const;
      const result=changeFavorite(c,action);
      if(result.error)return error(result.error);
      if(await save({campaign:result.campaign,battle:active()})&&action.kind==='load'){
        gear=result.campaign.roster.length?0:-1;draftGear=undefined;screen='formation';
      }
      break;
    }
    case 'edit':gear=Number(value);draftGear=undefined;commandScroll.set('formation-2',0);
      root.querySelectorAll('.command-scroll')[2]?.scrollTo(0,0);break;
    case 'formation-mode': {
      if(screen!=='formation'||!campaign().roster[gear])return;
      const automatic=value==='true';
      if(draftGear){
        draftGear={...draftGear,automatic};
        break;
      }
      changeRoster(roster=>{roster[gear]!.automatic=automatic;});
      return;
    }
    case 'cancel-gear':draftGear=undefined;break;
    case 'apply-gear':
      if(draftGear){const chosen=draftGear;draftGear=undefined;changeRoster(r=>{r[gear]=chosen;});}
      return;
    case 'result-model':{
      if(screen!=='result')return;
      const [tab,id='']=value.split(',');
      bookFrom=screen;screen='book';bookTab=tab==='enemy'?'enemy':'ally';bookModel=id;
      break;
    }
    case 'open-book':bookFrom=screen;screen='book';bookModel='';break;
    case 'close-book':screen=bookFrom;break;
    case 'book-tab':bookTab=value==='enemy'||value==='magazine'?value:'ally';bookModel='';break;
    case 'book-model':bookModel=value;break;
    case 'remove':{
      const current=campaign(),index=Number(value),next=removeRosterEntry(current,index);
      if(next===current)return;
      await save({campaign:next,battle:active()},false,()=>{
        if(index===gear){gear=-1;draftGear=undefined;}
        else if(index<gear)gear--;
      });
      break;
    }
    case 'add':{
      const current=campaign(),entry=entryToAdd(current,value);
      if(validEntry(current,entry)){
        await save({campaign:{...current,roster:[...current.roster,entry]},battle:active()},false,()=>{
          if(gear<0)gear=current.roster.length;
        });
      }
      break;
    }
    case 'prepare':resetBattleView();
      {
        const gate=sortieError(campaign(),mission,difficulty,!!direct,direct?.stage);
        if(gate)return error(gate);
        try{draft=createBattle(campaign(),mission,difficulty,!!direct,direct?.stage);}catch(e){return error((e as Error).message);}
        screen='setup';layerView='both';const v=playerUnits(draft)[0];if(v)selectUnit(v);
      }
      break;
    case 'abortsetup':screen='formation';draft=undefined;break;
    case 'deployface':
      if(b&&u){const next=deploy(b,u.id,{at:u.at,facing:Number(value) as Direction});if(next)draft=next;else return error('この向きでは出撃区画や他部隊と重なります');}
      break;
    case 'launch':
      if(draft&&await save({campaign:{...campaign(),nextBattle:campaign().nextBattle+1},battle:draft})){draft=undefined;orderIds.clear();if(fullMap)camera.overview();else camera.start();mapCommands=false;screen='battle';}
      break;
    case 'view-layer':
      layerView=value as LayerView;
      if(layerView!=='both'){
        if(b&&u&&mode==='attack')selectAimLayer(b,u,layerView);
        else layer=layerView;
      }
      break;
    case 'detail':detail=!detail;break;
    case 'inspect-unit':{
      const [id,level]=value.split(',');const v=b?.units.find(v=>v.id===id);
      if(v)selectUnit(v,level as Layer);
      break;
    }
    case 'unit':{
      const v=b?.units.find(v=>v.id===value&&v.hp>0);
      if(!b||!v)break;
      const cells=cellsOf(v);
      if(layerView!=='both'&&!cells.some(c=>c.layer===layerView))layerView='both';
      camera.focus(v,b.size);
      if(pickOrder){
        if(isOrderTarget(v))setOrder({kind:pickOrder,target:v.id});
        else error('対象は作戦指示の条件を満たしていません');
        return;
      }
      if(mode==='attack'&&u){
        const choices=visibleAim(b,u,weapon).filter(a=>cells.some(c=>c.layer===a.target.layer&&same(c.at,a.target.at))&&
          (a.plan.construct||a.plan.support?.id===v.id||a.plan.flightBlock?.id===v.id||a.plan.tactic?.id===v.id||a.plan.hits.some(h=>h.id===v.id)));
        const next=choices.find(a=>a.target.layer===layer)??choices[0];
        if(next)chooseAim(next.target);
        else error('射程・射線・対象層を満たすマスがありません');
        break;
      }
      selectUnit(v);
      break;
    }
    case 'cancel-choice':clearChoice();intelJump='top';break;
    case 'map':{
      if(!b)break;
      const at=value.split(',').map(Number) as Cell;
      cursor=at;
      const all=b.units.filter(v=>v.hp>0&&cellsOf(v).some(c=>same(c.at,at)));
      const matches=all.filter(v=>cellsOf(v).some(c=>same(c.at,at)&&(layerView==='both'||c.layer===layerView)));
      if(pickOrder){
        const recipient=matches.find(isOrderTarget)??all.find(isOrderTarget);
        if(recipient)setOrder({kind:pickOrder,target:recipient.id});
        else if(pickOrder==='guard'&&canOrderGuardPoint(b,at))setOrder({kind:'guardPoint',at});
        else error(pickOrder==='guard'?'自軍ユニット・防衛施設・輸送車・空きマスを選んでください':'敵を選んでください');
        return;
      }
      if(screen==='setup'&&u&&u.side==='player'&&!all.some(v=>v.side==='player'&&cellsOf(v).some(c=>same(c.at,at)&&c.layer===modelFor(u.model).layer))){
        const next=deploy(b,u.id,{at,facing:u.facing});if(next)draft=next;else return error('自軍区画内の空きマスを選んでください');
      }else if(mode==='move'&&u&&b.side==='player'){
        const reachable=paths(b,u),options=[u.facing,...dirs].map(facing=>({at,facing})).find(p=>reachable.has(poseKey(p)));
        if(options){
          if(mapMode()&&planned&&same(planned.at,at)&&reachable.has(poseKey(planned))){void battleAction({type:'move',id:u.id,pose:planned});return;}
          if(mapMode())message='';
          planned=options;intelJump='choice';
        }else if(mapMode()){planned=undefined;return error('そのマスには移動できません');}
        else if(matches[0])selectUnit(matches[0]);else return error('そのマスには移動できません');
      }else if(mode==='attack'&&u&&b.side==='player'){
        const found=visibleAim(b,u,weapon).filter(a=>same(a.target.at,at));
        if(mapMode()&&target&&same(target.at,at)){
          const wanted=target;
          const valid=found.find(a=>a.target.layer===wanted.layer&&a.target.ammo===wanted.ammo&&a.target.part===wanted.part&&a.target.strip===wanted.strip);
          if(valid){void battleAction({type:'attack',id:u.id,weapon,target:valid.target});return;}
        }
        const aim=found.find(a=>a.target.layer===layer)??found[0];if(aim){if(mapMode())message='';chooseAim(aim.target);}
        else if(mapMode()){target=undefined;return error('そのマスを攻撃対象にできません');}
        else if(matches[0])selectUnit(matches[0]);else return error('そのマスを攻撃対象にできません');
      }else if(matches[0]){
        const choices=all.flatMap(v=>cellsOf(v).filter(c=>same(c.at,at)));
        const onTile=mapMode()?matches.find(v=>v.id===selected)??matches[0]:matches[0];
        if(mapMode()&&!mode&&!byKey){
          if(tapMapUnit(b,onTile))return;
        }else selectUnit(onTile,layerView==='both'?undefined:layerView);
        if(choices.length>1)inspectCell=at;
        cursor=at;
      }else if(mapMode()){mapCommands=false;clearChoice();}
      break;
    }
    case 'automode':
      if(b)void battleAction({type:'configure',ids:value.startsWith('all-')?playerUnits(b).map(v=>v.id):u?[u.id]:[],automatic:value.endsWith('-on')});
      return;
    case 'orders':orderPanel=!orderPanel;pickOrder=undefined;break;
    case 'order-scope':
      if(value==='unit'||value==='all'){clearChoice();orderScope=value;}
      break;
    case 'order-list':{
      const menu=root.querySelector<HTMLDetailsElement>('.map-options');
      if(menu)menu.open=true;
      break;
    }
    case 'order-unit':
      clearChoice();
      if(orderIds.has(value))orderIds.delete(value);else orderIds.add(value);
      break;
    case 'set-order':
      clearChoice();
      if(value==='free'){setOrder({kind:'free'});return;}
      if(value==='focus'||value==='guard'){
        pickOrder=value;
        if(mapMode()){
          root.querySelector<HTMLDetailsElement>('.map-options')?.removeAttribute('open');
          if(byKey){render();fieldElement()?.focus({preventScroll:true});drawCursor(true);return;}
        }
      }
      break;
    case 'order-target':
      if(pickOrder&&b?.units.some(v=>v.id===value&&v.hp>0&&isOrderTarget(v)))setOrder({kind:pickOrder,target:value});
      return;
    case 'auto-round':
      if(mapMode()&&b?.side==='player'&&b.rules!==1&&!b.result&&!b.automation&&canAutoAct(b)){
        root.querySelector<HTMLDetailsElement>('.map-options')?.removeAttribute('open');
        // The scheduler passes to the enemy only if no manual action rights remain.
        void battleAction({type:'auto',finish:false});
      }
      return;
    case 'auto-run':void battleAction({type:'auto',finish:false});return;
    case 'move':clearChoice();mode='move';mapCommands=true;intelJump='choice';break;
    case 'face':if(planned)planned={...planned,facing:Number(value) as Direction};break;
    case 'guard':case 'wait':
      if(u&&(!byKey||await ask(a==='guard'?'防御しますか？':'このユニットの行動を終了しますか？')))void battleAction({type:a,id:u.id});
      return;
    case 'watch':clearChoice();mode='watch';mapCommands=true;root.querySelector<HTMLDetailsElement>('.map-options')?.removeAttribute('open');break;
    case 'weapon':
      intelJump='choice';
      weapon=value;planned=undefined;target=undefined;
      if(mode!=='watch'){
        mode='attack';
        if(u){
          const layers=weaponFor(u.model,value).layers;
          if(!layers.includes(layer))layer=layers[0]??layer;
          if(layerView!=='both'&&!layers.includes(layerView))layerView=layer;
        }
      }
      break;
    case 'layer':
      if(b&&u)selectAimLayer(b,u,value as Layer);
      break;
    case 'target':{const [l,x,y,ammo,part,strip]=value.split(',');chooseAim({layer:l as Layer,at:[Number(x),Number(y)],...(ammo?{ammo}:{}),...(part?{part}:{}),...(strip==='left'||strip==='right'?{strip}:{})});break;}
    case 'confirmmove':if(u&&planned)void battleAction({type:'move',id:u.id,pose:planned});return;
    case 'confirmattack':if(u&&target)void battleAction({type:'attack',id:u.id,weapon,target});return;
    case 'confirmwatch':if(u&&weapon)void battleAction({type:'watch',id:u.id,weapon});return;
    case 'end':
      if(b){
        const hasManual=playerUnits(b).some(v=>!v.automatic&&hasAction(v));
        if((byKey||hasManual)&&!await ask(hasManual?'手動ユニットに未使用の行動権があります。自軍ターンを終了しますか？':'自軍ターンを終了しますか？'))return;
        const hasAuto=canAutoAct(b);
        void battleAction(hasAuto?{type:'auto',finish:true}:{type:'end'});
      }
      return;
    case 'retreat':if(await ask('作戦から撤退しますか？ 報酬は発生しません。'))void battleAction({type:'retreat'});return;
    case 'replay-result':case 'debrief':
      if(screen==='result'&&b?.result)await save({campaign:campaign()},false,()=>{
        mission=b.mission;difficulty=b.difficulty;
        if(direct&&a==='debrief')leaveDirect();else screen=a==='replay-result'?'formation':'base';
      });
      break;
  }
  if(!blocked)message='';
  render();
  if(a==='book-model')root.querySelector('.catalog-hero')?.scrollIntoView({block:'nearest'});
});
root.addEventListener('error',ev=>{
  const element=ev.target;
  if(element instanceof HTMLImageElement&&element.matches('.catalog-portrait'))element.hidden=true;
},true);
root.addEventListener('change',ev=>{
  const input=ev.target;
  if(!(input instanceof HTMLInputElement)||!input.matches('[data-damage-display]'))return;
  showDamage=input.checked;
  try{localStorage.setItem(damageKey,showDamage?'on':'off');}catch{/* Session-only preference. */}
  if(!showDamage)damageNumbers.clear(root);
});
root.addEventListener('change',async ev=>{
  const e=ev.target as HTMLInputElement;
  if(blocked||busy)return;
  if(changeModelGrouping(e.dataset.change,e.value)){render();return;}
  if(e.dataset.change==='magazine'&&gear>=0){
    const old=draftGear??campaign().roster[gear];
    if(!old)return;
    const entry=structuredClone(old);
    const id=magazineIds.find(id=>id===e.value);
    if(id)entry.magazine=id;
    else delete entry.magazine;
    if(validEntry(campaign(),entry))draftGear=entry;
    render();
    return;
  }
  if(e.dataset.change==='gear-target'&&gear>=0){
    const old=draftGear??campaign().roster[gear];
    const key=designatedEquipment.find(id=>id===e.dataset.kind);
    if(!key||!old?.equipment.includes(key))return;
    const entry=structuredClone(old);
    if(e.value&&designationTargets(key,entry.model,entry.weapons).includes(e.value)){
      entry.equipmentTargets={...entry.equipmentTargets,[key]:e.value};
    }else if(entry.equipmentTargets)delete entry.equipmentTargets[key];
    draftGear=entry;
    render();
    return;
  }
  if(e.dataset.change==='gear'&&gear>=0){
    const which=e.dataset.kind as 'weapons'|'equipment',i=Number(e.dataset.index),id=e.value;
    const old=draftGear??campaign().roster[gear];if(!old)return;
    const entry=structuredClone(old),slots=[...entry[which]];
    if(id)slots[i]=id;else slots.splice(i,1);
    entry[which]=slots.filter(Boolean);
    if(which==='weapons'&&campaign().edition==='official'){
      const removed=incompatibleEquipment(entry);
      if(removed.length){
        const prompt=removed.map(id=>equipmentFor(id).name).join('・')+'を同時に取り外して武装を変更しますか？';
        if(!(keyboardInput&&e===document.activeElement?await confirmKeyboard(prompt,e):confirm(prompt))){
          render();
          return;
        }
        entry.equipment=entry.equipment.filter(id=>!removed.includes(id));
      }
    }
    for(const key of designatedEquipment){
      const target=entry.equipmentTargets?.[key];
      if(target&&(!entry.equipment.includes(key)||!designationTargets(key,entry.model,entry.weapons).includes(target))){
        delete entry.equipmentTargets![key];
      }
    }
    if(validEntry(campaign(),entry)){
      draftGear=entry;
      render();
      root.querySelector('.gear-comparison')?.scrollIntoView({block:'start'});
    }
  }
});
file.addEventListener('change',async()=>{
  const chosen=file.files?.[0],trigger=importTrigger;file.value='';importTrigger=undefined;
  if(!chosen)return;
  try{
    const incoming=upgradeSave(decode(JSON.parse(await chosen.text())));
    const extra=incoming.battle?'・戦闘R'+incoming.battle.round:'';
    const prompt='EXP '+incoming.campaign.xp+extra+' のセーブを読み込み、現在の進行を置き換えますか？';
    if(!(trigger?await confirmKeyboard(prompt,trigger):confirm(prompt)))return;
    if(!store)temporary=true;
    if(await save(incoming,corrupt))screen='title';
    render();
  }catch(e){error((e as Error).message);}
});
root.addEventListener('change',event=>{
  const target=event.target as Element;
  const trialChoice=target.closest<HTMLSelectElement>('[data-vfx-trial]');
  if(trialChoice&&vfxTrial&&!effects.playing){vfxTrial.select(trialChoice.value);render();return;}
  const select=target.closest<HTMLSelectElement>('[data-vfx-mode]');
  if(!select||!modes.includes(select.value as Mode))return;
  effectMode=select.value as Mode;
  saveMode(effectMode);
  effects.skip();
});
document.addEventListener('visibilitychange',()=>{if(document.hidden)effects.skip();});
window.addEventListener('resize',()=>{
  effects.skip();
  if(root.querySelector('.battle-workspace,.art-preview'))render();
});
async function boot(){
  try{store=await openStorage(edition);}catch{render();return;}
  try{const e=await store.read();if(e!==undefined)saved=decode(e);}catch{corrupt=true;}
  try{const e=await store.backup();if(e)backup=decode(e);}catch{/* The current save remains independent. */}
  try{if(saved&&!official&&saved.schemaVersion<4)await save(upgradeSave(saved));}
  catch(e){blocked=true;message=(e as Error).message;}
  render();
}
void boot();
