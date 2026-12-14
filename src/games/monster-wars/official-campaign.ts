import { threeDifficulties } from './three-difficulty';
import { officialUnlocks, unlockedOfficialContent, type CampaignDifficulty } from './official-unlocks';

type Wins = Readonly<Record<string, number>>;
export const campaignDifficulties = threeDifficulties;
export const campaignMissionIds = Array.from({length:40}, (_,index) => 'M'+String(index+1).padStart(2,'0'));
export const officialStageKey = (difficulty:CampaignDifficulty,id:string) => difficulty+':'+id;

const won = (wins:Wins,difficulty:CampaignDifficulty,id:string) =>
  (wins[officialStageKey(difficulty,id)] ?? 0) > 0;

export function campaignProgress(wins:Wins) {
  const byDifficulty = Object.fromEntries(campaignDifficulties.map(difficulty => [
    difficulty, campaignMissionIds.filter(id => won(wins,difficulty,id)).length,
  ])) as Record<CampaignDifficulty,number>;
  const story = campaignMissionIds.filter(id => won(wins,'normal',id)).length;
  return {byDifficulty, story, total:Object.values(byDifficulty).reduce((sum,count)=>sum+count,0)};
}

export function officialStageUnlocked(wins:Wins,difficulty:CampaignDifficulty,id:string):boolean {
  const index=campaignMissionIds.indexOf(id);
  if(index<0)return false;
  if(difficulty==='normal')return index===0||won(wins,'normal',campaignMissionIds[index-1]!);
  if(difficulty==='hard')return won(wins,'normal',id);
  if(difficulty==='inferno')return campaignMissionIds.every(stage=>won(wins,'normal',stage));
  return false;
}

export function canSortieOfficial(
  wins:Wins,difficulty:CampaignDifficulty,id:string,implemented:ReadonlySet<string>,
):boolean {
  return implemented.has(officialStageKey(difficulty,id)) && officialStageUnlocked(wins,difficulty,id);
}

export function reconcileOfficialOwnership<T extends {open:string[];wins:Wins}>(campaign:T):T {
  const open=[...new Set([...campaign.open,...unlockedOfficialContent(campaign.wins)])];
  return open.length===campaign.open.length && open.every((id,index)=>id===campaign.open[index])
    ? campaign : {...campaign,open};
}

// This surface exposes names for the mission reward panel only.
export function firstClearRewardNames(
  difficulty:CampaignDifficulty,id:string,displayName:(item:string,kind:'model'|'W'|'P')=>string|undefined,
):string[] {
  const index=campaignMissionIds.indexOf(id);
  if(index<0)return [];
  return officialUnlocks.flatMap(([item,kind,gateDifficulty,mission])=>{
    if(difficulty!==gateDifficulty||mission!==index+1)return [];
    const name=kind==='model'?item:displayName(item,kind);
    return name?[name]:[];
  });
}
