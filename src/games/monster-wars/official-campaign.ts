import { officialUnlocks, unlockedOfficialContent, type CampaignDifficulty } from './official-unlocks';

type Wins = Readonly<Record<string, number>>;
export const campaignDifficulties = ['easy','normal','hard','hardest','inferno'] as const satisfies readonly CampaignDifficulty[];
export const campaignMissionIds = Array.from({length:40}, (_,index) => 'M'+String(index+1).padStart(2,'0'));
const prerequisites = {hard:'easy',hardest:'normal',inferno:'hard'} as const;
export const officialStageKey = (difficulty:CampaignDifficulty,id:string) => difficulty+':'+id;

const won = (wins:Wins,difficulty:CampaignDifficulty,id:string) =>
  (wins[officialStageKey(difficulty,id)] ?? 0) > 0;

export function campaignProgress(wins:Wins) {
  const byDifficulty = Object.fromEntries(campaignDifficulties.map(difficulty => [
    difficulty, campaignMissionIds.filter(id => won(wins,difficulty,id)).length,
  ])) as Record<CampaignDifficulty,number>;
  const story = campaignMissionIds.filter(id => won(wins,'easy',id) || won(wins,'normal',id)).length;
  return {byDifficulty, story, total:Object.values(byDifficulty).reduce((sum,count)=>sum+count,0)};
}

export function officialStageUnlocked(wins:Wins,difficulty:CampaignDifficulty,id:string):boolean {
  const index=campaignMissionIds.indexOf(id);
  if(index<0)return false;
  if(difficulty==='easy'||difficulty==='normal'){
    const previous=campaignMissionIds[index-1];
    return index===0 || (previous!==undefined && (won(wins,'easy',previous)||won(wins,'normal',previous)));
  }
  return campaignMissionIds.every(stage=>won(wins,prerequisites[difficulty],stage));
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
