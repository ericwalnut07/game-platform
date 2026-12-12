import type {CampaignMapTuning} from './campaign-balance';
import { isThreeDifficulty } from './three-difficulty';
import { threeMission } from './three-difficulty-maps';
import { z } from 'zod';
import source from '../../../docs/monster-wars/chapter-five-maps-draft.json';
import { battleLayout, composeHardMission, hardStages } from './hard-missions';
import type { Difficulty, Mission } from './types';

const coordinate=z.number().int().nonnegative();
const rectangle=z.tuple([coordinate,coordinate,coordinate,coordinate]);
const mapSchema=z.object({
  m:z.enum(['M40-1','M40-2']),
  n:coordinate.positive(),
  limit:coordinate.positive(),
  z:z.tuple([z.tuple([coordinate,coordinate,coordinate,coordinate,z.literal('both')])]),
  t:z.partialRecord(z.enum(['road','rubble']),z.array(rectangle)),
  win:z.enum(['all','targets']),
  versions:z.object({
    E:battleLayout.pick({e:true,w:true,targets:true}),
    N:battleLayout.pick({e:true,w:true,targets:true}),
  }),
});

const layouts=source.maps.filter(map=>map.m==='M40-1'||map.m==='M40-2').map(map=>mapSchema.parse(map));

export function missionFortyStage(difficulty:Difficulty,stage:1|2,tuning:CampaignMapTuning=true):Mission {
  const id=stage===1?'M40-1':'M40-2';
  if(isThreeDifficulty(difficulty))return threeMission(id,difficulty,tuning);
  const map=layouts.find(layout=>layout.m===id);
  if(!map)throw Error('M40の戦場データがありません: '+id);
  const [[left,top,right,bottom]]=map.z;
  const base:Mission={
    name:stage===1?'M40 前衛戦':'M40 ジェネシオン戦',
    number:40,size:map.n,limit:map.limit,zone:[left,top,right,bottom],
    terrain:map.t,enemies:[],waves:[],goal:stage===1?'clear':'boss',
    briefing:stage===1?'必須増援を含む敵を全滅':'ジェネシオンを撃破',
  };
  const layout={
    m:id,n:map.n,limit:map.limit,win:map.win,...map.versions.E,
  };
  if(!layout)throw Error('M40のHard配置がありません: '+id);
  return composeHardMission(base,layout);
}
