import type { BattleEvent } from './battle-state';
import type { Campaign } from './campaign';
import { models } from './catalog';
import { missionIds, missionFor } from './missions';

export const enemyModels=Object.keys(models).filter(id=>id!=='facility'&&!models[id]?.slots);
const prototypeEnemies=new Set(missionIds.flatMap(id=>{
  const mission=missionFor(id);
  return [...mission.enemies,...mission.waves].map(unit=>unit.model);
}));
export const campaignEnemyModels=(campaign:Campaign)=>
  campaign.edition==='official'?enemyModels:enemyModels.filter(id=>prototypeEnemies.has(id));
export const unlockedModels=(campaign:Campaign)=>campaign.open.filter(id=>!!models[id]?.slots);
export function discover(campaign:Campaign,events:readonly BattleEvent[]):Campaign {
  const seen=new Set(campaign.bestiary??[]);
  const previous=seen.size;
  for(const e of events)if(e.kind==='defeat'&&e.playerCredit&&enemyModels.includes(e.model))seen.add(e.model);
  return seen.size===previous?campaign:{...campaign,bestiary:[...seen]};
}
