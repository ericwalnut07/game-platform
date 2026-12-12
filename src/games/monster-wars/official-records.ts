import { officialStageKey } from './official-campaign';
import type { CampaignDifficulty } from './official-unlocks';

type Outcome = 'victory'|'defeat'|'retreat'|'incompatible';
export type SortieRecord = {
  difficulty:CampaignDifficulty;
  mission:string;
  deployed:number;
  enemies:Readonly<Record<string,{model:string; defeated:boolean}>>;
  result?:{outcome:Outcome; rounds:readonly number[]; survivors:number; firstReward:boolean};
};
export type OfficialRecords = Readonly<Record<number,SortieRecord>>;

export function startSortie(records:OfficialRecords,battle:number,stage:Pick<SortieRecord,'difficulty'|'mission'|'deployed'>):OfficialRecords {
  if(Object.hasOwn(records,battle))return records;
  return {...records,[battle]:{...stage,enemies:{}}};
}

export function recordEnemy(records:OfficialRecords,battle:number,id:string,model:string,defeated:boolean):OfficialRecords {
  const sortie=records[battle];
  if(!sortie||sortie.result)return records;
  const previous=Object.hasOwn(sortie.enemies,id)?sortie.enemies[id]:undefined;
  if(previous&&(previous.model!==model||previous.defeated||!defeated))return records;
  return {...records,[battle]:{...sortie,enemies:{...sortie.enemies,[id]:{model,defeated}}}};
}

export function finishSortie(records:OfficialRecords,battle:number,result:NonNullable<SortieRecord['result']>):OfficialRecords {
  const sortie=records[battle];
  if(!sortie||sortie.result)return records;
  if(result.outcome==='victory'&&(result.rounds.length!==(sortie.mission==='M40'?2:1)||
    result.rounds.some(round=>!Number.isSafeInteger(round)||round<1)))return records;
  return {...records,[battle]:{...sortie,result:{...result,rounds:[...result.rounds]}}};
}

export function summarizeRecords(records:OfficialRecords) {
  const stages:Record<string,{sorties:number; victories:number; fastest?:{total:number; rounds:readonly number[]};
    bestSurvival?:number; firstReward:boolean}>={};
  const enemies=new Map<string,number>();
  const totals={sorties:0,victories:0,defeats:0,retreats:0};
  for(const sortie of Object.values(records)){
    const key=officialStageKey(sortie.difficulty,sortie.mission);
    const stage=stages[key]??={sorties:0,victories:0,firstReward:false};
    stage.sorties++;
    totals.sorties++;
    for(const enemy of Object.values(sortie.enemies)){
      enemies.set(enemy.model,(enemies.get(enemy.model)??0)+Number(enemy.defeated));
    }
    const result=sortie.result;
    if(result?.outcome==='defeat')totals.defeats++;
    if(result?.outcome==='retreat')totals.retreats++;
    if(result?.outcome!=='victory')continue;
    stage.victories++;
    totals.victories++;
    stage.firstReward ||= result.firstReward;
    const total=result.rounds.reduce((sum,r)=>sum+r,0);
    if(!stage.fastest||total<stage.fastest.total)stage.fastest={total,rounds:result.rounds};
    if(sortie.deployed>0)stage.bestSurvival=Math.max(stage.bestSurvival??0,result.survivors/sortie.deployed);
  }
  const decided=totals.victories+totals.defeats;
  return {stages,totals,winRate:decided?totals.victories/decided:undefined,enemies,
    defeatedTypes:[...enemies.values()].filter(count=>count>0).length,
    totalDefeats:[...enemies.values()].reduce((sum,count)=>sum+count,0)};
}

// Project from a known collection. Unknown slots carry neither an ID nor any detail.
export function encyclopediaEntries<T extends {id:string}>(entries:readonly T[],visible:ReadonlySet<string>) {
  return entries.map(entry=>visible.has(entry.id)?{known:true as const,entry}:{known:false as const,label:'？'});
}
