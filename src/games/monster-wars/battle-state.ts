import {campaignBalanceVersionFor,campaignBossScale,campaignEnemyStats,campaignPartBaseHp,earlyEnemyBoostFactors,earlyEnemyBoostFor,type CampaignBalanceVersion} from './campaign-balance';
import { isThreeDifficulty, officialEnemyLevel, officialEnemyScale } from './three-difficulty';
import type { Fortification } from './fortifications';
import { missionFortyStage } from './mission-forty';
import { fusionEntryHpFloor } from './boss-balance';
import { omnicronAttack } from './omnicron';
import { genesionForms } from './genesion-forms';
import type { BattleReport } from './battle-report';
import { weaponFor, modelFor, isBombingWeapon } from './catalog';
import { level, meritRanks, type Campaign, type Stats } from './campaign';
import { cellsInZone, cellsOf, deploymentPositions, dirs, occupied, placement } from './grid';
import { available, directMission, rosterEntryReady, sortieError } from './campaign';
import { enemyScale, recommended, missionFor, missionTerrain } from './missions';
import type { Attribute, Cell, Difficulty, GenesionForm, Layer, Metric, Mission, Placement, Pose, RosterEntry, RulesVersion, Side, Terrain } from './types';

export type Order = {kind:'free'} | {kind:'focus'|'guard'; target:string} | {kind:'guardPoint';at:Cell};
export type Unit = Pose & {
  magazine?:RosterEntry['magazine'];
  suppression?:{percent:10|15; through:number};
  omnicronPhase?:1|2|3;
  omnicronAdaptation?:{attribute:Attribute;until:number}[];
  id:string; model:string; side:Side; hp:number; maxHp:number; atk:number; equipment:string[]; weapons:string[];
  ammo:Record<string,number>; capacity:Record<string,number>; parts:Record<string,number>; partMax:Record<string,number>;
  cooldown:Record<string,number>; flightBlock?:{through:number; immuneThrough:number}; ranks:number[]; shellBreak?:number; armorBreak?:number; bound?:{source:string; through:number; immuneThrough:number; frozen?:true}; regenerationSuppressed?:number; burn?:{source:string; remaining:number}; chill?:{source:string; through:number}; automatic?:boolean; order?:Order; move:boolean; main:boolean; attacksLeft?:number;
  disruptionThrough?:number;
  resistAdaptations?:{attribute:Attribute;until:number}[];
  robotAdaptation?:{attribute:Attribute;until:number};
  titanMode?:{melee:boolean;since:number};
  chimeraMode?:{biological:boolean;since:number};
  electronicStop?:{through:number; immuneThrough:number; reduced?:true};
  creditedSupport?:Partial<Record<'analysis'|'barrier',true>>;
  commands?:Record<string,number>; commandCredits?:string[];
  barriers?:Record<string,number>;
  analysis?:Record<string,{bonus:number;part?:string}>;
  usedOrgans?:string[];
  genesionEvolution?:GenesionEvolution;
  genesionDamage?:{group:GenesionEvolution; amount:number}[];
  genesionAdaptation?:{attribute:Attribute; until:number}[];
  genesionForm?:GenesionForm; equipmentTargets?:NonNullable<RosterEntry['equipmentTargets']>;
  escortIndex?:number;
  carrierRound?:number; carrierSource?:string;
  moved:number; scoutDistance?:number; usedMovement?:boolean; turnedInPlace?:true; discount:boolean; guarding:boolean; overwatch?:string; priority?:boolean; priorityFacility?:string; facilityName?:string; facilityDef?:number;
};
export type Target = { at:Cell; layer:Layer; origin?:Cell; ammo?:string; part?:string; strip?:'left'|'right' };
export type Warning = { source:string; weapon:string; target:Target; cells:Cell[]; due:number; delays:number };
export type BattleEvent =
  | {kind:'attack';source:string;weapon:string;origin:Cell;area:Cell[]; aim:Cell; layer:Layer; sourceLayer:Layer; strikes:number; reaction:boolean}
  | {kind:'damage'|'heal'|'supply';target:string;amount:number;part?:string;at?:Cell;layer?:Layer;broken?:boolean;cause?:'burn'}
  | {kind:'defeat';source:string;target:string;model:string;playerCredit:boolean}
  | {kind:'move';entity:string;from:Cell;to:Cell; facing?:Pose['facing']; forced?:boolean}
  | {kind:'stance';entity:string; stance:'guard'|'watch'}
  | {kind:'status';target:string;status:'shellBreak'|'armorBreak'|'bound'|'freeze'|'regenerationSuppressed'|'burn'|'chill'|'flightBlock'|'electronicStop'|'reducedStop'|'disruption';at:Cell;layer:Layer;cleared?:true}
  | {kind:'terrain-break';at:Cell}
  | {kind:'warning';source:string;weapon:string;area:Cell[];layer:Layer}
  | {kind:'spawn';entity:string};
export type Battle = {
  id:number; mission:string; stage?:1|2; trialStage?:1|2; difficulty:Difficulty; size:number; terrain:Terrain[]; units:Unit[];
  rules?:RulesVersion; growthCurve?:'B'; earlyEnemyBoost?:1; bossBalance?:1; campaignBalance?:CampaignBalanceVersion; automation?:'run'|'end'; round:number; side:Side; revision:number; spawned:string[]; warning?:Warning; result?:'win'|'loss'|'retreat';
  fortifications?:Record<string,Fortification>;
  events?:BattleEvent[]; newBestiary?:string[]; report?:BattleReport; reason?:string; log:string[]; stats:Record<string,Stats>;
};
export const battleMission=(b:Battle)=>b.mission==='M40'?missionFortyStage(b.difficulty,b.stage??1,b.campaignBalance??false):
  missionFor(b.mission,b.rules,b.difficulty,b.campaignBalance??false);
export const controllableUnit=(u:Unit)=>u.model!=='facility'&&u.model!=='transport';
export const playerUnits=(b:Battle)=>b.units.filter(u=>u.side==='player'&&u.hp>0&&controllableUnit(u));
export const opposed=(b:Battle,u:Unit)=>b.units.filter(v=>v.hp>0&&v.side!==u.side);
export const addLog=(b:Battle,message:string)=>{b.log=[...b.log.slice(-79),message];};
export function emit(b:Battle,event:BattleEvent){(b.events??=[]).push(event);}
export function clearIssuedTactic(b:Battle,source:Unit,kind:'analysis'|'barrier'){
  if(source.creditedSupport)delete source.creditedSupport[kind];
  for(const recipient of b.units){
    const effects=kind==='barrier'?recipient.barriers:recipient.analysis;
    if(effects)delete effects[source.id];
  }
}
export function clearIssuedSupport(b:Battle,source:Unit){
  delete source.creditedSupport;
  delete source.commandCredits;
  for(const target of b.units){
    if(target.commands)delete target.commands[source.id];
    if(target.barriers)delete target.barriers[source.id];
    if(target.analysis)delete target.analysis[source.id];
  }
}
export const electronicallyStopped=(b:Battle,u:Unit)=>!u.electronicStop?.reduced&&(u.electronicStop?.through??0)>=b.round;
const reducedStopModels=new Set(['R06','R16','shieldron','resistStriker']);
const highStopModels=new Set(['R20','R17','R18','R19']);
export const usesFusionElectronics=(u:Unit)=>modelFor(u.model).group==='融合';
export const stopResistance=(u:Unit)=>usesFusionElectronics(u)?'fusion':highStopModels.has(u.model)?'high':
  u.equipment.includes('P12')||reducedStopModels.has(u.model)?'reduced':'standard';
export const reducedElectronicStop=(u:Unit,round:number)=>!!u.electronicStop?.reduced&&u.electronicStop.through>=round;
export const electronicMovePenalty=(u:Unit,round:number)=>reducedElectronicStop(u,round)?(u.model==='cyberWyvern'?3:Number(stopResistance(u)==='reduced')):0;
export const disrupted=(u:Unit,round:number)=>(u.disruptionThrough??0)>=round;
export const nexaComplement=(b:Battle,u:Unit)=>!reducedElectronicStop(u,b.round)&&
  !!u.parts.regeneration&&!!u.parts.reactor&&!!u.parts.control;
export const genesionFormOf=(u:Unit)=>u.model==='B04'?genesionForms[u.genesionForm??'bio-dominant']:undefined;
export const genesionEvolutionGroups=['armor','area','regeneration','biological'] as const;
type GenesionEvolution=typeof genesionEvolutionGroups[number];
const evolutionByAttribute:Record<Attribute,GenesionEvolution>={gun:'armor',shell:'armor',blast:'area',impact:'area',
  heat:'regeneration',cold:'regeneration',electric:'biological',beam:'biological'};
const canEvolve=(u:Unit)=>u.model==='B04'&&u.hp>0&&!!u.parts.evolutionCore&&
  u.genesionForm!=='mechanical-rampage'&&u.genesionForm!=='fusion-collapse';
export function recordGenesionDamage(u:Unit,attribute:Attribute,amount:number){
  if(!canEvolve(u)||!amount)return;
  const group=evolutionByAttribute[attribute], previous=u.genesionDamage??[];
  u.genesionDamage=[...previous.filter(entry=>entry.group!==group),
    {group,amount:(previous.find(entry=>entry.group===group)?.amount??0)+amount}];
}
export function beginGenesionEvolution(u:Unit){
  const damage=u.genesionDamage;
  delete u.genesionDamage;
  delete u.genesionEvolution;
  if(!canEvolve(u)||!damage?.length)return;
  u.genesionEvolution=damage.reduce((best,entry)=>entry.amount>=best.amount?entry:best).group;
}
export function genesionEvolutionBonus(u:Unit,group:GenesionEvolution,normal:number,rampage:number){
  return canEvolve(u)&&u.genesionEvolution===group?(u.genesionForm==='bio-rampage'?rampage:normal):0;
}
export function genesionActions(b:Battle,u:Unit){
  const phase=u.genesionForm??'bio-dominant';
  const actions=b.mission==='M40'&&b.stage===2?battleMission(b).bossActions:undefined;
  if(actions)return actions[phase==='bio-dominant'?0:phase==='mechanical-dominant'?1:phase==='fusion-collapse'?3:2];
  if(phase==='bio-dominant')return 1;
  if(phase==='mechanical-dominant')return b.difficulty==='hard'?2:1;
  return b.difficulty==='easy'||phase==='fusion-collapse'?1:2;
}
export function advanceGenesionForm(u:Unit,b?:Battle){
  if(u.model!=='B04'||!u.hp||u.genesionForm&&u.genesionForm!=='bio-dominant'&&u.genesionForm!=='mechanical-dominant')return;
  if(u.hp*100<=u.maxHp*35){
    u.genesionForm=u.parts.evolutionCore?
      (u.parts.adaptationCore?'complete-fusion':'bio-rampage'):
      (u.parts.adaptationCore?'mechanical-rampage':'fusion-collapse');
    if(u.genesionForm==='complete-fusion'&&b?.mission==='M40'&&b.stage===2&&campaignEnemyStats(u,b.difficulty,b.campaignBalance)){
      // Restore the original stats; the new Inferno form also has a minimum entry HP.
      const mission=battleMission(b);
      const [lv,scale]=battleEnemyGrowth(mission,b.difficulty,b.rules);
      const original=campaignEnemy(u,lv,b.difficulty,scale,2,b.growthCurve??'legacy');
      u.hp=Math.max(Math.ceil(u.hp*original.maxHp/u.maxHp),fusionEntryHpFloor(b,u,original.maxHp));
      u.maxHp=original.maxHp;
      u.atk=original.atk;
    }
  }else if(u.hp*100<=u.maxHp*70)u.genesionForm='mechanical-dominant';
}
export function updateGenesionAdaptation(b:Battle,u:Unit,attribute:Attribute){
  if(u.model!=='B04')return;
  const slots=genesionFormOf(u)!.adaptationSlots;
  if(!slots||!u.hp||!u.parts.adaptationCore||reducedElectronicStop(u,b.round)){
    delete u.genesionAdaptation;
    return;
  }
  const previous=u.genesionAdaptation??[];
  const until=b.round+2+Number(b.side==='enemy');
  u.genesionAdaptation=[...previous.filter(e=>e.attribute!==attribute),{attribute,until}].slice(-slots);
}
export function effectiveAttack(b:Battle,u:Unit){
  const form=genesionFormOf(u);
  if(form)return u.atk*form.attack/100;
  if(usesFusionElectronics(u))return u.atk;
  if(u.model==='R20')return u.atk*omnicronAttack(u)*(100-10*Number(reducedElectronicStop(u,b.round))-20*Number(disrupted(u,b.round)))/10000;
  const stop=reducedElectronicStop(u,b.round)?(stopResistance(u)==='high'?90:80):100;
  const disruption=disrupted(u,b.round)?(u.equipment.includes('P12')?90:80):100;
  if(u.model==='R17')return u.atk*(stop+disruption-100)/100*(u.parts.engine===0?0.8:1);
  return u.atk*stop*disruption/10000*(u.model==='R18'&&u.parts.head===0?0.85:1);
}
export function applyElectronicStop(b:Battle,target:Unit){
  const through=b.round+Number(target.side==='player'&&b.side==='enemy');
  if(target.hp<=0||(target.electronicStop?.immuneThrough??0)>=through)return false;
  const reduced=stopResistance(target)!=='standard';
  target.electronicStop={through,immuneThrough:through+1,...(reduced?{reduced:true as const}:{})};
  if(target.model==='B04')delete target.genesionAdaptation;
  delete target.omnicronAdaptation;
  delete target.robotAdaptation;
  delete target.resistAdaptations;
  if(['shieldron','R19'].includes(target.model))clearIssuedSupport(b,target);
  if(reduced){
    if(target.weapons.includes('W49')||target.model==='barrierCar')clearIssuedTactic(b,target,'barrier');
    return true;
  }
  target.move=false;
  target.main=false;
  delete target.attacksLeft;
  delete target.overwatch;
  clearIssuedSupport(b,target);
  return true;
}
export function recordDefeat(b:Battle,source:Unit|undefined,target:Unit){
  if(['R15','shieldron','R19','reconDrone','commandCar','barrierCar'].includes(target.model)||
    target.weapons.some(id=>id==='W48'||id==='W49'))clearIssuedSupport(b,target);
  if(source)record(b,source,'kills',1);
  emit(b,{kind:'defeat',source:source?.id??'',target:target.id,model:target.model,
    playerCredit:source?.side==='player'&&target.side==='enemy'});
}
type GrowthCurve = 'B'|'legacy';
const legacyEnemyHp:Record<string,number>={K01:70,K03:140,K04:90};
export const name=(u:Unit)=>u.facilityName??modelFor(u.model).name;
export function record(b:Battle,u:Unit,metric:Metric,amount:number){
  if(u.side!=='player'||!amount||!modelFor(u.model).merits)return;
  const m=b.stats[u.model]??={};m[metric]=(m[metric]??0)+amount;
}
export function unit(p:Placement,side:Side,l:number,scale:number,c?:Campaign,index?:number,rules:RulesVersion=3,curve:GrowthCurve='B',partBaseHp?:Readonly<Partial<Record<string,number>>>):Unit {
  const m=modelFor(p.model),e=index===undefined?undefined:c?.roster[index],ranks=c&&side==='player'?meritRanks(c,p.model):[];
  const equipment=e?.equipment??[];
  const hpBonus=(m.merits?.[1]?.effect==='HP'?4*(ranks[1]??0):0)+(equipment.includes('P09')?15:0)
    +(p.model==='bindCar'||p.model==='fortEngineer'?4*(ranks[0]??0):0);
  const atkBonus=m.merits?.[0]?.effect==='ATK'?3*(ranks[0]??0):0;
  const stat=(base:number,growth:number,bonus:number)=>{
    const n=l-1;
    // The legacy snapshot keeps the deployed stats and applies the same curve to later arrivals.
    const acceleration=curve==='B'||p.model==='K22'?n*(n-1):0;
    const scaled=base*(4000+4*growth*n+acceleration)*scale/400000;
    return side==='player'?Math.floor(Math.floor(scaled)*(100+bonus)/100):Math.floor(scaled);
  };
  const maxHp=stat(side==='enemy'&&rules<3?(legacyEnemyHp[p.model]??m.hp):m.hp,30,hpBonus), atk=stat(m.atk,25,atkBonus);
  const weaponIds=[...m.weapons,...(e?.weapons??[])];
  const capacity:Record<string,number>={},partMax:Record<string,number>={};
  for(const id of weaponIds){
    const w=weaponFor(p.model,id);
    if(w.uses===undefined)continue;
    const selectedBonus=e?.weapons.includes(id)&&!w.kind&&equipment.includes('P23')?1:0;
    const ammoBayBonus=!w.kind&&equipment.includes('P24')&&e?.equipmentTargets?.P24===id?2:0;
    const specialAmmoBonus=!w.kind&&equipment.includes('P26')&&e?.weapons.includes(id)&&e.equipmentTargets?.P26===id?3:0;
    const bombingBonus=m.group==='爆撃機'&&isBombingWeapon(id)&&equipment.includes('P25')?1:0;
    const supportBonus=w.kind&&equipment.includes('P27')?2:0;
    const bindAmmo=p.model==='bindCar'&&id==='bindingLauncher'?Math.min(10-w.uses,ranks[2]??0):0;
    capacity[id]=w.uses+bindAmmo+Math.max(selectedBonus,bombingBonus,ammoBayBonus,specialAmmoBonus)+supportBonus
      +(p.model==='supply'&&id==='supply'?Math.floor((ranks[0]??0)/2)+(ranks[2]??0):0);
  }
  for(const part of m.parts??[])partMax[part.id]=Math.max(1,stat(partBaseHp?.[part.id]??part.hp,30,0));
  return {...p,...(side==='player'&&e?.magazine?{magazine:e.magazine}:{}),...(side==='player'&&p.model!=='facility'&&e?.automatic!==undefined?{automatic:e.automatic}:{}),...(e?.equipmentTargets?{equipmentTargets:{...e.equipmentTargets}}:{}),side,hp:maxHp,maxHp,atk,equipment,weapons:weaponIds,ranks,capacity,ammo:{...capacity},
    parts:{...partMax},partMax,cooldown:{},move:side==='player'&&p.model!=='facility',main:side==='player'&&p.model!=='facility',moved:0,discount:equipment.includes('P20'),guarding:false};
}
export const battleEnemyGrowth=(m:Mission,d:Difficulty,rules?:RulesVersion)=>m.formal&&isThreeDifficulty(d)?
  [officialEnemyLevel(m.number,d),officialEnemyScale(d)] as const:[recommended(m,d,rules),enemyScale(d)] as const;
export function campaignEnemy(p:Placement,l:number,d:Difficulty,scale:number,version?:CampaignBalanceVersion,curve:GrowthCurve='B',rules:RulesVersion=3,earlyEnemyBoost?:1){
  const u=unit(p,'enemy',l,campaignBossScale(p,d,scale,!!version),undefined,undefined,rules,curve,campaignPartBaseHp(p,d,version));
  const early=earlyEnemyBoostFactors(p.model,earlyEnemyBoost);
  if(early){
    u.hp=u.maxHp=Math.floor(u.maxHp*early.hp/100);
    u.atk=Math.floor(u.atk*early.atk/100);
  }
  const tuning=campaignEnemyStats(p,d,version);
  if(!tuning)return u;
  // M40's verified stage-two route uses nearest-integer rounding.
  const round=p.model==='B04'?Math.round:Math.floor;
  const hp=Math.max(1,round(u.maxHp*tuning.hpFactor));
  return {...u,hp,maxHp:hp,atk:Math.max(1,round(u.atk*tuning.atkFactor))};
}
export function createBattle(c:Campaign,mission:string,difficulty:Difficulty,direct=false,trialStage?:1|2){
  if(trialStage!==undefined&&(!direct||mission!=='M40'))throw Error('内部試遊の段階指定が無効です');
  if(direct||c.edition==='official'){
    const gate=sortieError(c,mission,difficulty,direct,trialStage);
    if(gate)throw Error(gate);
  }
  if(!direct&&(c.edition==='official'||/^M[0-9]{2}$/.test(mission))&&!available(c,mission,difficulty))throw Error('この作戦には出撃できません');
  if(c.roster.some(entry=>!rosterEntryReady(entry)))throw Error('未接続のモデル・武装・追加装備が編成されています');
  const m=(c.edition==='official'?directMission(mission,difficulty,trialStage):undefined)??missionFor(mission,undefined,difficulty);
  const [l,scale]=battleEnemyGrowth(m,difficulty);
  if([...m.enemies,...m.waves].some(entry=>!rosterEntryReady({model:entry.model,weapons:[],equipment:[]})))
    throw Error('未接続の敵モデル・武装が配置されています');
  const campaignBalance=c.edition==='official'?campaignBalanceVersionFor(mission,difficulty):undefined;
  const earlyEnemyBoost=c.edition==='official'&&m.formal?earlyEnemyBoostFor(m.number,difficulty):undefined;
  const b:Battle={id:c.nextBattle,rules:3,growthCurve:'B',...(earlyEnemyBoost?{earlyEnemyBoost}:{}),...(campaignBalance?{bossBalance:1 as const,campaignBalance}:{}),mission,difficulty,...(mission==='M40'?{stage:trialStage??1}:{}),...(trialStage!==undefined?{trialStage}:{}),size:m.size,terrain:missionTerrain(m),
    units:m.enemies.map(p=>campaignEnemy(p,l,difficulty,scale,campaignBalance,'B',3,earlyEnemyBoost)),round:1,side:'player',revision:0,spawned:[],log:[],stats:{}};
  if(m.goal==='defend'){
    if(m.facilities){
      for(const f of m.facilities){
        const defender=unit({id:f.id,model:'facility',at:f.at,facing:0},'player',1,100);
        b.units.push({...defender,hp:f.hp,maxHp:f.hp,facilityDef:f.def,facilityName:f.name});
      }
    }else b.units.push(unit({id:'facility',model:'facility',at:m.facilityAt??[8,11],facing:0},'player',1,100));
  }
  if(m.escort){
    const escort=unit({...m.escort.start,id:'transport',model:'transport'},'player',1,100);
    b.units.push({...escort,hp:m.escort.hp,maxHp:m.escort.hp,facilityDef:m.escort.def,move:false,main:false,escortIndex:0});
  }
  const placements=deploymentPositions(b,m,c.roster.map(entry=>entry.model));
  if(!placements)throw Error('出撃区画に空きがありません');
  for(const {pose,index} of placements)
    b.units.push(unit(pose,'player',level(c.levels[modelFor(pose.model).group]??0),100,c,index));
  addLog(b,m.briefing);
  return b;
}
export function advanceMissionForty(b:Battle){
  if(b.mission!=='M40'||b.stage===2||b.trialStage===1||b.result!=='win')return;
  const mission=missionFortyStage(b.difficulty,2,b.campaignBalance??false);
  const survivors=playerUnits(b).sort((a,z)=>Number(modelFor(z.model).size!==1)-Number(modelFor(a.model).size!==1)||a.id.localeCompare(z.id));
  const [l,scale]=battleEnemyGrowth(mission,b.difficulty);
  const units=mission.enemies.map(p=>campaignEnemy(p,l,b.difficulty,scale,b.campaignBalance,b.growthCurve??'legacy'));
  const size=mission.size,terrain=missionTerrain(mission);
  const board={size,terrain,units};
  const [left,top,right,bottom]=mission.zone;
  for(const survivor of survivors){
    const used=occupied(board);
    let pose:Pose|undefined;
    for(let y=top;y<=bottom&&!pose;y++)for(let x=left;x<=right&&!pose;x++){
      const candidate={at:[x,y] as Cell,facing:0 as const};
      if(cellsInZone({...candidate,model:survivor.model},mission.zone)&&placement(board,survivor.model,candidate,used))pose=candidate;
    }
    if(!pose)throw Error('第2段階の出撃区画に空きがありません');
    const {suppression,scoutDistance,turnedInPlace,burn,chill,shellBreak,armorBreak,bound,regenerationSuppressed,flightBlock,flightLayer,disruptionThrough,electronicStop,overwatch,barriers,commands,commandCredits,analysis,creditedSupport,attacksLeft,...persistent}=survivor;
    units.push({...persistent,...pose,hp:Math.min(survivor.maxHp,survivor.hp+Math.ceil(survivor.maxHp/2)),
      ammo:Object.fromEntries(Object.entries(survivor.capacity).map(([id,max])=>[id,Math.min(max,(survivor.ammo[id]??0)+Math.ceil(max/2))])),
      cooldown:{},move:true,main:true,moved:0,usedMovement:false,discount:survivor.equipment.includes('P20'),guarding:false});
  }
  delete b.fortifications;
  Object.assign(b,{stage:2,size,terrain,units,round:1,side:'player',spawned:[]});
  delete b.result;
  delete b.reason;
  delete b.warning;
  delete b.automation;
  addLog(b,mission.briefing);
}
export function deploy(b:Battle,id:string,pose:Pose):Battle|null {
  const u=b.units.find(u=>u.id===id&&u.side==='player'&&controllableUnit(u));
  if(b.revision||!u||!dirs.includes(pose.facing))return null;
  const mission=battleMission(b);
  const zones=mission.deployment?.zones??[{area:mission.zone}];
  if(!zones.some(({area,layer})=>(!layer||modelFor(u.model).layer===layer)&&cellsInZone({...pose,model:u.model},area))||
    !placement(b,u.model,pose,occupied(b,id)))return null;
  return {...b,units:b.units.map(v=>v===u?{...u,...pose}:v)};
}
export function targetsAt(b:Battle,target:Target){
  return b.units.filter(u=>u.hp>0&&cellsOf(u).some(m=>m.layer===target.layer&&m.at[0]===target.at[0]&&m.at[1]===target.at[1]));
}
export const layerName=(layer:Layer)=>layer==='air'?'空中':'地上';
