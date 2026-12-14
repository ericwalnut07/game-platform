import { magazineWeapon } from './magazines';
import { launchCarrierUnits } from './carrier-generation';
import { advanceOmnicron, omnicronActions, omnicronMove, omnicronPhase, omnicronWarning } from './omnicron';
import { resolveThreeEnemy } from './three-difficulty-maps';
import { weaponFor, modelFor, isInfantry } from './catalog';
import { genesionOrgan, trigenosOrgan, trigenosImmobile, apocalypseOrgan, apocalypseImmobile, fortressImmobile, fortressOrgans, canArm, canSuppressRecovery, planAttack, resolveAttack, resupplyAmount, forecastBarrierReduction, wideBlastOffsets, bombStripOffsets, type Plan } from './attack';
import { advanceMissionForty, campaignEnemy, battleEnemyGrowth, battleMission, clearIssuedSupport, controllableUnit, genesionActions, beginGenesionEvolution, genesionEvolutionBonus, genesionFormOf, nexaComplement, reducedElectronicStop, usesFusionElectronics, stopResistance, electronicallyStopped, electronicMovePenalty, addLog, name, opposed, playerUnits, record, emit, recordDefeat, type Battle, type Order, type Target, type Unit } from './battle-state';
import { add, cellsOf, distance, flightDisabled, inside, inRect, movePaths, occupied, placement, poseKey, same, tryForcedLanding, vector, type Step } from './grid';
import { enemyScale, recommended } from './missions';
import { fortificationAt, fortificationCells, fortificationDurability } from './fortifications';
import type { Cell, Pose, Side } from './types';

export type Action =
  | { type:'move'; id:string; pose:Pose }
  | { type:'attack'; id:string; weapon:string; target:Target }
  | { type:'guard'|'wait'; id:string }
  | { type:'watch'; id:string; weapon:string }
  | { type:'configure'; ids:string[]; automatic?:boolean; order?:Order }
  | { type:'orderAuto'; order:Order }
  | { type:'auto'; finish:boolean }
  | { type:'end' } | { type:'retreat' };
export type Command = { battleId:number; revision:number; action:Action };
const largeBound=(u:Unit)=>typeof modelFor(u.model).size==='number'&&Number(modelFor(u.model).size)>=2;
const carrierImmobile=(u:Unit)=>u.model==='R19'&&u.parts.propulsionL===0&&u.parts.propulsionR===0;
const boundAt=(u:Unit,round:number|undefined)=>!!u.bound&&(round===undefined||u.bound.through>=round);
const omnicronLegsBroken=(u:Unit)=>u.model==='R20'&&u.parts.legL===0&&u.parts.legR===0;
export const movement=(u:Unit,round?:number)=>omnicronLegsBroken(u)?0:trigenosImmobile(u)||apocalypseImmobile(u)||carrierImmobile(u)||fortressImmobile(u)?0:Math.max(u.model==='R20'?0:1,(u.flightLayer==='air'?(modelFor(u.model).airMove??modelFor(u.model).move):((u.model==='R20'?omnicronMove(u):genesionFormOf(u)?.move)??(u.model==='B02'&&u.chimeraMode?.biological?4:u.model==='R18'?(u.titanMode?.melee?4:2):modelFor(u.model).move)))+Number(u.equipment.includes('P17'))+Number(u.equipment.includes('P18'))+2*Number(u.equipment.includes('P21'))-(round===undefined?0:electronicMovePenalty(u,round))-Math.max(u.chill?(['K21','K22','K23','K26','R17','R18'].includes(u.model)?1:2):0,boundAt(u,round)&&largeBound(u)?2:0)-(modelFor(u.model).parts??[]).reduce((s,p)=>s+(u.parts[p.id]===0?(p.movement??0):0),0));
export function paths(b:Battle,u:Unit,budget=movement(u,b.round)){
  return !u.move||!u.hp||omnicronLegsBroken(u)||u.model==='R20'&&movement(u,b.round)===0||trigenosImmobile(u)||apocalypseImmobile(u)||fortressImmobile(u)||boundAt(u,b.round)&&!largeBound(u)||b.warning?.source===u.id||u.model==='B04'&&u.parts.legL===0&&u.parts.legR===0||carrierImmobile(u)?new Map<string,Step[]>():movePaths(b,u,budget,u.discount,[],!!modelFor(u.model).airMove&&!flightDisabled(u)&&!boundAt(u,b.round),(u.flightBlock?.through??0)>=b.round,u.equipment.includes('P19'),u.model==='R18'&&u.parts.waist===0||u.model==='R17'&&u.parts.engine===0?1:0);
}
function cancelWarning(b:Battle,v:Unit){
  if(b.warning?.source!==v.id)return;
  const id=b.warning.weapon;
  v.cooldown[id]=b.round+(weaponFor(v.model,id).cooldown??0);
  delete b.warning;
  addLog(b,'予告攻撃を中断');
}
function checkDefenseLine(b:Battle,u:Unit){
  const line=battleMission(b).defenseLine;
  if(line?.target!==u.id||u.side!=='enemy'||!cellsOf(u).some(c=>c.layer==='ground'&&c.at[1]>=line.southFromY))return false;
  b.result='loss';
  b.reason='防衛ライン突破';
  return true;
}
function shift(b:Battle,u:Unit,v:Unit,n:number,origin:Cell,contact?:Cell){
  if(v.model==='facility'||v.hp<=0)return;
  const cell=contact??cellsOf(v).find(c=>distance(origin,c.at)===1)?.at??v.at;
  const delta:Cell=[Math.sign(cell[0]-origin[0]),Math.sign(cell[1]-origin[1])];
  const fallback=vector[u.facing],dir=(Math.abs(delta[0])+Math.abs(delta[1])===1)?delta:fallback;
  const from=v.at;
  for(let i=0;i<n;i++){
    const p={at:add(v.at,dir),facing:v.facing,flightLayer:v.flightLayer};
    if(!placement(b,v.model,p,occupied(b,v.id)))break;
    v.at=p.at;cancelWarning(b,v);
    if(checkDefenseLine(b,v))break;
  }
  if(!same(from,v.at))emit(b,{kind:'move',entity:v.id,from,to:v.at,forced:true});
}
function applyStep(b:Battle,u:Unit,s:Step){
  u.at=s.at;u.facing=s.facing;u.discount=s.free;
  if(s.flightLayer!==undefined)u.flightLayer=s.flightLayer;
  for(const [x,y] of s.destroyed)b.terrain[y*b.size+x]='rubble';
}
function reactions(b:Battle,u:Unit){
  for(const v of opposed(b,u).filter(v=>v.overwatch).sort((a,z)=>a.id.localeCompare(z.id))){
    const id=v.overwatch!;
    const plan=cellsOf(u).map(c=>planAttack(b,v,id,c,{reaction:true})).find(p=>p?.hits.some(h=>h.id===u.id));
    if(!plan)continue;
    delete v.overwatch;
    resolveAttack(b,v,id,plan);
    if(u.hp<=0)break;
  }
}
function move(b:Battle,u:Unit,path:Step[]){
  const budget=movement(u,b.round);
  const origin=u.at,startingFacing=u.facing,startingLayer=u.flightLayer??modelFor(u.model).layer;
  let changedLayer=false;
  u.move=false;u.usedMovement=true;u.moved=0;delete u.turnedInPlace;
  for(const s of path){
    if(s.cost>(modelFor(u.model).airMove?budget:movement(u,b.round))||s.flightLayer!==u.flightLayer&&flightDisabled(u))break;
    const from=u.at;
    applyStep(b,u,s);
    changedLayer||=(u.flightLayer??modelFor(u.model).layer)!==startingLayer;
    u.moved+=distance(from,s.at);
    emit(b,{kind:'move',entity:u.id,from,to:u.at,facing:u.facing});
    for(const at of s.destroyed)emit(b,{kind:'terrain-break',at});
    if(checkDefenseLine(b,u))break;
    reactions(b,u);
    if(u.hp<=0)break;
  }
  if(u.model==='scoutCar')u.scoutDistance=distance(origin,u.at);
  if(tryForcedLanding(b,u)){changedLayer=true;addLog(b,name(u)+' 強制着地');}
  // A pivot spends the move action, without violating the stationary weapon restriction.
  if(u.moved===0&&!changedLayer&&u.facing!==startingFacing)u.turnedInPlace=true;
}
export function predictMove(b:Battle,u:Unit,path:Step[]){
  const out=structuredClone(b),v=out.units.find(v=>v.id===u.id)!;
  move(out,v,path);
  return {at:v.at,facing:v.facing,hp:v.hp};
}
// A slot that moved from the initial lineup to a wave may already be present
// (even defeated) in a save made before the tuning pass.
function arrived(b:Battle,id:string){
  return b.spawned.includes(id)||b.units.some(u=>u.id===id&&u.side==='enemy');
}
function missionResult(b:Battle,atEnd=false){
  if(b.result)return;
  const m=battleMission(b);
  const alive=(id:string)=>b.units.some(u=>u.id===id&&u.hp>0);
  const win=(reason:string)=>{b.result='win';b.reason=reason;};
  const loss=(reason:string)=>{b.result='loss';b.reason=reason;};
  if(!playerUnits(b).length){loss('自軍全滅');return;}
  if(m.escort){
    const transport=b.units.find(u=>u.id==='transport');
    if(!transport?.hp){loss('輸送車撃破');return;}
    if(cellsOf(transport).every(cell=>inRect(cell.at,m.escort!.exit))){win('輸送車の脱出成功');return;}
  }
  if(m.goal==='defend'&&!(m.facilities?.map(f=>f.id)??m.requiredDefenders??['facility']).every(alive)){loss('防衛施設破壊');return;}
  if(m.goal==='defend'&&(b.rules??3)>=3&&!b.units.some(u=>u.side==='enemy'&&u.hp>0)&&
      m.waves.every(w=>w.requiredForEarlyWin===false||arrived(b,w.id))){
    win('敵全滅・防衛成功');return;
  }
  if(m.defeatTargets?.every(id=>b.units.some(u=>u.id===id&&u.side==='enemy'&&u.hp===0))){
    win('指定目標撃破');return;
  }
  if(m.goal==='boss'&&!m.defeatTargets&&!b.units.some(u=>u.model===(m.bossModel??'K21')&&u.hp>0)){win(modelFor(m.bossModel??'K21').name+'撃破');return;}
  if(m.goal==='clear'&&!b.units.some(u=>u.side==='enemy'&&u.hp>0)&&m.waves.every(w=>!w.required||arrived(b,w.id))){
    win('必須敵全滅');return;
  }
  if(atEnd&&b.round>=m.limit){
    if(m.goal==='defend')win('施設防衛成功');
    else loss('時間切れ');
  }
}
function placeReinforcements(b:Battle){
  const m=battleMission(b),[l,scale]=battleEnemyGrowth(m,b.difficulty,b.rules);
  const facilityCells=b.units.filter(u=>u.model==='facility').flatMap(cellsOf);
  const minDistance=m.facilitySpawnDistance??2;
  const escort=b.units.find(u=>u.model==='transport');
  const escortCells=escort?cellsOf(escort):[];
  const routeCells=new Set(m.escort?.route.flatMap(pose=>cellsOf({...pose,id:'transport',model:'transport',hp:1}).map(cell=>String(cell.at))));
  const live=b.units.filter(u=>u.side==='enemy'&&u.hp>0);
  const eligible=new Set<string>();
  for(const {trigger} of m.waves){
    if(!trigger||eligible.has(trigger.id)||b.round<trigger.earliest)continue;
    const remaining=trigger.slots.filter(id=>!arrived(b,id)).length;
    if(b.round>=trigger.latest||trigger.type==='fixed'||(
      live.length<=(trigger.residual??Infinity)&&live.length+remaining<=(trigger.after??Infinity)&&
      Object.entries(trigger.modelAfter??{}).every(([key,max])=>{
        const model=resolveThreeEnemy(key);
        return live.filter(u=>u.model===model).length+m.waves.filter(w=>trigger.slots.includes(w.id)&&
          w.model===model&&!arrived(b,w.id)).length<=max;
      })))eligible.add(trigger.id);
  }
  for(const wave of m.waves){
    if(arrived(b,wave.id)||wave.round>b.round||wave.trigger&&!eligible.has(wave.trigger.id))continue;
    const reserved=occupied(b);
    for(const other of m.waves.filter(s=>s.id!==wave.id&&!arrived(b,s.id))){
      for(const at of [other.at,...other.alternatives])for(const c of cellsOf({...other,at,hp:1}))reserved.add(c.layer+':'+c.at);
    }
    const candidates=[wave.at,...wave.alternatives];
    if(m.formal||b.difficulty!=='hard')for(let d=1;d<=2;d++)for(let y=wave.at[1]-d;y<=wave.at[1]+d;y++)for(let x=wave.at[0]-d;x<=wave.at[0]+d;x++)
      if(distance([x,y],wave.at)===d)candidates.push([x,y]);
    const at=candidates.find(at=>placement(b,wave.model,{...wave,at},reserved)&&
      (!m.deployment||cellsOf({...wave,at,hp:1}).every(c=>!m.deployment!.zones.some(z=>inRect(c.at,z.area))))&&
      cellsOf({...wave,at,hp:1}).every(c=>facilityCells.every(f=>distance(c.at,f.at)>=minDistance)&&
        !routeCells.has(String(c.at))&&escortCells.every(f=>distance(c.at,f.at)>=(m.escort?.spawnMinDistance??0))));
    if(at){
      b.units.push(campaignEnemy({...wave,at},l,b.difficulty,scale,b.campaignBalance,b.growthCurve??'legacy',b.rules,b.earlyEnemyBoost));
      b.spawned.push(wave.id);
      emit(b,{kind:'spawn',entity:wave.id});
      addLog(b,'増援 '+modelFor(wave.model).name);
    }else addLog(b,'増援 '+modelFor(wave.model).name+' は次Rへ延期');
  }
}
function startSide(b:Battle,side:Side){
  b.side=side;
  for(const u of b.units){
    if(u.side===side){
      clearIssuedSupport(b,u);
      delete u.usedOrgans;
      delete u.scoutDistance;
      if(u.omnicronAdaptation)u.omnicronAdaptation=u.omnicronAdaptation.filter(e=>e.until>b.round);
      if(u.resistAdaptations)u.resistAdaptations=u.resistAdaptations.filter(e=>e.until>b.round);
      if(u.robotAdaptation&&u.robotAdaptation.until<=b.round)delete u.robotAdaptation;
      if(u.genesionAdaptation)u.genesionAdaptation=u.genesionAdaptation.filter(e=>e.until>b.round);
    }
    if(u.disruptionThrough!==undefined&&u.disruptionThrough<b.round)delete u.disruptionThrough;
    if(u.electronicStop&&u.electronicStop.immuneThrough<b.round)delete u.electronicStop;
    const ready=u.hp>0&&u.side===side&&controllableUnit(u);
    u.move=u.main=ready&&!electronicallyStopped(b,u);
    const attacks=u.main?(u.model==='R20'?omnicronActions(u,b,!!battleMission(b).formal):u.model==='B04'?genesionActions(b,u):['K23','K26'].includes(u.model)?(battleMission(b).formal?({easy:1,normal:1,hard:2,hardest:3,inferno:2}[b.difficulty]):({easy:1,normal:2,hard:2,hardest:3,inferno:3}[b.difficulty])):(b.difficulty==='inferno'||b.difficulty==='hard'&&!battleMission(b).formal)?modelFor(u.model).hardActions:undefined):undefined;
    if(u.main&&u.model==='R17')u.attacksLeft=battleMission(b).formal?(b.difficulty==='inferno'?2:1):
      ({easy:1,normal:1,hard:2,hardest:2,inferno:3}[b.difficulty]);
    else if(attacks!==undefined)u.attacksLeft=attacks;
    else delete u.attacksLeft;
    if(ready&&tryForcedLanding(b,u))addLog(b,name(u)+' 強制着地');
    if(ready&&side==='enemy'){
      if(u.model==='B04')beginGenesionEvolution(u);
      if(u.model==='R18'&&b.warning?.source!==u.id&&!reducedElectronicStop(u,b.round)&&b.round>=(u.titanMode?.since??1)+2){
        const melee=opposed(b,u).some(v=>cellsOf(v).some(target=>target.layer==='ground'&&
          cellsOf(u).some(cell=>cell.layer==='ground'&&distance(target.at,cell.at)<=2)));
        if(melee!==(u.titanMode?.melee??false)){
          u.titanMode={melee,since:b.round};
          addLog(b,name(u)+(melee?' 近接モード':' 砲撃モード'));
        }
      }
      if(u.model==='B02'&&!reducedElectronicStop(u,b.round)&&b.round>=(u.chimeraMode?.since??1)+2){
        const biological=!!u.parts.regenOrgan&&(u.hp<u.maxHp*0.7||!u.parts.reactor||
          legalTargets(b,u,'B02Rush').length>0);
        if(biological!==!!u.chimeraMode?.biological){
          u.chimeraMode={biological,since:b.round};
          addLog(b,name(u)+(biological?' 生体モード':' 機械モード'));
        }
      }
      const rate=regenerationRate(b,u);
      const amount=Math.min(u.maxHp-u.hp,Math.floor(u.maxHp*rate*(u.burn?.remaining ? .5 : 1)*(u.regenerationSuppressed ? .25 : 1)/100));
      if(amount>0){
        u.hp+=amount;
        emit(b,{kind:'heal',target:u.id,amount,at:u.at,layer:modelFor(u.model).layer});
        addLog(b,name(u)+' 再生 ＋'+amount);
      }
    }
    if(ready){u.moved=0;u.usedMovement=false;delete u.turnedInPlace;u.discount=u.equipment.includes('P20');u.guarding=false;delete u.overwatch;}
  }
  if(side==='enemy')for(const u of b.units){
    if(u.side!=='enemy'||!u.hp||!controllableUnit(u)||electronicallyStopped(b,u)||!u.bound||u.bound.frozen||u.bound.through<b.round)continue;
    const source=b.units.find(model=>model.id===u.bound?.source&&model.model==='bindCar'&&model.side==='player');
    if(!source)continue;
    const {bound,...withoutBind}=u;
    const before=movement(withoutBind,b.round);
    const after=largeBound(u)?movement(u,b.round):0;
    record(b,source,'blockedMovement',Math.max(0,before-after));
  }
}
function statusCleared(b:Battle,u:Unit,status:'burn'|'chill'|'shellBreak'|'armorBreak'|'bound'|'freeze'|'regenerationSuppressed'){
  if(u.hp>0)emit(b,{kind:'status',target:u.id,status,at:u.at,layer:modelFor(u.model).layer,cleared:true});
}
function advanceTransport(b:Battle){
  const escort=battleMission(b).escort,transport=b.units.find(u=>u.model==='transport');
  if(!escort||!transport?.hp||electronicallyStopped(b,transport)||boundAt(transport,b.round))return;
  let index=transport.escortIndex??0;
  const budget=movement(transport,b.round);
  const routes=movePaths(b,transport,budget,false);
  let path:Step[]|undefined;
  const onRoute=poseKey(transport)===poseKey(escort.route[index]!);
  if(onRoute){
    for(let i=index+1;i<escort.route.length;i++){
      const candidate=routes.get(poseKey(escort.route[i]!));
      if(!candidate||candidate.length!==i-index||candidate.some((step,k)=>poseKey(step)!==poseKey(escort.route[index+k+1]!)))break;
      path=candidate;
    }
  }
  if(!path){
    const detours=movePaths(b,transport,b.size*4,false);
    for(let i=index+1;i<escort.route.length;i++){
      const full=detours.get(poseKey(escort.route[i]!));
      const next=full?.filter(step=>step.cost<=budget);
      if(next?.length){path=next;break;}
    }
  }
  if(!path)return;
  move(b,transport,path);
  for(let i=index+1;i<escort.route.length;i++)
    if(poseKey(transport)===poseKey(escort.route[i]!))index=i;
  transport.escortIndex=index;
}

function endSide(b:Battle){
  if(b.side==='player'&&battleMission(b).escort){advanceTransport(b);missionResult(b);if(b.result)return;}
  for(const u of b.units)if(u.side===b.side){
    if(u.suppression&&u.suppression.through<=b.round)delete u.suppression;
    if(u.shellBreak&&--u.shellBreak===0)statusCleared(b,u,'shellBreak');
    for(const status of ['armorBreak','regenerationSuppressed'] as const){
      if(u[status]&&--u[status]===0){delete u[status];statusCleared(b,u,status);}
    }
    if(u.bound?.through===b.round)statusCleared(b,u,u.bound.frozen?'freeze':'bound');
    if(u.bound&&u.bound.immuneThrough<=b.round)delete u.bound;
    if(u.flightBlock&&u.flightBlock.immuneThrough<=b.round)delete u.flightBlock;
    if(u.chill&&u.chill.through<=b.round){delete u.chill;statusCleared(b,u,'chill');}
  }
  if(b.side==='player'){startSide(b,'enemy');return;}
  if(b.warning&&b.round>=b.warning.due){
    if(omnicronWarning(b.warning.weapon)||b.warning.weapon==='genesionNova'||['K23HeatArea','K23BeamLine','K26FinalHeat','K26Quake','carrierBomb','fortressPiercer','fortressSuppression'].includes(b.warning.weapon))cancelWarning(b,b.units.find(u=>u.id===b.warning?.source)!);
    else if(b.warning.delays===0){b.warning.due++;b.warning.delays++;}
    else cancelWarning(b,b.units.find(u=>u.id===b.warning?.source)!);
  }
  for(const u of b.units.filter(u=>u.hp>0&&u.burn)){
    const burn=u.burn!;
    const size=modelFor(u.model).size, percent=['K26','R17','R20'].includes(u.model)?1:size===1?5:size==='long'?4:size===2?3:2;
    const loss=Math.min(u.hp,Math.max(1,Math.floor(u.maxHp*(u.model==='R19'?1:percent)/100)));
    u.hp-=loss;
    advanceOmnicron(u);
    const source=b.units.find(v=>v.id===burn.source);
    emit(b,{kind:'damage',target:u.id,amount:loss,cause:'burn'});
    if(source)record(b,source,'damage',loss);
    if(!u.hp)recordDefeat(b,source,u);
    addLog(b,name(u)+' 燃焼 −'+loss);
    if(!u.hp){u.move=false;u.main=false;cancelWarning(b,u);}
    if(--burn.remaining===0){delete u.burn;statusCleared(b,u,'burn');}
  }
  missionResult(b);
  if(b.result)return;
  placeReinforcements(b);
  launchCarrierUnits(b,battleMission(b));
  missionResult(b,true);
  if(b.result)return;
  b.round++;startSide(b,'player');
}
export function act(state:Battle,command:Command):Battle|null{
  const {action:a}=command;
  if(state.result||state.revision!==command.revision||state.id!==command.battleId)return null;
  const b=structuredClone(state);
  b.events=[];
  if(a.type==='retreat'){b.result='retreat';b.reason='撤退';}
  else if(a.type==='configure'||a.type==='orderAuto'){
    if(b.side!=='player'||b.automation||b.rules===1)return null;
    const order=a.order;
    if(order&&(!validOrder(b,order)||order.kind==='guardPoint'&&!canOrderGuardPoint(b,order.at)))return null;
    const units=a.type==='orderAuto'?playerUnits(b).filter(u=>u.automatic):playerUnits(b).filter(u=>a.ids.includes(u.id));
    if(!units.length||a.type==='configure'&&units.length!==new Set(a.ids).size)return null;
    for(const u of units){
      if(order?.kind==='guard'&&order.target===u.id){
        if(a.type!=='orderAuto')return null;
        // The escorted unit holds the position the other units are told to safeguard.
        u.order={kind:'guardPoint',at:[...u.at]};
      }else if(order)u.order=structuredClone(order);
      if(a.type==='configure'&&a.automatic!==undefined)u.automatic=a.automatic;
      if(u.automatic&&!u.order)u.order={kind:'free'};
    }
  }
  else if(a.type==='auto'){
    if(b.side!=='player'||b.rules===1||b.automation)return null;
    b.automation=a.finish?'end':'run';
  }
  else if(a.type==='end'){
    if(b.automation){
      if(playerUnits(b).some(v=>v.automatic&&(v.main||v.move)))return null;
      const finish=b.automation==='end';
      delete b.automation;
      if(finish)endSide(b);
    }else endSide(b);
  }
  else{
    const u=b.units.find(u=>u.id===a.id&&u.side===b.side&&u.hp>0&&controllableUnit(u));
    if(!u||b.automation&&!u.automatic)return null;
    switch(a.type){
      case 'move': {
        const path=paths(b,u).get(poseKey(a.pose));
        if(!path)return null;
        move(b,u,path);break;
      }
      case 'attack': {
        if(!u.main)return null;
        const active=b.warning?.source===u.id&&b.warning.weapon===a.weapon&&b.warning.due<=b.round?b.warning:null;
        const target=active?active.target:a.target;
        const plan=planAttack(b,u,a.weapon,target,active?{fixed:active.cells}:{prepare:true});
        if(!plan)return null;
        if(a.weapon==='carrierBomb')u.move=false;
        const organ=genesionOrgan(u,a.weapon)??trigenosOrgan(b,u,plan.weapon,plan.origin,!!active)??apocalypseOrgan(u,a.weapon);
        if(u.model==='K23'&&!organ)return null;
        if(['K23','K26','R17','R20'].includes(u.model)&&plan.weapon.telegraph)u.move=false;
        const turrets=fortressOrgans(u,plan.weapon);
        if(turrets.length)(u.usedOrgans??=[]).push(...turrets);
        if(organ)(u.usedOrgans??=[]).push(organ);
        if(u.attacksLeft!==undefined)u.attacksLeft--;
        u.main=(u.attacksLeft??0)>0;
        if(plan.weapon.telegraph&&!active){
          const ammo=u.ammo[a.weapon];
          if(ammo!==undefined)u.ammo[a.weapon]=ammo-1;
          b.warning={source:u.id,weapon:a.weapon,target:{...target,origin:plan.origin},cells:plan.area,due:b.round+(a.weapon==='genesionNova'?2:1),delays:0};
          emit(b,{kind:'warning',source:u.id,weapon:a.weapon,area:plan.area,layer:target.layer});
          addLog(b,name(u)+' が'+plan.weapon.name+'を予告');
        }else{
          if(active)delete b.warning;
          resolveAttack(b,u,a.weapon,plan,!active);
          if(plan.weapon.push){
            const wave=plan.weapon.shape==='perimeter'&&a.weapon==='W43';
            const sources=wave?cellsOf(u).filter(c=>c.layer==='ground'):[];
            const affected=plan.hits.map(hit=>{
              const victim=b.units.find(v=>v.id===hit.id)!;
              const nearest=sources.flatMap(s=>cellsOf(victim).filter(c=>c.layer==='ground')
                .map(c=>({from:s.at,at:c.at,d:distance(s.at,c.at)})))
                .sort((a,z)=>a.d-z.d||a.at[1]-z.at[1]||a.at[0]-z.at[0]||a.from[1]-z.from[1]||a.from[0]-z.from[0])[0];
              return {hit,victim,nearest};
            });
            if(wave)affected.sort((a,z)=>(z.nearest?.d??0)-(a.nearest?.d??0)||
              (a.nearest?.at[1]??a.hit.at[1])-(z.nearest?.at[1]??z.hit.at[1])||
              (a.nearest?.at[0]??a.hit.at[0])-(z.nearest?.at[0]??z.hit.at[0])||a.hit.id.localeCompare(z.hit.id));
            for(const {victim,nearest} of affected){
              shift(b,u,victim,plan.weapon.push,nearest?.from??plan.origin,nearest?.at);
              if(b.result)break;
            }
          }
        }
        break;
      }
      case 'guard': {
        if(!u.main||u.model==='R17'&&(u.attacksLeft??1)>1)return null;
        if(u.model==='B04'&&b.warning?.source===u.id&&b.warning.weapon==='genesionNova'&&
          b.warning.due===b.round&&(u.attacksLeft??0)>1){
          u.attacksLeft!--;
          break;
        }
        u.main=false;u.move=false;u.guarding=true;emit(b,{kind:'stance',entity:u.id,stance:'guard'});break;
      }
      case 'watch': {
        if(!u.main||!canArm(b,u,a.weapon)||!weaponFor(u.model,a.weapon).overwatch)return null;
        u.main=false;u.move=false;u.overwatch=a.weapon;emit(b,{kind:'stance',entity:u.id,stance:'watch'});break;
      }
      case 'wait': {
        if(!u.main&&!u.move)return null;
        if(u.model==='R17'&&(u.attacksLeft??1)>1){u.attacksLeft!--;break;}
        u.main=false;u.move=false;break;
      }
    }
    missionResult(b);
  }
  advanceMissionForty(b);
  for(const v of playerUnits(b))if(v.order&&!validOrder(b,v.order))v.order={kind:'free'};
  if(b.result)delete b.automation;
  b.revision++;
  return b;
}
const validPoint=(b:Pick<Battle,'size'>,at:Cell)=>
  Array.isArray(at)&&at.length===2&&at.every(Number.isInteger)&&inside(at,b.size);
export const guardPointRadius=2;
// Vacancy applies at issuance only. Occupying the location later must not clear the order.
export function canOrderGuardPoint(b:Pick<Battle,'size'|'units'>,at:Cell){
  return validPoint(b,at)&&!b.units.some(u=>u.hp>0&&cellsOf(u).some(c=>same(c.at,at)));
}
export function validOrder(b:Battle,order:Order){
  if(order.kind==='free')return true;
  if(order.kind==='guardPoint')return validPoint(b,order.at);
  if(order.kind!=='focus'&&order.kind!=='guard')return false;
  return b.units.some(u=>u.id===order.target&&u.hp>0&&u.side===(order.kind==='focus'?'enemy':'player'));
}
export const command=(b:Battle,action:Action):Command=>({battleId:b.id,revision:b.revision,action});
export function legalTargets(b:Battle,u:Unit,id:string):{target:Target;plan:Plan}[]{
  if(!u.main||!canArm(b,u,id))return [];
  const w=weaponFor(u.model,id),seen=new Set<string>(),list:{target:Target;plan:Plan}[]=[];
  const area=w.shape==='cross'||w.shape==='square',wide=w.shape==='bombStrip'?
    [...bombStripOffsets(u,'left'),...bombStripOffsets(u,'right')].map(([x,y]):Cell=>[-x,-y]):
    wideBlastOffsets(u,w.shape);
  const cone=w.shape==='cone'&&(w.aimCone||w.status==='burn')&&!w.directed;
  const fortCells:Array<{at:Cell;layer:'ground'}>=[];
  if(w.kind==='fortify')for(let y=u.at[1]-2;y<=u.at[1]+2;y++)for(let x=u.at[0]-2;x<=u.at[0]+2;x++)fortCells.push({at:[x,y],layer:'ground'});
  const candidates=w.kind==='fortify'?fortCells:cone?vector.map(offset=>({at:add(u.at,offset),layer:'ground' as const})):(w.kind&&w.kind!=='flightBlock'&&w.kind!=='analysis'?b.units.filter(v=>v.side===u.side&&v.hp>0&&(v.id!==u.id||id==='carrierBarrier')):opposed(b,u)).flatMap(v=>cellsOf(v));
  for(const {at,layer} of candidates){
    const offsets:Cell[]=wide??(area?[[0,0],[0,1],[1,0],[-1,0],[0,-1],...(w.shape==='square'?[[1,1],[-1,1],[1,-1],[-1,-1]] as Cell[]:[])]:[[0,0]]);
    for(const offset of offsets){
      const next=add(at,offset),k=layer+':'+next;
      if(seen.has(k)||!inside(next,b.size))continue;
      seen.add(k);
      const receiver=w.kind==='supply'?b.units.find(v=>v.hp>0&&v.side===u.side&&v.id!==u.id&&cellsOf(v).some(c=>c.layer===layer&&same(c.at,next))):undefined;
      const analysed=w.kind==='analysis'?opposed(b,u).find(v=>cellsOf(v).some(c=>c.layer===layer&&same(c.at,next))):undefined;
      const selections:Partial<Target>[]=receiver?Object.keys(receiver.capacity).map(ammo=>({ammo})):[
        {},...(analysed?Object.keys(analysed.parts).map(part=>({part})):[]),
      ];
      for(const selection of w.shape==='bombStrip'?([{strip:'left'},{strip:'right'}] satisfies Partial<Target>[]):selections){
        const target={at:next,layer,...selection};
        const plan=planAttack(b,u,id,target,{prepare:true});
        if(plan)list.push({target,plan});
      }
    }
  }
  return list;
}
export function enemyAction(b:Battle):Action{
  const enemies=b.units.filter(u=>u.side==='enemy'&&u.hp>0&&(u.main||u.move)).sort((a,z)=>a.id.localeCompare(z.id));
  const u=enemies[0];
  if(!u)return {type:'end'};
  const warning=b.warning;
  if(u.main&&warning?.source===u.id&&warning.due<=b.round&&
      planAttack(b,u,warning.weapon,warning.target,{fixed:warning.cells})){
    return {type:'attack',id:u.id,weapon:warning.weapon,target:warning.target};
  }
  const armored=(modelFor(u.model).defense??0)>30;
  let best:{score:number;action:Action}|undefined;
  const offer=(score:number,action:Action)=>{if(!best||score>best.score)best={score,action};};
  const preferredFacility=(v:Unit)=>u.priorityFacility!==undefined?v.id===u.priorityFacility:!!u.priority;
  const weight=(v:Unit)=>v.model==='transport'?(preferredFacility(v)?2:0.35):v.model==='facility'?(preferredFacility(v)?2:0.35):1;
  const targets=opposed(b,u).filter(v=>controllableUnit(v)||preferredFacility(v)).flatMap(v=>cellsOf(v));
  const repairTargets=u.model==='R07'?b.units.filter(ally=>ally!==u&&ally.side===u.side&&ally.hp>0&&
    ally.hp<ally.maxHp&&modelFor(ally.model).group==='ロボット'&&cellsOf(ally).some(cell=>cell.layer==='ground')):[];
  const repairGap=(v:Unit)=>Math.min(...cellsOf(v).flatMap(c=>repairTargets.flatMap(target=>cellsOf(target).map(t=>distance(c.at,t.at)))));
  const gap=(v:Unit)=>Math.min(...cellsOf(v).flatMap(c=>targets.map(t=>distance(c.at,t.at))));
  const advancesToLine=battleMission(b).defenseLine?.target===u.id;
  const southernEdge=(pose:Pose)=>Math.max(...cellsOf({...u,...pose})
    .filter(cell=>cell.layer==='ground').map(cell=>cell.at[1]));
  if(advancesToLine){
    const edge=southernEdge(u);
    let progress=0, lowestCost=Infinity, advance:Pose|undefined;
    for(const path of paths(b,u).values()){
      const end=path.at(-1)!;
      const predicted=predictMove(b,u,path);
      const gained=predicted.hp>0?southernEdge({...end,...predicted})-edge:0;
      if(gained>0&&(gained>progress||gained===progress&&end.cost<lowestCost)){
        progress=gained;lowestCost=end.cost;advance=end;
      }
    }
    if(advance)return {type:'move',id:u.id,pose:{at:advance.at,facing:advance.facing,flightLayer:advance.flightLayer}};
  }
  type MoveAction = Extract<Action,{type:'move'}>;
  const attacks=(s:Battle,v:Unit,m?:MoveAction,cost=0)=>{
    for(const id of v.weapons)for(const {target,plan} of legalTargets(s,v,id)){
      let score=0;
      for(const hit of plan.hits){
        const defender=b.units.find(v=>v.id===hit.id)!;
        score+=(Math.min(hit.damage,defender.hp)+(hit.damage>=defender.hp?55:0))*weight(defender);
        if(u.model==='K27'&&defender.model!=='facility'){
          // Favor fragile targets among legal strikes, including projected positions.
          score+=Math.max(0,30-defender.hp/10);
        }
        if(u.model==='resistStriker'&&hit.layer==='air'){
          score+=20;
          if(plan.weapon.status==='chill'&&!defender.chill)score+=25;
          if(defender.weapons.some(id=>!!weaponFor(defender.model,id).kind))score+=15;
        }
        if(u.model==='R06'&&plan.weapon.electronicEffect&&defender.model!=='facility'&&!isInfantry(defender.model)){
          const vulnerable=plan.weapon.electronicEffect==='stop'?
            (defender.electronicStop?.immuneThrough??0)<b.round:!(defender.disruptionThrough&&defender.disruptionThrough>=b.round+1);
          if(vulnerable)score+=defender.weapons.some(key=>weaponFor(defender.model,key).kind)?36:24;
        }
        if((u.model==='R03'||u.model==='bioJaguar')&&defender.model!=='facility'){
          const backline=defender.weapons.some(id=>{
            const weapon=weaponFor(defender.model,id);
            return !!weapon.kind||weapon.range[0]>=3;
          });
          if(backline)score+=15;
          if(modelFor(defender.model).facing&&!hit.front)score+=12;
        }
      }
      if(plan.barrierGroup)score+=plan.barrierGroup.reduction*1.25-(plan.barrierGroup.reduction===0?35:0);
      if(plan.command)score+=plan.command.ready>=2?110+plan.command.ready*15:plan.command.ready?20:-35;
      if(plan.repairGroup) score+=plan.repairGroup.reduce((sum,e)=>sum+e.amount,0);
      if(plan.support){
        const ally=b.units.find(target=>target.id===plan.support?.id)!;
        score+=plan.support.amount*(ally.hp*2<ally.maxHp?1.5:1);
        if(ally.model==='R15'||ally.model==='R06')score+=15;
      }
      if(id==='mucusSpread')score+=12*plan.hits.filter(hit=>{
        const defender=b.units.find(unit=>unit.id===hit.id)!;
        return hit.damage<defender.hp&&(defender.bound?.immuneThrough??0)<b.round;
      }).length;
      // An attack now is more reliable than damage telegraphed for the next round.
      if(u.model==='K28'){
        if(id==='balflareFlame'&&plan.hits.length>1)score+=35;
        if(gap(v)<2)score-=20;
      }
      if(u.model==='K14'||u.model==='K15'){
        if(id==='skyraDive'||id==='wingBlade')score+=8;
      }
      if(u.model==='K16'&&id==='aerosBomb'&&plan.hits.length>=2)score+=25;
      if(id==='airMedullaCold'&&plan.hits.length>=2)score+=25;
      if(plan.flightBlock)score+=24;
      if(u.model==='B01'&&plan.weapon.operation==='biological'&&reducedElectronicStop(u,b.round))score+=30;
      if(u.model==='R20'){
        const phase=omnicronPhase(u);
        if(phase===1&&id==='omniEmp')score+=18*plan.hits.length;
        if(phase===2&&!m&&plan.weapon.range[0]>=2)score+=20;
        if(phase===3&&(id==='omniBurst'||id==='omniFocus'))score+=30;
      }
      if(plan.weapon.telegraph)score=score*0.65+25;
      if(u.model==='K22'){
        if(id==='zelganosCollapse'&&plan.hits.length>=2)score+=30;
        if(id==='zelganosRush'&&plan.hits.length)score+=12;
      }
      offer(score+30-cost,m??{type:'attack',id:u.id,weapon:id,target});
    }
  };
  if(u.main)attacks(b,u);
  const blockage=(at:Cell)=>vector.filter(offset=>{
    const cell=add(at,offset);
    return !inside(cell,b.size)||b.terrain[cell[1]*b.size+cell[0]]==='building';
  }).length;
  const currentBlockage=u.model==='valneck'?blockage(u.at):0;
  for(const path of paths(b,u).values()){
    const last=path.at(-1)!,pose={at:last.at,facing:last.facing,flightLayer:last.flightLayer},action={type:'move',id:u.id,pose} as const;
    const {board,moved:fake}=projectedPosition(b,u,path);
    const remaining=gap(fake);
    const forward=u.facing!==pose.facing&&modelFor(u.model).facing&&targets.some(t=>{
      const [dx,dy]=vector[pose.facing];return (t.at[0]-pose.at[0])*dx+(t.at[1]-pose.at[1])*dy>0;
    })?0.4:0;
    const safe=b.difficulty==='normal'||armored?predictMove(b,u,path):{hp:u.hp,at:pose.at};
    if(!safe.hp)continue;
    const danger=u.hp-safe.hp;
    const cost=last.cost/10+danger/4;
    const obstruction=u.model==='valneck'?2*(blockage(pose.at)-currentBlockage):0;
    const rangePenalty=(distance:number)=>Math.max(0,4-distance,distance-8);
    const approach=u.model==='K28'?Math.max(0,gap(u)-3)-Math.max(0,remaining-3):
      u.model==='R05'&&targets.length?rangePenalty(gap(u))-rangePenalty(remaining):
      repairTargets.length?repairGap(u)-repairGap(fake):gap(u)-remaining;
    offer(approach*5+forward+obstruction-cost,action);
    if(u.main&&same(safe.at,pose.at)){
      attacks(board,fake,action,cost);
    }
  }
  if(armored&&u.main&&(u.model!=='R17'||(u.attacksLeft??1)===1)){
    const defended={...b,units:b.units.map(v=>v===u?{...v,guarding:true}:v)};
    const exposure=(board:Battle,attacker:Unit)=>Math.max(0,...attacker.weapons.flatMap(id=>
      legalTargets(board,attacker,id).filter(({plan})=>!plan.weapon.telegraph)
        .map(({plan})=>plan.hits.find(hit=>hit.id===u.id)?.damage??0)));
    let damage=0,guarded=0;
    for(const enemy of opposed(b,u)){
      const attacker={...enemy,main:true,moved:0,usedMovement:false};
      damage+=exposure(b,attacker);
      guarded+=exposure(defended,attacker);
    }
    const prevented=Math.min(u.hp,damage)-Math.min(u.hp,guarded);
    if(prevented>0)offer(prevented+(damage>=u.hp?30:0),{type:'guard',id:u.id});
  }
  if(u.model==='spinos'&&u.main&&gap(u)<=5&&canArm(b,u,'spinosSpines'))
    offer(12,{type:'watch',id:u.id,weapon:'spinosSpines'});
  if(best&&best.score>0)return best.action;
  if(u.main&&(u.model==='R01'||u.model==='R02'||u.model==='R04'||(u.model==='resistStriker'&&targets.some(cell=>cell.layer==='air')))){
    const weapon=u.weapons.find(id=>weaponFor(u.model,id).overwatch&&canArm(b,u,id));
    if(weapon)return {type:'watch',id:u.id,weapon};
  }
  return {type:u.main&&(u.model!=='R17'||(u.attacksLeft??1)===1)?'guard':'wait',id:u.id};
}

function projectedPosition(b:Battle,u:Unit,path:Step[]):{board:Battle; moved:Unit}{
  const last=path.at(-1)!;
  const moved:Unit={...u,at:last.at,facing:last.facing,flightLayer:last.flightLayer,usedMovement:true,moved:path.reduce((total,step,index)=>total+distance(path[index-1]?.at??u.at,step.at),0)};
  const layer=modelFor(u.model).layer,startingLayer=u.flightLayer??layer;
  delete moved.turnedInPlace;
  if(moved.moved===0&&moved.facing!==u.facing&&path.every(step=>(step.flightLayer??layer)===startingLayer))moved.turnedInPlace=true;
  if(u.model==='scoutCar')moved.scoutDistance=distance(u.at,last.at);
  const terrain=[...b.terrain];
  for(const step of path)for(const [x,y] of step.destroyed)terrain[y*b.size+x]='rubble';
  return {board:{...b,terrain,units:b.units.map(v=>v===u?moved:v)},moved};
}

function gap(a:Unit,b:Unit){
  return Math.min(...cellsOf(a).flatMap(x=>cellsOf(b).map(y=>distance(x.at,y.at))));
}

function regenerationRate(b:Battle,u:Unit){
  return u.model==='B02'?(u.chimeraMode?.biological&&u.parts.regenOrgan?5:0):
    u.model==='B03'?(u.parts.regeneration?(nexaComplement(b,u)?4:2):0):
    u.model==='B04'?(u.parts.regenOrgan?(genesionFormOf(u)?.regeneration??0)+genesionEvolutionBonus(u,'regeneration',2,3):0):
    (modelFor(u.model).regeneration??0)*((u.model==='B01'||u.model==='bioJaguar')&&reducedElectronicStop(u,b.round) ? .5 : 1);
}

// Score only effects that can apply to a surviving enemy. Preventing a dangerous enemy
// turn or regeneration can matter more than chip damage, but immunity or a redundant
// application must never get the same bonus.
function controlValue(b:Battle,plan:Plan,v:Unit,damage:number,guard:Unit|undefined,focus:Unit|undefined){
  if(damage<=0||damage>=v.hp)return 0;
  const w=plan.weapon,m=modelFor(v.model),move=movement(v,b.round);
  let value=0;
  const machine=usesFusionElectronics(v)||m.group==='ロボット';
  const stop=machine&&w.electronicEffect==='stop'&&(v.electronicStop?.immuneThrough??0)<b.round;
  const disruption=machine&&w.electronicEffect==='disruption'&&(v.disruptionThrough??0)<b.round;
  const freeze=(w.status==='bound'||w.freeze)&&(v.bound?.immuneThrough??0)<b.round;
  const chill=w.status==='chill'&&(v.chill?.through??0)<b.round&&!(v.bound?.frozen&&v.bound.through>=b.round);
  if(stop||disruption||freeze||chill){
    const living=guard?[guard,...playerUnits(b)]:playerUnits(b);
    const threats=v.weapons.filter(id=>canArm(b,v,id)).map(id=>weaponFor(v.model,id)).filter(w=>!w.kind&&!w.telegraph);
    const coverage=threats.some(w=>living.some(ally=>cellsOf(ally).some(c=>w.layers.includes(c.layer))&&gap(v,ally)<=w.range[1]+move));
    const firing=threats.some(w=>living.some(ally=>cellsOf(ally).some(c=>w.layers.includes(c.layer))&&gap(v,ally)<=w.range[1]));
    const pressure=coverage?1:.22;
    if(stop)value+=Math.min(210,v.atk)*(stopResistance(v)==='standard' ? .82 : .31)*pressure;
    if(disruption)value+=Math.min(180,v.atk)*.23*pressure;
    if(freeze||chill)value+=Math.min(move,freeze?7:2)*(firing?3:7)*pressure*(freeze&&largeBound(v)?.65:1);
    if(guard&&(freeze||chill)&&gap(v,guard)<=move+3)value+=freeze?20:8;
  }
  if(w.suppressionRounds&&canSuppressRecovery(v)&&!v.regenerationSuppressed){
    const healing=Math.min(v.maxHp-v.hp+damage,Math.floor(v.maxHp*regenerationRate(b,v)/100));
    value+=Math.min(135,healing*.75*(v.burn?.remaining ? .5 : 1)*Math.min(2,w.suppressionRounds));
  }
  if(w.status==='armorBreak'&&!v.armorBreak&&!v.shellBreak&&m.group!=='怪獣'&&v.model!=='facility')
    value+=Math.min(35,m.def*.5)*(focus===v?1.25:1);
  if(w.status==='shellBreak'&&!v.shellBreak&&m.def>0&&!['R20','R17','B01','bioJaguar','shieldron','R19','airMedulla','bioPillar','cyberWyvern'].includes(v.model))value+=m.def*.65;
  return value;
}

function flightBlockValue(b:Battle,plan:Plan){
  const target=b.units.find(v=>v.id===plan.flightBlock?.id);
  if(!target||(target.flightLayer??modelFor(target.model).layer)==='air')return 0; // Blocking does not force a landing.
  const disadvantages=playerUnits(b).filter(ally=>gap(ally,target)<=movement(ally,b.round)+5&&
    ally.weapons.some(id=>!weaponFor(ally.model,id).kind&&weaponFor(ally.model,id).layers.includes('ground')&&canArm(b,ally,id))&&
    !ally.weapons.some(id=>!weaponFor(ally.model,id).kind&&weaponFor(ally.model,id).layers.includes('air')&&canArm(b,ally,id)));
  return Math.min(64,disadvantages.length*16);
}

// Preserve the separately distributed three-stage prototype's recorded balance.
const roleAwareAuto=(b:Battle)=>/^M[0-9]{2}$/.test(b.mission);

function roleAttackValue(b:Battle,u:Unit,plan:Plan,focus:Unit|undefined,guard:Unit|undefined){
  if(plan.command)return scoreCommand(b,u,plan);
  if(plan.flightBlock)return roleAwareAuto(b)?flightBlockValue(b,plan):24;
  if(plan.barrierGroup)return plan.barrierGroup.reduction;
  if(plan.tactic?.kind==='barrier'){
    const ally=b.units.find(v=>v.id===plan.tactic!.id);
    return ally?forecastBarrierReduction(b,u,ally,plan.tactic.bonus):0;
  }
  if(plan.construct)return 0; // Scored as a four-cell support action by normalAutoAction.
  const support=plan.support;
  if(support){
    const target=b.units.find(v=>v.id===support.id)!;
    const helpsFocus=focus&&target.weapons.some(id=>!weaponFor(target.model,id).kind&&
      cellsOf(focus).some(c=>weaponFor(target.model,id).layers.includes(c.layer)&&gap(target,focus)<=weaponFor(target.model,id).range[1]+movement(target,b.round)));
    if(!roleAwareAuto(b))return support.amount*(support.ammo?32:1.2)*(helpsFocus||guard===target?1.4:1);
    if(support.ammo){
      const restored=weaponFor(target.model,support.ammo);
      const usable=opposed(b,u).some(foe=>cellsOf(foe).some(c=>restored.layers.includes(c.layer))&&
        gap(target,foe)<=restored.range[1]+movement(target,b.round)+2);
      const empty=(target.ammo[support.ammo]??0)===0;
      return support.amount*(usable?(empty?50:28):8)*(helpsFocus||guard===target?1.4:1);
    }
    return support.amount*(target.hp<=target.maxHp*.4?1.4:1.05)*(guard===target?1.35:1);
  }
  let total=0;
  for(const hit of plan.hits){
    const target=b.units.find(v=>v.id===hit.id)!;
    const model=modelFor(target.model),w=plan.weapon;
    let score=Math.min(target.hp,hit.damage)+(hit.damage>=target.hp?38:0);
    if(plan.suppression&&hit.damage<target.hp)score+=Math.max(0,plan.suppression-(target.suppression?.percent??0))*model.atk/100;
    if(roleAwareAuto(b))score+=controlValue(b,plan,target,hit.damage,guard,focus);
    else{
      if(w.status==='shellBreak'&&!target.shellBreak)score+=model.def;
      if(w.status==='chill'&&!target.chill&&target.hp>hit.damage)score+=model.move*3;
    }
    if(w.status==='burn'&&target.hp>hit.damage)score+=Math.min(target.hp-hit.damage,Math.floor(target.maxHp*(model.size===1?5:model.size==='long'?4:model.size===2?3:2)/100)*Math.max(0,3-(target.burn?.remaining??0)));

    for(const [id,amount] of Object.entries(hit.parts)){
      const left=target.parts[id]??0;
      score+=Math.min(left,amount)*(u.model==='sniper'?0.65:0.3)+(amount>=left&&left>0?38:0);
    }
    if(u.model==='aa'&&hit.layer==='air')score*=1.35;
    if(['infantry','apc'].includes(u.model)&&model.size===1)score*=1.14;
    if(['tank','heavy'].includes(u.model)&&model.def>=20&&w.attribute==='shell')score*=1.2;
    if(['heavyArt','lightArt'].includes(u.model)&&model.size!==1)score*=1.12;
    if(b.mission==='MVP03'&&target.model==='K21')score*=1.12;
    if(guard&&gap(guard,target)<=3)score*=1.3;
    if(focus===target)score*=2;
    total+=score;
  }
  return total-(plan.weapon.uses===undefined?0:4);
}

function localThreat(b:Battle,u:Unit,enemies:Unit[]){
  const cells=cellsOf(u);
  let threat=0;
  for(const enemy of enemies){
    let strongest=0;
    const range=gap(enemy,u);
    for(const id of enemy.weapons){
      const w=weaponFor(enemy.model,id);
      if(w.kind||w.telegraph||!canArm(b,enemy,id)||range>w.range[1]+1)continue;
      // Use the legal attack forecast against the prospective position.
      for(const c of cells){
        const hit=planAttack(b,enemy,id,c)?.hits.find(h=>h.id===u.id);
        if(hit)strongest=Math.max(strongest,hit.damage);
      }
    }
    threat+=strongest;
  }
  if(b.warning&&cells.some(c=>b.warning?.cells.some(at=>same(at,c.at))))threat+=u.maxHp*1.2;
  return threat;
}

// Value a fort by the ground units it could protect, not only the unit at its anchor.
const groundCells=(u:Unit)=>cellsOf(u).filter(c=>c.layer==='ground');
const fortMoveRadius=2;
function fortCover(b:Battle,u:Unit){
  const cells=groundCells(u);
  if(!cells.length||!b.fortifications)return 0;
  return cells.reduce((sum,{at,layer})=>{
    const fort=fortificationAt(b,u,at,layer);
    if(!fort)return sum;
    const {hp,maxHp}=fortificationDurability(fort);
    return sum+fort.percent*Math.min(1,hp/Math.max(1,maxHp*.3));
  },0)/cells.length;
}

function forecastFortifications(b:Battle,enemies:Unit[]){
  // A nearby enemy that can threaten the ground next turn makes forward cover useful
  // even before its current shot is legal. This also rules out wasting ammo on air-only fights.
  const groundThreats=enemies.flatMap(enemy=>{
    const ranges=enemy.weapons.filter(id=>{
      const w=weaponFor(enemy.model,id);
      return !w.kind&&w.layers.includes('ground')&&canArm(b,enemy,id);
    }).map(id=>weaponFor(enemy.model,id).range[1]);
    return ranges.length?[{cells:cellsOf(enemy),reach:Math.max(...ranges)+2}]:[];
  });
  const threatenedArea=(cells:Cell[])=>groundThreats.some(e=>cells.some(at=>e.cells.some(c=>distance(at,c.at)<=e.reach)));
  const existing=Object.entries(b.fortifications??{}).flatMap(([key,fort])=>{
    if(fort.side!=='player')return [];
    const {hp,maxHp}=fortificationDurability(fort);
    return hp>=maxHp*.3?[fortificationCells(key.split(',').map(Number) as Cell,fort.size??1)]:[];
  });
  const allies=playerUnits(b).filter(v=>groundCells(v).length>0);
  return {threatenedArea,existing,allies};
}

function constructionValue(b:Battle,engineer:Unit,plan:Plan,enemies:Unit[],context:ReturnType<typeof forecastFortifications>,
  threats:Map<Unit,number>){
  const fort=plan.construct;
  if(!fort||!context.threatenedArea(plan.area))return 0;
  let value=0;
  for(const v of context.allies){
    const unit=v.id===engineer.id?engineer:v;
    const marks=groundCells(unit);
    const inside=marks.filter(c=>plan.area.some(at=>same(at,c.at))).length;
    const near=marks.some(c=>plan.area.some(at=>distance(at,c.at)<=fortMoveRadius));
    if(!near)continue;
    const currentCover=fortCover(b,unit);
    const existingNear=context.existing.some(area=>marks.some(c=>area.some(at=>distance(at,c.at)<=fortMoveRadius)));
    if(inside){
      let threat=threats.get(unit);
      if(threat===undefined){threat=localThreat(b,unit,enemies);threats.set(unit,threat);}
      value+=(threat>0?12+Math.min(threat,unit.hp)*.55:14)*inside/marks.length*(1-currentCover/40);
    }else if(!existingNear&&unit.automatic&&unit.move){
      value+=7;
    }
  }
  // A pack of units benefits more than an empty square or a second fort serving the same unit.
  return Math.max(0,Math.min(85,value*fort.percent/30)-8);
}

/** Select one legal action; forecast privately without modifying the battle or save. */
export function autoAction(b:Battle):Action{
  if(!b.automation||b.side!=='player'||b.result||!b.warning||b.warning.due>b.round)return normalAutoAction(b);
  const plan=dueEnemyWarning(b);
  const candidates=(plan?.hits??[]).flatMap(hit=>{
    const u=b.units.find(v=>v.id===hit.id&&v.automatic&&v.move&&controllableUnit(v));
    return u&&hit.damage>=seriousDamage(u)?warningEscapes(b,u,hit.damage):[];
  });
  if(!candidates.length)return normalAutoAction(b);
  const atRisk=new Set(candidates.map(c=>c.action.id));
  const nominal=normalAutoAction(b);
  // Preserve an existing safe attack-and-move sequence (or a victory that cancels the shot).
  let forecast=b;
  const budget=2*playerUnits(b).length+1;
  for(let i=0;i<budget&&forecast.automation&&forecast.side==='player'&&!forecast.result;i++){
    const next=act(forecast,command(forecast,i===0?nominal:normalAutoAction(forecast)));
    if(!next)break;
    forecast=next;
  }
  if(forecast.result==='win'||forecast.stage!==b.stage)return nominal;
  if(!forecast.automation&&!forecast.result){
    const harm=new Map(dueEnemyWarning(forecast)?.hits.map(h=>[h.id,h.damage]));
    if([...atRisk].every(id=>{
      const u=forecast.units.find(v=>v.id===id);
      return !!u?.hp&&(harm.get(id)??0)<seriousDamage(u);
    }))return nominal;
  }
  return candidates.sort((a,z)=>z.score-a.score)[0]!.action;
}

// Keep dedicated support in range of allies who can contribute, without chasing a boss
// alone. This goal matters when there is no legal support action at the current tile yet.
function supportPositions(b:Battle,u:Unit,allies:Unit[],enemies:Unit[],gear:ReturnType<typeof weaponFor>[]){
  const needs:{unit:Unit;range:number;priority:number}[]=[];
  if(!gear.length)return needs;
  for(const ally of allies){
    if(ally.id===u.id)continue;
    const layers=cellsOf(ally).map(c=>c.layer);
    const reaches=gear.filter(w=>w.layers.some(l=>layers.includes(l)));
    const canFight=enemies.some(foe=>gap(ally,foe)<=8&&ally.weapons.some(key=>{
      const shot=weaponFor(ally.model,key);
      return !shot.kind&&canArm(b,ally,key)&&cellsOf(foe).some(cell=>shot.layers.includes(cell.layer));
    }));
    for(const w of reaches){
      const urgent=ally.hp<ally.maxHp*.45;
      const repair=(w.kind==='repair'&&!isInfantry(ally.model)&&(ally.model!=='facility'||w.facility)||
        w.kind==='medic'&&isInfantry(ally.model))&&ally.hp<ally.maxHp;
      const needsAmmo=w.kind==='supply'&&Object.keys(ally.capacity).some(id=>resupplyAmount(u,w,ally,id)>0);
      const supportCombat=canFight&&(['command','barrier','analysis','repair','medic','supply'].includes(w.kind??''))&&
        !['facility','transport'].includes(ally.model);
      if(repair||needsAmmo||supportCombat)needs.push({unit:ally,range:w.kind==='analysis'?3:w.range[1],
        priority:repair&&urgent?4:repair||needsAmmo?2:0});
    }
  }
  return needs;
}

function analysisOpportunity(b:Battle,u:Unit,plan:Plan,allies:Unit[],allowAuto:boolean,cache:Map<string,number>){
  const effect=plan.tactic;
  if(effect?.kind!=='analysis')return 0;
  const victim=b.units.find(v=>v.id===effect.id);
  if(!victim)return 0;
  const established=Math.max(0,...Object.entries(victim.analysis??{}).filter(([id,a])=>
    a.part===effect.part&&allies.some(v=>v.id===id&&v.hp>0)).map(([,a])=>a.bonus));
  if(established>=effect.bonus)return 0;
  const key=[u.id,victim.id,effect.part??'',allowAuto].join(':');
  let impact=cache.get(key);
  if(impact===undefined){
    const cells=cellsOf(victim);
    const partners=allies.filter(v=>v.id!==u.id&&v.main&&(allowAuto||!v.automatic))
      .sort((a,z)=>gap(a,victim)-gap(z,victim)||a.id.localeCompare(z.id)).slice(0,4);
    impact=0;
    for(const actor of partners)for(const id of actor.weapons){
      const w=weaponFor(actor.model,id);
      if(w.kind||w.telegraph||!canArm(b,actor,id))continue;
      for(const cell of cells)if(w.layers.includes(cell.layer)){
        const hit=planAttack(b,actor,id,cell)?.hits.find(h=>h.id===victim.id);
        if(hit&&hit.damage<victim.hp)
          impact=Math.max(impact,effect.part?Math.min(victim.parts[effect.part]??0,hit.parts[effect.part]??0):hit.damage);
      }
    }
    cache.set(key,impact);
  }
  return Math.min(22,impact*(effect.bonus-established)/120);
}

function watchValue(b:Battle,u:Unit,enemies:Unit[],id:string){
  const w=weaponFor(u.model,id);
  if(!w.overwatch||!canArm(b,u,id))return 0;
  const candidates=enemies.filter(v=>gap(u,v)<=w.range[1]+3&&
    !electronicallyStopped(b,v)&&cellsOf(v).some(c=>w.layers.includes(c.layer)))
    .sort((a,z)=>gap(u,a)-gap(u,z)||a.id.localeCompare(z.id)).slice(0,3);
  let best=0;
  for(const foe of candidates){
    const attacker={...foe,move:true,main:true,moved:0,usedMovement:false};
    if(movement(attacker,b.round)<=0||attacker.bound&&attacker.bound.through>=b.round&&!largeBound(attacker))continue;
    const now=gap(u,foe);
    // No assumptions about incoming fire from an idle enemy already in engagement range.
    const alreadyHasShot=attacker.weapons.some(key=>{
      const shot=weaponFor(foe.model,key);
      return !shot.kind&&!shot.telegraph&&cellsOf(u).some(c=>planAttack(b,attacker,key,c)?.hits.some(h=>h.id===u.id));
    });
    if(alreadyHasShot)continue;
    const short=[...paths(b,attacker,Math.min(3,movement(attacker,b.round))).values()]
      .filter(path=>gap(u,{...attacker,...path.at(-1)!})<now)
      .sort((a,z)=>gap(u,{...attacker,...a.at(-1)!})-gap(u,{...attacker,...z.at(-1)!})).slice(0,5);
    for(const path of short){
      const {board,moved}=projectedPosition(b,attacker,path);
      // The projected attacker is a copy; install it under the same id for reaction forecasting.
      board.units=board.units.map(v=>v.id===moved.id?moved:v);
      const shot=Math.max(0,...cellsOf(moved).map(c=>planAttack(board,u,id,c,{reaction:true})?.hits.find(h=>h.id===foe.id)?.damage??0));
      best=Math.max(best,Math.min(36,Math.min(foe.hp,shot)*.16)+(shot>=foe.hp?8:0));
    }
  }
  return best;
}

function normalAutoAction(b:Battle):Action{
  if(!b.automation||b.side!=='player'||b.result)return {type:'end'};
  const ready=playerUnits(b).filter(u=>u.automatic&&(u.main||u.move)).sort((a,z)=>a.id.localeCompare(z.id));
  if(!ready.length)return {type:'end'};
  const enemies=b.units.filter(u=>u.side==='enemy'&&u.hp>0);
  const fortContext=(b.fortifications||ready.some(u=>u.main&&u.weapons.some(id=>weaponFor(u.model,id).kind==='fortify'&&canArm(b,u,id))))
    ?forecastFortifications(b,enemies):undefined;
  const fortThreats=new Map<Unit,number>();
  const roleAware=roleAwareAuto(b);
  const alliesOnMap=playerUnits(b);
  const analysisCache=new Map<string,number>();
  let result:Action={type:'wait',id:ready[0]!.id},best=0,orderedShot=false;
  const offer=(score:number,action:Action,priority=false)=>{
    if(score>best){best=score;result=action;orderedShot=priority;}
  };
  for(const u of ready){
    const order=u.order, target=order&&(order.kind==='focus'||order.kind==='guard')?b.units.find(v=>v.id===order.target&&v.hp>0):undefined;
    const guardPoint=order?.kind==='guardPoint'?order.at:undefined;
    const focus=order?.kind==='focus'?target:undefined,guard=order?.kind==='guard'?target:undefined;
    const protect=guard??((b.mission==='MVP02'||b.mission==='M02')?b.units.find(v=>v.model==='facility'&&v.hp>0):undefined);
    const offensive=u.weapons.filter(id=>!weaponFor(u.model,id).kind&&canArm(b,u,id));
    const opponents=enemies.filter(v=>offensive.some(id=>cellsOf(v).some(c=>weaponFor(u.model,id).layers.includes(c.layer))));
    const primary=focus&&opponents.includes(focus)?[focus]:opponents;
    const supportWeapons=u.weapons.filter(id=>canArm(b,u,id)).map(id=>weaponFor(u.model,id)).filter(w=>w.kind);
    const supportGoals=roleAware?supportPositions(b,u,protect&&!controllableUnit(protect)?[...alliesOnMap,protect]:alliesOnMap,enemies,supportWeapons):[];
    const guardObjective=guard&&!controllableUnit(guard);
    const guardRoute=new Set(guard?.model==='transport'?(battleMission(b).escort?.route
      .slice((guard.escortIndex??0)+1,(guard.escortIndex??0)+1+movement(guard,b.round))
      .flatMap(pose=>groundCells({...guard,...pose}).map(c=>String(c.at)))??[]):[]);
    const onGuardRoute=(v:Unit)=>groundCells(v).some(c=>guardRoute.has(String(c.at)));
    const supportKinds=supportWeapons.map(w=>w.kind);
    const legacyAllies=roleAware?[]:alliesOnMap.filter(v=>v.id!==u.id&&(
      v.hp<v.maxHp&&(supportKinds.includes('repair')&&!isInfantry(v.model)||supportKinds.includes('medic')&&isInfantry(v.model))||
      supportWeapons.some(w=>w.kind==='supply'&&Object.keys(v.capacity).some(id=>resupplyAmount(u,w,v,id)>0))
    ));
    const legacyAnalysis=!roleAware&&supportKinds.includes('analysis')?enemies.filter(v=>Object.values(v.parts).some(hp=>hp>0)):[];
    const legacyGoals=guard?[guard]:primary.length?primary:legacyAllies.length?legacyAllies:legacyAnalysis;
    if(!roleAware&&!guard&&!primary.length&&supportKinds.includes('repair')&&protect&&protect.hp<protect.maxHp)legacyGoals.push(protect);
    const legacyDesired=guard?3:offensive.length?Math.max(...offensive.map(id=>magazineWeapon(u,id,weaponFor(u.model,id)).range[1])):
      legacyAnalysis.length&&!legacyAllies.length?Math.max(...supportWeapons.filter(w=>w.kind==='analysis').map(w=>w.range[1])):2;
    const highestNeed=Math.max(0,...supportGoals.map(g=>g.priority));
    const usefulAllies=supportGoals.filter(g=>g.priority===highestNeed);
    const ranges=new Map(primary.map(target=>{
      const occupiedLayers=new Set(cellsOf(target).map(c=>c.layer));
      const compatible=offensive.map(id=>magazineWeapon(u,id,weaponFor(u.model,id)))
        .filter(w=>w.layers.some(l=>occupiedLayers.has(l)));
      return [target,{min:Math.min(...compatible.map(w=>w.range[0])),max:Math.max(...compatible.map(w=>w.range[1]))}];
    }));
    const pointDistance=(pose:Pose)=>guardPoint?Math.max(0,Math.min(...cellsOf({...u,...pose}).map(c=>distance(c.at,guardPoint)))-guardPointRadius):0;
    const distanceScore=(v:Unit)=>{
      if(guardPoint)return pointDistance(v);
      if(!roleAware){
        if(!legacyGoals.length)return 0;
        const d=Math.min(...legacyGoals.map(g=>gap(v,g)));
        return Math.max(0,d-legacyDesired)+(guard?0:d*.25);
      }
      if(guard)return Math.max(0,gap(v,guard)-3);
      if(usefulAllies.length&&(!primary.length||highestNeed>=4))
        return Math.min(...usefulAllies.map(g=>Math.max(0,gap(v,g.unit)-g.range)));
      if(!primary.length)return 0;
      return Math.min(...primary.map(g=>{
        const d=gap(v,g),range=ranges.get(g)!;
        return Math.max(0,d-range.max)+Math.max(0,range.min-d)*1.3+d*.25;
      }));
    };
    const oldThreat=localThreat(b,u,enemies);
    fortThreats.set(u,oldThreat);
    const ownGround=groundCells(u);
    const coverNow=fortCover(b,u);
    const relativeThreat=(next:number,after:Unit)=>Math.min(next,after.hp*1.8)-Math.min(oldThreat,u.hp*1.8);
    const pointEnemies=new Set(guardPoint?enemies.filter(enemy=>cellsOf(enemy).some(c=>distance(c.at,guardPoint)<=guardPointRadius)).map(enemy=>enemy.id):[]);
    const attacks=(board:Battle,v:Unit,step?:Action,cost=0)=>{
      let hasAttack=false;
      let alternative:{action:Action;value:number}|undefined;
      let priority:{action:Action;score:number;rank:number}|undefined;
      for(const id of v.weapons)for(const {target:aim,plan} of legalTargets(board,v,id)){
        const score=plan.construct&&fortContext
          ?constructionValue(board,v,plan,enemies,fortContext,fortThreats)
          :roleAware&&plan.tactic?.kind==='analysis'
            ?analysisOpportunity(b,u,plan,alliesOnMap,!!step,analysisCache)
            :roleAttackValue(board,v,plan,focus,protect);
        const pointPriority=plan.hits.some(hit=>pointEnemies.has(hit.id))?1.25:1;
        const action=step??{type:'attack',id:u.id,weapon:id,target:aim} as const;
        const value=22+score*pointPriority-cost;
        // A legal shot from the current position is a priority, not just a damage bonus.
        // Forecast-only damage is never a guaranteed elimination.
        const rank=step?0:focus&&plan.hits.some(hit=>hit.id===focus.id)?(plan.weapon.telegraph?1:2):
          (!order||order.kind==='free')&&!plan.weapon.telegraph&&plan.hits.some(hit=>{
            const enemy=enemies.find(enemy=>enemy.id===hit.id);
            return !!enemy&&hit.damage>=enemy.hp;
          })?2:0;
        if(rank&&(!priority||rank>priority.rank||rank===priority.rank&&value>priority.score))
          priority={action,score:value,rank};
        if(!rank&&score>0){
          hasAttack=true;
          if(step)offer(value,action);
          else if(!alternative||value>alternative.value)alternative={action,value};
        }
      }
      if(priority)offer(priority.score,priority.action,true);
      else if(alternative)offer(alternative.value,alternative.action);
      return {hasAttack,prioritized:!!priority};
    };
    const stationary=u.main&&u.move&&!guard?offensive.filter(id=>weaponFor(u.model,id).stationary):[];
    const stationaryNow=stationary.some(id=>legalTargets(b,u,id).some(({plan})=>plan.hits.length));
    if(u.main){
      const immediate=attacks(b,u);
      if(immediate.prioritized)continue;
      if(roleAware&&!immediate.hasAttack&&(!guardPoint||pointDistance(u)===0)&&(!guard||gap(u,guard)<=3)){
        for(const id of offensive){
          const value=watchValue(b,u,guardPoint?enemies.filter(v=>pointEnemies.has(v.id)):enemies,id);
          if(value>0)offer(1+value,{type:'watch',id:u.id,weapon:id});
        }
      }
    }else offer(0.1,{type:'wait',id:u.id});
    if(u.main)offer(0.2,{type:'guard',id:u.id});
    const options=paths(b,u),fromPoint=pointDistance(u);
    let detourKey:string|undefined;
    if(guardPoint&&fromPoint>0&&options.size&&!([...options.values()].some(path=>pointDistance(path.at(-1)!)<fromPoint))){
      // A short look-ahead lets a point guard turn or skirt a nearby obstacle, even when its
      // first legal move cannot reduce its straight-line distance to the post yet.
      const budget=movement(u,b.round);
      const extended=[...paths(b,u,budget+4).values()].filter(path=>pointDistance(path.at(-1)!)<fromPoint);
      const route=extended.sort((a,z)=>pointDistance(a.at(-1)!)-pointDistance(z.at(-1)!)||a.at(-1)!.cost-z.at(-1)!.cost)[0];
      const next=route?.filter(step=>step.cost<=budget&&options.has(poseKey(step))).at(-1);
      if(next)detourKey=poseKey(next);
    }
    for(const [key,path] of options){
      const last=path.at(-1)!;
      // Once holding the post, do not pursue enemies along a route leaving its patrol area.
      if(guardPoint&&(fromPoint===0?path.some(step=>pointDistance(step)>0):pointDistance(last)>=fromPoint&&key!==detourKey))continue;
      const {board,moved}=projectedPosition(b,u,path);
      const danger=enemies.some(e=>e.overwatch)?u.hp-predictMove(b,u,path).hp:0;
      if(danger>=u.hp)continue;
      const nextThreat=localThreat(board,moved,enemies);
      const risk=relativeThreat(nextThreat,moved)*(nextThreat>=u.hp?0.9:0.42)+danger*1.2;
      const position=distanceScore(u)-distanceScore(moved);
      const guardSpacing=(guard&&gap(moved,guard)<=1?5:0)
        +(onGuardRoute(moved)?14:0)-(onGuardRoute(u)?14:0);
      const cover=['forest','rubble'].includes(board.terrain[last.at[1]*board.size+last.at[0]]??'')&&['infantry','sniper'].includes(u.model)?2:0;
      const nextGround=groundCells(moved);
      const coverNext=fortCover(board,moved);
      const entering=coverNext>coverNow&&ownGround.some(c=>nextGround.some(n=>distance(c.at,n.at)<=fortMoveRadius&&
        !!fortificationAt(board,moved,n.at,n.layer)));
      const avoidingWarning=!(b.warning&&b.warning.due<=b.round&&cellsOf(moved).some(c=>b.warning?.cells.some(at=>same(at,c.at))));
      // Keep movement goals and attack choices in the same scoring system. Do not
      // lure units into a blast zone, lethal fire, or away from explicit guard orders.
      const fortBonus=!guard&&(!guardPoint||fromPoint===0)&&avoidingWarning&&nextThreat<moved.hp&&
        (entering||coverNext<coverNow)&&fortContext?.threatenedArea((entering?nextGround:ownGround).map(c=>c.at))
        ?(coverNext-coverNow)*.45:0;
      const cost=last.cost*0.6+risk+guardSpacing-cover-fortBonus;
      const step={type:'move',id:u.id,pose:{at:last.at,facing:last.facing,flightLayer:last.flightLayer}} as const;
      offer((u.main||guardPoint||guardObjective?(key===detourKey?Math.max(3,last.cost*.6+1):position*5):0)-cost,step);
      if(u.main)attacks(board,moved,step,cost+3+(guard?distanceScore(moved)*2:0));
      // Only use next-turn firing opportunities as a fallback above idle guard, not over useful actions.
      if(stationary.length&&!stationaryNow&&danger===0&&nextThreat<u.hp*.65){
        const prepared={...moved,usedMovement:false,moved:0};
        const shot=Math.max(0,...stationary.flatMap(id=>legalTargets(board,prepared,id)
          .map(({plan})=>roleAttackValue(board,prepared,plan,focus,protect))));
        if(shot>0)offer(.21+Math.min(.15,shot*.0006)-last.cost*.012-Math.max(0,nextThreat-oldThreat)*.0002,step);
      }
    }
  }
  return orderedShot?result:preferUsefulPreparation(b,ready,result);
}

const seriousDamage=(u:Unit)=>Math.min(u.hp,Math.max(1,Math.ceil(u.maxHp*.3)));

function dueEnemyWarning(b:Battle){
  const w=b.warning;
  if(!w||w.due>b.round)return undefined;
  const src=b.units.find(v=>v.id===w.source&&v.side==='enemy'&&v.hp>0);
  if(!src)return undefined;
  const attacker={...src,main:true,moved:0,usedMovement:false,guarding:false,
    ...(w.weapon==='genesionNova'?{attacksLeft:1}:{})};
  return planAttack(b,attacker,w.weapon,w.target,{fixed:w.cells})??undefined;
}

function warningEscapes(b:Battle,u:Unit,risk:number){
  const candidates:{action:Extract<Action,{type:'move'}>;score:number}[]=[];
  const enemies=opposed(b,u);
  const reactionsPossible=enemies.some(v=>v.overwatch);
  for(const path of paths(b,u).values()){
    const last=path.at(-1)!;
    let {board,moved}=projectedPosition(b,u,path);
    if(reactionsPossible||flightDisabled(moved)){
      board=structuredClone(b);
      moved=board.units.find(v=>v.id===u.id)!;
      move(board,moved,path);
    }
    if(!moved.hp)continue;
    const damage=dueEnemyWarning(board)?.hits.find(h=>h.id===u.id)?.damage??0;
    if(damage>=risk||damage>=moved.hp||moved.hp-damage<=u.hp-risk)continue;
    const withoutWarning={...board};
    delete withoutWarning.warning;
    const threat=localThreat(withoutWarning,moved,opposed(board,moved));
    const score=(risk>=u.hp?10000:0)+Math.min(u.hp,risk)-damage-(u.hp-moved.hp)
      -last.cost*.6-Math.min(moved.hp,threat)*.08+Number(damage===0)*20;
    candidates.push({action:{type:'move',id:u.id,pose:{at:last.at,facing:last.facing,flightLayer:last.flightLayer}},score});
  }
  return candidates;
}

// Command only outranks a planned shot when that same shot materially benefits.
function scoreCommand(b:Battle,u:Unit,p:Plan){
  if(!p.command)return 0;
  if(!p.command.ready)return 0;
  const eligible=p.command.ids.flatMap(id=>{
    const v=b.units.find(x=>x.id===id&&x.hp>0&&x.main);
    if(!v)return [];
    const stronger=Math.max(0,...Object.entries(v.commands??{}).filter(([actor])=>b.units.some(x=>x.id===actor&&x.side===u.side&&x.hp>0)).map(([,power])=>power));
    if(stronger>=p.command!.power)return [];
    const canShoot=v.weapons.some(key=>!weaponFor(v.model,key).kind&&legalTargets(b,v,key).some(a=>a.plan.hits.length>0));
    return canShoot?[p.command!.power-stronger]:[];
  });
  return eligible.reduce((a,n)=>a+n*.6,0);
}
function preferUsefulPreparation(b:Battle,ready:Unit[],action:Action):Action{
  if(action.type!=='attack')return action;
  const shooter=ready.find(v=>v.id===action.id);
  if(!shooter||weaponFor(shooter.model,action.weapon).kind)return action;
  const baseline=planAttack(b,shooter,action.weapon,action.target,{prepare:true});
  if(!baseline?.hits.length)return action;
  const outcome=(plan:Plan)=>plan.hits.reduce((total,h)=>{
    const u=b.units.find(v=>v.id===h.id)!;
    return total+Math.min(u.hp,h.damage)+Number(h.damage>=u.hp)*38+
      Object.entries(h.parts).reduce((total,[id,n])=>{
        const hp=u.parts[id]??0;
        return total+.3*Math.min(hp,n)+Number(hp>0&&n>=hp&&h.damage<u.hp)*38;
      },0);
  },0);
  const base=outcome(baseline);
  let best:Action=action,gain=10;
  for(const u of ready){
    if(!u.main||u.id===shooter.id)continue;
    const prep=u.weapons.filter(id=>['command','analysis'].includes(weaponFor(u.model,id).kind??'')&&canArm(b,u,id));
    if(!prep.length)continue;
    const ownAttack=Math.max(0,...u.weapons.filter(key=>!weaponFor(u.model,key).kind)
      .flatMap(key=>legalTargets(b,u,key).map(({plan})=>outcome(plan))));
    const evaluate=(board:Battle,source:Unit,step?:Action,cost=0)=>{
      for(const id of prep)for(const {target,plan} of legalTargets(board,source,id)){
        if(plan.tactic?.kind==='analysis'){
          const effect=plan.tactic;
          if(!baseline.hits.some(h=>h.id===effect.id&&(effect.part===undefined||!!h.parts[effect.part])))continue;
        }else if(!plan.command?.ids.includes(shooter.id)||!scoreCommand(board,source,plan))continue;
        const cmd:Action={type:'attack',id:u.id,weapon:id,target};
        const after=act(board,command(board,cmd));
        const moved=after?.units.find(v=>v.id===shooter.id);
        const shot=after&&moved?planAttack(after,moved,action.weapon,action.target,{prepare:true}):null;
        const diff=(shot?outcome(shot)-base:0)-cost;
        if(diff>Math.max(gain,plan.tactic||roleAwareAuto(b)?ownAttack:0)){gain=diff;best=step??cmd;}
      }
    };
    evaluate(b,u);
    if(!roleAwareAuto(b)||!u.move||best!==action||ownAttack>base*.20)continue;
    const marks=prep.flatMap(id=>{
      const w=weaponFor(u.model,id);
      const picks=w.kind==='command'?[shooter]:baseline.hits.flatMap(hit=>{
        const foe=b.units.find(v=>v.id===hit.id&&v.hp>hit.damage);
        return foe?[foe]:[];
      });
      return picks.flatMap(v=>cellsOf(v).filter(c=>w.layers.includes(c.layer)).map(c=>({at:c.at,reaches:w.range})));
    });
    if(!marks.length)continue;
    const post=u.order?.kind==='guardPoint'?u.order.at:undefined;
    const toPost=(pose:Pose)=>post?Math.min(...cellsOf({...u,...pose}).map(c=>distance(c.at,post))):0;
    const route=(pose:Pose)=>!post||toPost(pose)<=Math.max(guardPointRadius,toPost(u));
    const fit=(pose:Pose)=>marks.some(({at,reaches})=>cellsOf({...u,...pose}).some(c=>distance(c.at,at)>=reaches[0]&&distance(c.at,at)<=reaches[1]));
    const enemies=opposed(b,u);
    const oldThreat=localThreat(b,u,enemies);
    const options=[...paths(b,u).values()]
      .filter(path=>path.every(route)&&fit(path.at(-1)!))
      .sort((a,z)=>a.at(-1)!.cost-z.at(-1)!.cost).slice(0,6);
    for(const path of options){
      const last=path.at(-1)!;
      const {board,moved}=projectedPosition(b,u,path);
      const guardId=u.order?.kind==='guard'?u.order.target:undefined;
      const guard=b.units.find(v=>v.id===guardId&&v.hp>0);
      if(guard&&gap(moved,guard)>Math.max(3,gap(u,guard)))continue;
      if(enemies.some(v=>v.overwatch)&&predictMove(b,u,path).hp<u.hp)continue;
      const threat=localThreat(board,moved,enemies);
      if(threat>=moved.hp*.75)continue;
      evaluate(board,moved,{type:'move',id:u.id,pose:{at:last.at,facing:last.facing,flightLayer:last.flightLayer}},
        last.cost*.6+Math.max(0,threat-oldThreat)*.25+3);
    }
  }
  return best;
}
