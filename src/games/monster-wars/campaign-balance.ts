import lateEscapeDefense from '../../../docs/monster-wars/campaign-balance-v55-inferno.json';
import bossSupport from '../../../docs/monster-wars/campaign-balance-v53-inferno.json';
import lateDefenders from '../../../docs/monster-wars/campaign-balance-v52-inferno.json';
import lateRecoveryInfernoData from '../../../docs/monster-wars/campaign-balance-v51-inferno.json';
import endgameInfernoData from '../../../docs/monster-wars/campaign-balance-v50-inferno.json';
import defenseBossInfernoData from '../../../docs/monster-wars/campaign-balance-v49-inferno.json';
import midLateInfernoData from '../../../docs/monster-wars/campaign-balance-v48-inferno.json';
import groupedLateInfernoData from '../../../docs/monster-wars/campaign-balance-v47-inferno.json';
import advancedInfernoData from '../../../docs/monster-wars/campaign-balance-v46-inferno.json';
import lateChapterInfernoData from '../../../docs/monster-wars/campaign-balance-v45-inferno.json';
import midChapterInfernoData from '../../../docs/monster-wars/campaign-balance-v44-m28-inferno.json';
import m22M23InfernoData from '../../../docs/monster-wars/campaign-balance-v43-m22-m23-inferno.json';
import m24InfernoData from '../../../docs/monster-wars/campaign-balance-v42-m24-inferno.json';
import m17M19InfernoData from '../../../docs/monster-wars/campaign-balance-v41-m17-m19-inferno.json';
import m20InfernoData from '../../../docs/monster-wars/campaign-balance-v40-m20-inferno.json';
import m18InfernoData from '../../../docs/monster-wars/campaign-balance-v39-m18-inferno.json';
import m16InfernoData from '../../../docs/monster-wars/campaign-balance-v38-m16-inferno.json';
import m13M14InfernoData from '../../../docs/monster-wars/campaign-balance-v37-m13-m14-inferno.json';
import m15InfernoData from '../../../docs/monster-wars/campaign-balance-v36-m15-inferno.json';
import m09M12Data from '../../../docs/monster-wars/campaign-balance-v35-m09-m12.json';
import m05M08Data from '../../../docs/monster-wars/campaign-balance-v34-m05-m08.json';
import m04LineupData from '../../../docs/monster-wars/campaign-balance-v33-m04.json';
import infernoEscortData from '../../../docs/monster-wars/campaign-balance-v32-inferno-escorts.json';
import infernoLineupData from '../../../docs/monster-wars/campaign-balance-v31-inferno-lineups.json';
import earlyReinforcementData from '../../../docs/monster-wars/campaign-balance-v29-early-reinforcements.json';
import infernoM21Data from '../../../docs/monster-wars/campaign-balance-v28.json';
import regroupedM14M20Data from '../../../docs/monster-wars/campaign-balance-v27.json';
import normalM12M16Data from '../../../docs/monster-wars/campaign-balance-v26.json';
import regroupedM14InfernoData from '../../../docs/monster-wars/campaign-balance-v25.json';
import regroupedM18M26M27Data from '../../../docs/monster-wars/campaign-balance-v24.json';
import regroupedM28InfernoData from '../../../docs/monster-wars/campaign-balance-v23.json';
import regroupedM30InfernoData from '../../../docs/monster-wars/campaign-balance-v22.json';
import regroupedM31M32Data from '../../../docs/monster-wars/campaign-balance-v21.json';
import regroupedM33Data from '../../../docs/monster-wars/campaign-balance-v20.json';
import regroupedM34Data from '../../../docs/monster-wars/campaign-balance-v19.json';
import regroupedM36Data from '../../../docs/monster-wars/campaign-balance-v18.json';
import regroupedM38Data from '../../../docs/monster-wars/campaign-balance-v17.json';
import confirmedM25Data from '../../../docs/monster-wars/campaign-balance-v12.json';
import regroupedM30M34Data from '../../../docs/monster-wars/campaign-balance-v11.json';
import regroupedM18Data from '../../../docs/monster-wars/campaign-balance-v10.json';
import regroupedLateNormalData from '../../../docs/monster-wars/campaign-balance-v9.json';
import regroupedM28Data from '../../../docs/monster-wars/campaign-balance-v8.json';
import regroupedM27Data from '../../../docs/monster-wars/campaign-balance-v7.json';
import expandedM21Data from '../../../docs/monster-wars/campaign-balance-v6.json';
import regroupedM21Data from '../../../docs/monster-wars/campaign-balance-v5.json';
import regroupedM10Data from '../../../docs/monster-wars/campaign-balance-v4.json';
import groupCombatData from '../../../docs/monster-wars/campaign-balance-v3.json';
import finalizedData from '../../../docs/monster-wars/campaign-balance-v2.json';
import data from '../../../docs/monster-wars/campaign-balance-v1.json';
import type {Cell, Mission, Placement, Spawn} from './types';
import type {ThreeDifficulty} from './three-difficulty';

type Patch={
  delay:Record<string,number>;retime:Record<string,number>;
  repose:Record<string,number[]>;remove:string[];
};
const patches:Readonly<Record<string,Patch>>=data;
const finalized:Readonly<Record<string,Patch>>=finalizedData;
const groupCombat:Readonly<Record<string,Patch>>=groupCombatData;
const regroupedM10:Readonly<Record<string,Patch>>=regroupedM10Data;
const regroupedM21:Readonly<Record<string,Patch>>=regroupedM21Data;
const expandedM21:Readonly<Record<string,Patch>>=expandedM21Data;
const regroupedM27:Readonly<Record<string,Patch>>=regroupedM27Data;
const regroupedM28:Readonly<Record<string,Patch>>=regroupedM28Data;
const regroupedLateNormal:Readonly<Record<string,Patch>>=regroupedLateNormalData;
const regroupedM18:Readonly<Record<string,Patch>>=regroupedM18Data;
const regroupedM30M34:Readonly<Record<string,Patch>>=regroupedM30M34Data;
const confirmedM25:Readonly<Record<string,Patch>>=confirmedM25Data;
const regroupedM38:Readonly<Record<string,Patch>>=regroupedM38Data;
const regroupedM36:Readonly<Record<string,Patch>>=regroupedM36Data;
const regroupedM34:Readonly<Record<string,Patch>>=regroupedM34Data;
const regroupedM33:Readonly<Record<string,Patch>>=regroupedM33Data;
const regroupedM31M32:Readonly<Record<string,Patch>>=regroupedM31M32Data;
const regroupedM30Inferno:Readonly<Record<string,Patch>>=regroupedM30InfernoData;
const regroupedM28Inferno:Readonly<Record<string,Patch>>=regroupedM28InfernoData;
const regroupedM18M26M27:Readonly<Record<string,Patch>>=regroupedM18M26M27Data;
const regroupedM14Inferno:Readonly<Record<string,Patch>>=regroupedM14InfernoData;
const normalM12M16:Readonly<Record<string,Patch>>=normalM12M16Data;
const regroupedM14M20:Readonly<Record<string,Patch>>=regroupedM14M20Data;
const infernoM21:Readonly<Record<string,Patch>>=infernoM21Data;
export type CampaignBalanceVersion=1|2|3|4|5|6|7|8|9|10|11|12|13|14|15|16|17|18|19|20|21|22|23|24|25|26|27|28|29|30|31|32|33|34|35|36|37|38|39|40|41|42|43|44|45|46|47|48|49|50|51|52|53|54|55|56;
type EarlyReinforcement={id:string;model:string;at:number[];alternatives:number[][];wave:string};
const earlyReinforcements:Readonly<Record<string,EarlyReinforcement[]>>=earlyReinforcementData;
export const hasEarlyReinforcements=(id:string,difficulty:string)=>Object.hasOwn(earlyReinforcements,difficulty+'/'+id);
function addEarlyReinforcements(m:Mission,key:string,version:CampaignBalanceVersion):Mission{
  if(version<29||!Object.hasOwn(earlyReinforcements,key))return m;
  const triggers=new Map<string,NonNullable<Spawn['trigger']>>(m.waves.flatMap(w=>w.trigger?[[w.trigger.id,{...w.trigger,slots:[...w.trigger.slots]}] as const]:[]));
  const known=new Set([...m.enemies,...m.waves].map(w=>w.id));
  const additions:Spawn[]=earlyReinforcements[key]!.map(s=>{
    const trigger=triggers.get(s.wave);
    const anchor=m.waves.find(w=>w.trigger?.id===s.wave);
    if(!trigger||!anchor||known.has(s.id))throw Error('増援枠の定義が無効です: '+s.id);
    known.add(s.id);
    trigger.slots.push(s.id);
    return {id:s.id,model:s.model,at:s.at as Cell,alternatives:s.alternatives as Cell[],facing:anchor.facing,
      round:anchor.round,required:m.goal==='clear',trigger,...(m.goal==='defend'?{requiredForEarlyWin:true}:{})};
  });
  return {...m,waves:[...m.waves,...additions].sort((a,b)=>a.round-b.round)
    .map(w=>w.trigger?{...w,trigger:triggers.get(w.trigger.id)!}:w)};
}

export const hasM16InfernoFormation=(id:string,difficulty:string)=>id==='M16'&&difficulty==='inferno';
const m16InfernoGuard={
  'M16-I-E05':[7,10], 'M16-I-E06':[11,10],
  'M16-I-W01':[8,12], 'M16-I-W02':[10,12],
} satisfies Record<string,Cell>;
const m16GuardAt=(id:string)=>(m16InfernoGuard as Record<string,Cell>)[id];
function m16InfernoFormation(m:Mission):Mission{
  const guard=<T extends Placement>(slot:T):T=>{
    const at=m16GuardAt(slot.id);
    return at?{...slot,model:'K06',at:[...at]}:slot;
  };
  return {...m,enemies:m.enemies.map(guard),waves:m.waves.map(slot=>{
    const at=m16GuardAt(slot.id);
    if(!at||!slot.trigger)throw Error('M16 Inferno 増援枠の定義が無効です: '+slot.id);
    const [x,y]=at;
    return {...guard(slot),alternatives:[[x+1,y],[x-1,y],[x,y-1]],round:2,
      trigger:{...slot.trigger,earliest:2,latest:2}};
  })};
}
type LineupPatch={models:Record<string,string>;additions:(EarlyReinforcement & {priority?:boolean})[];
  repose?:Record<string,{at:number[];alternatives:number[][]}>;
  initialAdditions?:{id:string;model:string;at:number[];facing:number}[];
  fixedWaveRounds?:Record<string,number>};
type WaveReview={
  base:number;
  placements:Partial<Record<string,{model?:string;at?:number[];facing?:number;alternatives?:number[][];priority?:boolean;priorityFacility?:string}>>;
  windows:Partial<Record<string,{round:number;earliest:number;latest:number}>>;
};
const m13M14Inferno:Readonly<Record<string,WaveReview>>=m13M14InfernoData;
export const hasM13M14InfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(m13M14Inferno,id);
function applyWaveReview(m:Mission,p:WaveReview):Mission{
  const slots=new Set([...m.enemies,...m.waves].map(w=>w.id));
  const groups=new Set(m.waves.map(w=>w.trigger?.id));
  if(Object.keys(p.placements).some(id=>!slots.has(id))||Object.keys(p.windows).some(id=>!groups.has(id)))throw Error('増援調整の対象が無効です');
  for(const [id,t] of Object.entries(p.windows)){
    if(!t||![t.round,t.earliest,t.latest].every(x=>Number.isInteger(x)&&x>=1&&x<=m.limit)||t.earliest>t.latest)throw Error('増援調整のラウンドが無効です: '+id);
  }
  const pose=<T extends Placement>(w:T):T=>{
    const a=p.placements[w.id];
    if(!a)return w;
    return {...w,...(a.model?{model:a.model}:{}),...(a.at?{at:a.at as Cell}:{}),
      ...(a.facing!==undefined?{facing:a.facing as Placement['facing']}:{}),
      ...(a.priority!==undefined?{priority:a.priority}:{}),...(a.priorityFacility?{priorityFacility:a.priorityFacility}:{}),
      ...(a.alternatives?{alternatives:a.alternatives as Cell[]}:{})};
  };
  return {...m,enemies:m.enemies.map(pose),waves:m.waves.map(w=>{
    const t=w.trigger&&p.windows[w.trigger.id];
    return t&&w.trigger?{...pose(w),round:t.round,trigger:{...w.trigger,earliest:t.earliest,latest:t.latest}}:pose(w);
  })};
}
const m17M19InfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=m17M19InfernoData;
export const hasM17M19InfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(m17M19InfernoReview,id);
const m22M23InfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=m22M23InfernoData;
export const hasM22M23InfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(m22M23InfernoReview,id);
const midChapterInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=midChapterInfernoData;
export const hasMidChapterInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(midChapterInfernoReview,id);
const lateChapterInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=lateChapterInfernoData;
export const hasLateChapterInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(lateChapterInfernoReview,id);
const groupedLateInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=groupedLateInfernoData;
export const hasGroupedLateInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(groupedLateInfernoReview,id);
const midLateInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=midLateInfernoData;
export const hasMidLateInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(midLateInfernoReview,id);
const defenseBossInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=defenseBossInfernoData;
export const hasDefenseBossInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(defenseBossInfernoReview,id);
const bossSupportInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=bossSupport;
export const hasBossSupportInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(bossSupportInfernoReview,id);
const lateDefendersInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=lateDefenders;
export const hasLateDefendersInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(lateDefendersInfernoReview,id);
const lateRecoveryInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=lateRecoveryInfernoData;
export const hasLateRecoveryInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(lateRecoveryInfernoReview,id);
const endgameInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=endgameInfernoData;
export const hasEndgameInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(endgameInfernoReview,id);
const advancedInfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=advancedInfernoData;
export const hasAdvancedInfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(advancedInfernoReview,id);
const m24InfernoReview:Readonly<Record<string,WaveReview&Pick<LineupPatch,'additions'|'initialAdditions'>>>=m24InfernoData;
export const hasM24InfernoReview=(id:string,difficulty:string)=>difficulty==='inferno'&&Object.hasOwn(m24InfernoReview,id);
const m20InfernoReview:WaveReview=m20InfernoData;
export const hasM20InfernoReview=(id:string,difficulty:string)=>id==='M20'&&difficulty==='inferno';
const m18InfernoReview:WaveReview&Pick<LineupPatch,'additions'>=m18InfernoData;
export const hasM18InfernoReview=(id:string,difficulty:string)=>id==='M18'&&difficulty==='inferno';
const m16InfernoReview:LineupPatch=m16InfernoData;
export const hasM16InfernoReview=(id:string,difficulty:string)=>id==='M16'&&difficulty==='inferno';
const m15InfernoLineup:LineupPatch=m15InfernoData;
export const hasM15InfernoLineup=(id:string,difficulty:string)=>id==='M15'&&difficulty==='inferno';
const m09M12Lineups:Readonly<Record<string,LineupPatch>>=m09M12Data;
export const hasM09M12Lineup=(id:string,difficulty:string)=>Object.hasOwn(m09M12Lineups,difficulty+'/'+id);
const m05M08Lineups:Readonly<Record<string,LineupPatch>>=m05M08Data;
export const hasM05M08Lineup=(id:string,difficulty:string)=>Object.hasOwn(m05M08Lineups,difficulty+'/'+id);
const m04Lineups:Readonly<Record<string,LineupPatch>>=m04LineupData;
export const hasM04Lineup=(id:string,difficulty:string)=>Object.hasOwn(m04Lineups,difficulty+'/'+id);
const infernoLineups:Readonly<Record<string,LineupPatch>>=infernoLineupData;
export const hasInfernoLineup=(id:string,difficulty:string)=>Object.hasOwn(infernoLineups,difficulty+'/'+id);
function applyLineup(m:Mission,p:LineupPatch):Mission{
  const known=new Set([...m.enemies,...m.waves].map(e=>e.id));
  if([...Object.keys(p.models),...Object.keys(p.repose??{})].some(id=>!known.has(id)))throw Error('敵編成の変更枠がありません');
  const swap=<T extends Placement>(slot:T):T=>{
    const model=Object.hasOwn(p.models,slot.id)?p.models[slot.id]!:slot.model;
    const pose=p.repose&&Object.hasOwn(p.repose,slot.id)?p.repose[slot.id]:undefined;
    return pose?{...slot,model,at:pose.at as Cell,...('alternatives' in slot?{alternatives:pose.alternatives as Cell[]}:{})}:{...slot,model};
  };
  const triggers=new Map<string,NonNullable<Spawn['trigger']>>(m.waves.flatMap(w=>w.trigger?[[w.trigger.id,{...w.trigger,slots:[...w.trigger.slots]}] as const]:[]));
  for(const [id,round] of Object.entries(p.fixedWaveRounds??{})){
    const trigger=triggers.get(id);
    if(trigger?.type!=='fixed'||!Number.isInteger(round)||round<1||round>=m.limit)throw Error('固定増援のラウンドが無効です: '+id);
    trigger.earliest=round;
    trigger.latest=round;
  }
  const initial=(p.initialAdditions??[]).map(e=>{
    if(known.has(e.id)||e.facing!==2)throw Error('初期配置枠の定義が無効です: '+e.id);
    known.add(e.id);
    return {...e,at:e.at as Cell,facing:2 as const};
  });
  const extras=p.additions.map(w=>{
    const anchor=m.waves.find(s=>s.trigger?.id===w.wave), trigger=triggers.get(w.wave);
    if(!anchor||!trigger||known.has(w.id))throw Error('増援枠の定義が無効です: '+w.id);
    known.add(w.id);
    trigger.slots.push(w.id);
    return {id:w.id,model:w.model,at:w.at as Cell,alternatives:w.alternatives as Cell[],
      facing:2 as const,round:p.fixedWaveRounds?.[w.wave]??anchor.round,required:m.goal==='clear',trigger,
      ...(m.goal==='defend'?{requiredForEarlyWin:true}:{}),...(w.priority?{priority:true}:{})};
  });
  return {...m,enemies:[...m.enemies.map(swap),...initial],waves:[...m.waves.map(w=>w.trigger?{...swap(w),round:p.fixedWaveRounds?.[w.trigger.id]??w.round,trigger:triggers.get(w.trigger.id)!}:swap(w)),...extras]};
}
export const hasInfernoEscortRevision=(id:string,difficulty:string)=>difficulty==='inferno'&&(id==='M16'||id==='M37');
const infernoEscorts=infernoEscortData as unknown as {initialM16:Placement[];m37:{target:Cell;waves:Spawn[]}};
function applyInfernoEscortRevision(m:Mission,id:string):Mission{
  if(id==='M16'){
    const formation=m16InfernoFormation(m);
    return {...formation,enemies:[...formation.enemies,...infernoEscorts.initialM16]};
  }
  return {...m,enemies:m.enemies.map(slot=>slot.id===m.defenseLine?.target?{...slot,at:[...infernoEscorts.m37.target]}:slot),
    waves:infernoEscorts.m37.waves};
}
const revisedM37=lateEscapeDefense.m37 as unknown as {enemies:Placement[];waves:Spawn[];hpFactor:number};
export const hasInfernoM39Review=(id:string,difficulty:string)=>id==='M39'&&difficulty==='inferno';
export const hasInfernoM37Review=(id:string,difficulty:string)=>id==='M37'&&difficulty==='inferno';
export const hasInfernoFusionReview=(id:string,difficulty:string)=>id==='M40'&&difficulty==='inferno';
export function campaignBalanceVersionFor(id:string,difficulty:string):CampaignBalanceVersion{
  if(hasInfernoM39Review(id,difficulty))return 56;
  if(hasInfernoM37Review(id,difficulty))return 55;
  if(hasInfernoFusionReview(id,difficulty))return 54;
  if(hasM17M19InfernoReview(id,difficulty))return 41;
  if(hasEndgameInfernoReview(id,difficulty))return 50;
  if(hasBossSupportInfernoReview(id,difficulty))return 53;
  if(hasLateDefendersInfernoReview(id,difficulty))return 52;
  if(hasLateRecoveryInfernoReview(id,difficulty))return 51;
  if(hasDefenseBossInfernoReview(id,difficulty))return 49;
  if(hasMidLateInfernoReview(id,difficulty))return 48;
  if(hasGroupedLateInfernoReview(id,difficulty))return 47;
  if(hasAdvancedInfernoReview(id,difficulty))return 46;
  if(hasLateChapterInfernoReview(id,difficulty))return 45;
  if(hasMidChapterInfernoReview(id,difficulty))return 44;
  if(hasM22M23InfernoReview(id,difficulty))return 43;
  if(hasM24InfernoReview(id,difficulty))return 42;
  if(hasM20InfernoReview(id,difficulty))return 40;
  if(hasM18InfernoReview(id,difficulty))return 39;
  if(hasM16InfernoReview(id,difficulty))return 38;
  if(hasM13M14InfernoReview(id,difficulty))return 37;
  if(hasM15InfernoLineup(id,difficulty))return 36;
  if(hasM09M12Lineup(id,difficulty))return 35;
  if(hasM05M08Lineup(id,difficulty))return 34;
  if(hasM04Lineup(id,difficulty))return 33;
  if(hasInfernoEscortRevision(id,difficulty))return 32;
  if(hasInfernoLineup(id,difficulty))return 31;
  if(hasM16InfernoFormation(id,difficulty))return 30;
  if(hasEarlyReinforcements(id,difficulty))return 29;
  if(Object.hasOwn(infernoM21,difficulty+'/'+id))return 28;
  if(Object.hasOwn(regroupedM14M20,difficulty+'/'+id))return 27;
  if(Object.hasOwn(normalM12M16,difficulty+'/'+id))return 26;
  if(Object.hasOwn(regroupedM14Inferno,difficulty+'/'+id))return 25;
  if(Object.hasOwn(regroupedM18M26M27,difficulty+'/'+id))return 24;
  if(Object.hasOwn(regroupedM28Inferno,difficulty+'/'+id))return 23;
  if(Object.hasOwn(regroupedM30Inferno,difficulty+'/'+id))return 22;
  if(Object.hasOwn(regroupedM31M32,difficulty+'/'+id))return 21;
  if(Object.hasOwn(regroupedM33,difficulty+'/'+id))return 20;
  if(id==='M34'&&(difficulty==='hard'||difficulty==='inferno'))return 19;
  if(id==='M36'&&(difficulty==='hard'||difficulty==='inferno'))return 18;
  if(id==='M38'&&(difficulty==='hard'||difficulty==='inferno'))return 17;
  if((id==='M39'||id==='M40')&&difficulty==='hard')return 15;
  if((id==='M39'||id==='M40')&&difficulty==='normal')return 14;
  if(id==='M26'&&difficulty==='normal')return 13;
  const key=difficulty+'/'+id;
  return Object.hasOwn(confirmedM25,key)?12:Object.hasOwn(regroupedM30M34,key)?11:Object.hasOwn(regroupedM18,key)?10:Object.hasOwn(regroupedLateNormal,key)?9:Object.hasOwn(regroupedM28,key)?8:Object.hasOwn(regroupedM27,key)?7:Object.hasOwn(regroupedM21,key)?5:Object.hasOwn(regroupedM10,key)?4:Object.hasOwn(groupCombat,key)?3:2;
}
// false is the stock campaign; true previews the latest revision without a saved battle.
export type CampaignMapTuning=boolean|CampaignBalanceVersion;
const bossModels=new Set(['K22','K21','R18','R17','R19','B03','K23','K26','R20','B04']);
// A new-sortie rule stored separately from map revisions so existing battles keep their reinforcements.
export const earlyEnemyBoostFor=(missionNumber:number,difficulty:string):1|undefined=>
  missionNumber>=1&&missionNumber<=8&&(difficulty==='hard'||difficulty==='inferno')?1:undefined;
export function earlyEnemyBoostFactors(model:string,version?:1){
  return version===1&&!bossModels.has(model)?{hp:130,atk:115}:undefined;
}
const restoredInferno=new Set(['M15-I-E01','M16-I-E01','M16-I-E02','M35-I-E01','M37-I-E01']);

export function campaignBossScale(p:Placement,d:string,defaultScale:number,enabled:boolean){
  if(!enabled||!bossModels.has(p.model))return defaultScale;
  if(d==='hard')return 90;
  return d==='inferno'&&!restoredInferno.has(p.id)?100:defaultScale;
}

// Scope the adjustment to the one official boss slot, not to the shared model.
const fortrexNormalTuning={hpFactor:0.8,atkFactor:0.8,defenseReduction:2} as const;
const finalNormalTuning={
  'M39-N-E01':{model:'K23',hpFactor:0.6,atkFactor:0.5,defenseReduction:10},
  'M39-N-E02':{model:'R18',hpFactor:0.55,atkFactor:0.6,defenseReduction:10},
  'M39-N-E03':{model:'B03',hpFactor:0.6,atkFactor:0.6,defenseReduction:10},
  'M40-2-N-E01':{model:'B04',hpFactor:0.8,atkFactor:0.55,defenseReduction:15},
} as const;
const finalHardTuning={
  'M39-H-E01':{model:'K26',hpFactor:0.75,atkFactor:0.7,defenseReduction:10},
  'M39-H-E02':{model:'R17',hpFactor:0.65,atkFactor:0.8,defenseReduction:10},
  'M39-H-E03':{model:'B03',hpFactor:1-33/100,atkFactor:0.8,defenseReduction:10},
  'M40-2-H-E01':{model:'B04',hpFactor:0.9,atkFactor:0.65,defenseReduction:10},
} as const;
const finalInfernoTuning={
  'M39-I-E01':{model:'K26',hpFactor:0.6,atkFactor:1-58/100,defenseReduction:12},
  'M39-I-E02':{model:'R20',hpFactor:0.5,atkFactor:1-70/100,defenseReduction:15},
  'M39-I-E03':{model:'B03',hpFactor:1-48/100,atkFactor:0.4,defenseReduction:14},
  'M40-2-I-E01':{model:'B04',hpFactor:0.9,atkFactor:0.36,defenseReduction:10},
} as const;
// Restore part of the earlier cuts for these three encounter slots, prioritizing Apocalion durability.
const restoredM39Inferno={
  'M39-I-E01':{model:'K26',hpFactor:.87,atkFactor:.6133,defenseReduction:5},
  'M39-I-E02':{model:'R20',hpFactor:.6667,atkFactor:.5333,defenseReduction:10},
  'M39-I-E03':{model:'B03',hpFactor:.68,atkFactor:.60,defenseReduction:9},
} as const;
export function campaignEnemyStats(p:Pick<Placement,'id'|'model'>,d:string,version?:CampaignBalanceVersion){
  if(version===56&&d==='inferno'&&Object.hasOwn(restoredM39Inferno,p.id)){
    const tuning=restoredM39Inferno[p.id as keyof typeof restoredM39Inferno];
    return tuning.model===p.model?tuning:undefined;
  }
  if(version===55&&d==='inferno'&&p.id==='M37-I-E01'&&p.model==='K26')
    return {model:p.model,hpFactor:revisedM37.hpFactor,atkFactor:1,defenseReduction:0};
  if((version===30||version===32||version===38)&&d==='inferno'&&((p.id==='M16-I-E01'&&p.model==='K21')||(p.id==='M16-I-E02'&&p.model==='K22')))
    return {model:p.model,hpFactor:1.3,atkFactor:1.1,defenseReduction:0};
  if((version===16||(version===54&&p.id==='M40-2-I-E01'))&&d==='inferno'&&Object.hasOwn(finalInfernoTuning,p.id)){
    const tuning=finalInfernoTuning[p.id as keyof typeof finalInfernoTuning];
    return tuning.model===p.model?tuning:undefined;
  }
  if(version===15&&d==='hard'&&Object.hasOwn(finalHardTuning,p.id)){
    const tuning=finalHardTuning[p.id as keyof typeof finalHardTuning];
    return tuning.model===p.model?tuning:undefined;
  }
  if(d!=='normal')return;
  if(version===13&&p.id==='M26-N-E01'&&p.model==='R17')return fortrexNormalTuning;
  if(version!==14||!Object.hasOwn(finalNormalTuning,p.id))return;
  const tuning=finalNormalTuning[p.id as keyof typeof finalNormalTuning];
  return tuning.model===p.model?tuning:undefined;
}

// Stage 2 core HP is adjusted before growth and difficulty rounding.
const genesionCoreHp={evolutionCore:1360,adaptationCore:1360} as const;
export function campaignPartBaseHp(p:Placement,d:string,version?:CampaignBalanceVersion){
  if(!version||p.model!=='B04')return;
  const suffix=d==='hard'?'H':d==='normal'?'N':d==='inferno'?'I':undefined;
  if(suffix&&(version>=2||suffix==='H')&&p.id==='M40-2-'+suffix+'-E01')return genesionCoreHp;
}

export function campaignBattleLayout(m:Mission,id:string,d:ThreeDifficulty,version:CampaignBalanceVersion=campaignBalanceVersionFor(id,d)):Mission{
  if(version===56&&hasInfernoM39Review(id,d))return campaignBattleLayout(m,id,d,16);
  if(version===55&&hasInfernoM37Review(id,d)){
    const base=campaignBattleLayout(m,id,d,32);
    return {...base,enemies:revisedM37.enemies,waves:revisedM37.waves};
  }
  if(version===54&&d==='inferno'&&(id==='M40-1'||id==='M40-2'))return campaignBattleLayout(m,id,d,16);
  if(version===32&&hasInfernoEscortRevision(id,d))return applyInfernoEscortRevision(m,id);
  if(version===30&&hasM16InfernoFormation(id,d))return m16InfernoFormation(m);
  const key=d+'/'+id;
  if(version===41&&hasM17M19InfernoReview(id,d)){
    const patch=m17M19InfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===43&&hasM22M23InfernoReview(id,d)){
    const patch=m22M23InfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===44&&hasMidChapterInfernoReview(id,d)){
    const patch=midChapterInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===45&&hasLateChapterInfernoReview(id,d)){
    const patch=lateChapterInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===47&&hasGroupedLateInfernoReview(id,d)){
    const patch=groupedLateInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===50&&hasEndgameInfernoReview(id,d)){
    const patch=endgameInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===53&&hasBossSupportInfernoReview(id,d)){
    const patch=bossSupportInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===52&&hasLateDefendersInfernoReview(id,d)){
    const patch=lateDefendersInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===51&&hasLateRecoveryInfernoReview(id,d)){
    const patch=lateRecoveryInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===49&&hasDefenseBossInfernoReview(id,d)){
    const patch=defenseBossInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===48&&hasMidLateInfernoReview(id,d)){
    const patch=midLateInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===46&&hasAdvancedInfernoReview(id,d)){
    const patch=advancedInfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===42&&hasM24InfernoReview(id,d)){
    const patch=m24InfernoReview[id]!;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,patch.base as CampaignBalanceVersion),patch);
    return applyLineup(timed,{models:{},additions:patch.additions,initialAdditions:patch.initialAdditions??[]});
  }
  if(version===40&&hasM20InfernoReview(id,d))return applyWaveReview(campaignBattleLayout(m,id,d,27),m20InfernoReview);
  if(version===39&&hasM18InfernoReview(id,d)){
    const {additions}=m18InfernoReview;
    const timed=applyWaveReview(campaignBattleLayout(m,id,d,24),m18InfernoReview);
    return applyLineup(timed,{models:{},additions});
  }
  if(version===38&&hasM16InfernoReview(id,d))return applyLineup(campaignBattleLayout(m,id,d,32),m16InfernoReview);
  if(version===37&&hasM13M14InfernoReview(id,d)){
    const p=m13M14Inferno[id]!;
    if(p.base!==2&&p.base!==25)throw Error('増援調整の基準版が無効です');
    return applyWaveReview(campaignBattleLayout(m,id,d,p.base),p);
  }
  if(version===36&&hasM15InfernoLineup(id,d))return applyLineup(campaignBattleLayout(m,id,d,2),m15InfernoLineup);
  if(version===35&&hasM09M12Lineup(id,d)){
    const p=m09M12Lineups[key]!;
    return applyLineup(campaignBattleLayout(m,id,d,2),p);
  }
  if(version===34&&hasM05M08Lineup(id,d))return applyLineup(m,m05M08Lineups[key]!);
  if(version===33&&hasM04Lineup(id,d))return applyLineup(m,m04Lineups[key]!);
  if(version===31&&hasInfernoLineup(id,d))return applyLineup(m,infernoLineups[key]!);
  // v6 remains available for M21 battles already started in the superseded draft.
  const patch=(version>=28?infernoM21[key]:undefined)??(version>=27?regroupedM14M20[key]:undefined)??(version>=26?normalM12M16[key]:undefined)??(version>=25?regroupedM14Inferno[key]:undefined)??(version>=24?regroupedM18M26M27[key]:undefined)??(version>=23?regroupedM28Inferno[key]:undefined)??(version>=22?regroupedM30Inferno[key]:undefined)??(version>=21?regroupedM31M32[key]:undefined)??(version>=20?regroupedM33[key]:undefined)??(version>=19?regroupedM34[key]:undefined)??(version>=18?regroupedM36[key]:undefined)??(version>=17?regroupedM38[key]:undefined)??(version>=12?confirmedM25[key]:undefined)??(version>=11?regroupedM30M34[key]:undefined)??(version>=10?regroupedM18[key]:undefined)??(version>=9?regroupedLateNormal[key]:undefined)??(version>=8?regroupedM28[key]:undefined)??(version>=7?regroupedM27[key]:undefined)??(version===6?expandedM21[key]:undefined)??(version>=5?regroupedM21[key]:undefined)??(version>=4?regroupedM10[key]:undefined)??(version>=3?groupCombat[key]:undefined)??(version>=2?finalized[key]:undefined)??patches[key];
  if(!patch)return addEarlyReinforcements(m,key,version);
  const slots=[...m.enemies,...m.waves];
  const known=new Set(slots.map(u=>u.id));
  const removed=new Set(patch.remove);
  const ids=[...Object.keys(patch.delay),...Object.keys(patch.retime),...Object.keys(patch.repose),...removed];
  if(ids.some(id=>!known.has(id)))throw Error('未知の調整対象: '+d+'/'+id);
  if(m.defeatTargets?.some(id=>removed.has(id))||m.defenseLine&&removed.has(m.defenseLine.target))
    throw Error('必須目標は削除できません: '+d+'/'+id);
  for(const at of Object.values(patch.repose))
    if(at.length!==2||at.some(n=>!Number.isInteger(n)||n<0||n>=m.size))throw Error('マップ外の調整座標: '+d+'/'+id);
  for(const round of [...Object.values(patch.delay),...Object.values(patch.retime)])
    if(!Number.isInteger(round)||round<1||round>=m.limit)throw Error('制限外の増援ラウンド: '+d+'/'+id);
  const relocate=<T extends Placement>(u:T):T=>patch.repose[u.id]?{...u,at:patch.repose[u.id]! as Cell}:u;
  const independentlyRetimed=new Set(m.waves.filter(w=>patch.retime[w.id]!==undefined&&patch.retime[w.id]!==w.round).map(w=>w.id));
  const waves=m.waves.filter(w=>!removed.has(w.id)).map(w=>{
    const round=patch.retime[w.id]??w.round;
    const trigger=independentlyRetimed.has(w.id)?{id:w.id+'-balance',type:'fixed' as const,earliest:round,latest:round,slots:[w.id]}:
      w.trigger?{...w.trigger,slots:w.trigger.slots.filter(id=>!removed.has(id)&&!independentlyRetimed.has(id))}:undefined;
    return {...relocate(w),round,...(trigger?{trigger}:{})};
  });
  const enemies:Placement[]=[];
  for(const u of m.enemies){
    if(removed.has(u.id))continue;
    const round=patch.delay[u.id];
    if(round===undefined){enemies.push(relocate(u));continue;}
    waves.push({...relocate(u),round,alternatives:[],trigger:{id:u.id+'-balance',type:'fixed',earliest:round,latest:round,slots:[u.id]},required:m.goal==='clear'||!!m.defeatTargets?.includes(u.id),
      ...(m.goal==='defend'?{requiredForEarlyWin:true}:{})});
  }
  if(!enemies.length)throw Error('初期敵がいません: '+d+'/'+id);
  return addEarlyReinforcements({...m,enemies,waves:waves.sort((a,b)=>a.round-b.round)},key,version);
}
