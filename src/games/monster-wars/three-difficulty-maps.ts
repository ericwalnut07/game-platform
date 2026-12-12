import {campaignBattleLayout,type CampaignMapTuning} from './campaign-balance';
import { z } from 'zod';
import chapter1 from '../../../docs/monster-wars/three-difficulty-maps-chapter-1-proposal.json';
import chapter2 from '../../../docs/monster-wars/three-difficulty-maps-chapter-2-proposal.json';
import chapter3 from '../../../docs/monster-wars/three-difficulty-maps-chapter-3-proposal.json';
import chapter4 from '../../../docs/monster-wars/three-difficulty-maps-chapter-4-proposal.json';
import chapter5 from '../../../docs/monster-wars/three-difficulty-maps-chapter-5-proposal.json';
import { models } from './catalog';
import { resolveHardEnemy } from './hard-missions';
import type { Mission, Placement } from './types';
import type { ThreeDifficulty } from './three-difficulty';

const number=z.number().int().nonnegative();
const cell=z.tuple([number,number]);
const rectangle=z.tuple([number,number,number,number]);
const direction=z.union([z.literal(0),z.literal(1),z.literal(2),z.literal(3)]);
const layoutUnit=z.object({id:z.string(),k:z.string(),x:number,y:number,d:direction,l:z.enum(['g','a','b']),
  pri:z.union([z.boolean(),z.enum(['A','B'])]).optional()});
const facility=z.object({x:number,y:number,hp:number,def:number});
const wave=z.object({id:z.string(),type:z.enum(['fixed','composite']),earliest:number,latest:number,slots:z.array(z.string()),
  residual:number.optional(),after:number.optional(),modelAfter:z.record(z.string(),number).optional()});
const map=z.object({
  m:z.string(),difficulty:z.enum(['Normal','Hard','Inferno']),n:number,limit:number,
  win:z.enum(['all','defense','targets','escort','line']),
  z:z.array(z.union([rectangle,z.tuple([number,number,number,number,z.enum(['g','a','both'])])])),
  terrain:z.partialRecord(z.enum(['road','forest','rubble','building','mountain','water','fort']),z.array(rectangle)),
  initial:z.array(layoutUnit),reinforcements:z.array(layoutUnit.extend({
    r:number,alt:z.tuple([cell,cell]),required:z.boolean(),requiredForEarlyWin:z.boolean().optional(),
  })),
  waves:z.array(wave),targets:z.array(z.string()).optional(),lineTarget:z.string().optional(),lineY:number.optional(),
  airZone:number.optional(),minGround:number.optional(),minAir:number.optional(),
  facility:facility.optional(),facilities:z.array(facility.extend({id:z.string()})).optional(),spawnMinDistance:number.optional(),
  transport:z.object({start:z.tuple([z.number().int(),z.number().int(),z.union([z.literal(0),z.literal(1),z.literal(2),z.literal(3)])]),
    route:z.array(z.tuple([z.number().int(),z.number().int(),z.union([z.literal(0),z.literal(1),z.literal(2),z.literal(3)])])),
    exit:z.tuple([z.number().int(),z.number().int(),z.number().int(),z.number().int()]),hp:z.number().int(),def:z.number().int(),
    spawnMinDistance:z.number().int(),priority:z.array(z.string()),spawnPriority:z.array(z.string())}).optional(),carrierGeneration:z.object({interval:number.positive(),perHangar:number.positive(),aliveCap:number.positive(),
    modelByHangar:z.tuple([z.enum(['R10','R11']),z.enum(['R10','R11'])])}).optional(),
  bossActions:z.tuple([number,number,number,number]).optional(),
});
const chapter=z.object({status:z.literal('adopted-static-coordinate-checked-not-core-verified'),maps:z.array(map)});
type MapRow=z.infer<typeof map>;
type DelayedSlot={id:string;alt:[z.infer<typeof cell>,z.infer<typeof cell>]};
const delayedWaves:Record<string,{round:number;slots:DelayedSlot[]}>={
  'M10-Normal':{round:6,slots:[{id:'M10-N-E03',alt:[[15,3],[17,3]]}]},
  'M12-Normal':{round:5,slots:[{id:'M12-N-E01',alt:[[4,3],[6,3]]}]},
  'M20-Hard':{round:6,slots:[{id:'M20-H-E13',alt:[[5,10],[7,10]]}]},
  'M31-Normal':{round:6,slots:[{id:'M31-N-E07',alt:[[21,24],[21,22]]},{id:'M31-N-E11',alt:[[20,23],[21,24]]}]},
  'M31-Hard':{round:6,slots:[{id:'M31-H-E08',alt:[[21,24],[22,24]]},{id:'M31-H-E15',alt:[[20,23],[21,24]]}]},
};

function applyCampaignTuning(row:MapRow):MapRow{
  const key=row.m+'-'+row.difficulty;
  const delay=Object.hasOwn(delayedWaves,key)?delayedWaves[key]:undefined;
  if(delay){
    const ids=delay.slots.map(s=>s.id);
    const reinforcement=delay.slots.map(({id,alt})=>{
      const unit=row.initial.find(u=>u.id===id);
      if(!unit)throw Error('初期配置に調整対象がありません '+id);
      return {...unit,r:delay.round,alt,required:row.win==='all',
        ...(row.win==='defense'?{requiredForEarlyWin:true}:{})};
    });
    const t=row.transport;
    return map.parse({...row,initial:row.initial.filter(u=>!ids.includes(u.id)),
      reinforcements:[...row.reinforcements,...reinforcement].sort((a,b)=>a.r-b.r),
      waves:[...row.waves,{id:ids[0]+'-delayed-wave',type:'fixed',earliest:delay.round,latest:delay.round,slots:ids}]
        .sort((a,b)=>a.earliest-b.earliest),
      ...(t?{transport:{...t,priority:t.priority.filter(id=>!ids.includes(id)),
        spawnPriority:[...t.spawnPriority,...t.priority.filter(id=>ids.includes(id))]}}:{}),
    });
  }
  if(key==='M40-1-Hard')return {...row,limit:18};
  if(key==='M40-2-Normal')return map.parse({...row,z:row.z.map(([x,y,r,b,layer])=>
    layer?[x-1,y,r+1,b,layer]:[x-1,y,r+1,b])});
  return row;
}

export const adoptedMaps=[chapter1,chapter2,chapter3,chapter4,chapter5].flatMap(raw=>chapter.parse(raw).maps.map(applyCampaignTuning));
const index=new Map(adoptedMaps.map(m=>[m.difficulty.toLowerCase()+':'+m.m,m]));
export const threeMap=(id:string,d:ThreeDifficulty)=>index.get(d+':'+id);
export const resolveThreeEnemy=(key:string)=>key==='P'?'bioPillar':key==='RS'?'resistStriker':resolveHardEnemy(key);

function place(row:z.infer<typeof layoutUnit>):Placement{
  const model=resolveThreeEnemy(row.k);
  if(!model)throw Error('未登録の敵 '+row.k+' '+row.id);
  const m=models[model]!;
  const layer=m.airCells?.length?'b':m.layer==='air'?'a':'g';
  if(layer!==row.l&&!(m.airMove&&row.l==='a'))throw Error('敵の占有層不一致 '+row.id);
  return {id:row.id,model,at:[row.x,row.y],facing:row.d,
    ...(m.airMove&&row.l==='a'?{flightLayer:'air' as const}:{}),
    ...(row.pri?{priority:true}:{}),
    ...(typeof row.pri==='string'?{priorityFacility:row.pri}:{})};
}

function stockThreeMission(id:string,d:ThreeDifficulty):Mission{
  const row=threeMap(id,d);
  if(!row)throw Error('戦場がありません '+d+':'+id);
  const zones=row.z.map(([x,y,r,b,layer],i)=>({area:[x,y,r,b] as [number,number,number,number],
    ...(row.airZone!==undefined?{layer:i===row.airZone?'air' as const:'ground' as const}:layer==='g'||layer==='a'?{layer:layer==='g'?'ground' as const:'air' as const}:{})}));
  const [first,...others]=row.targets??[];
  const targets=first?[first,...others] as [string,...string[]]:undefined;
  const facilities=(row.facilities??(row.facility?[{...row.facility,id:'facility'}]:[]))
    .map(f=>({id:f.id,name:'防衛施設 '+(f.id==='facility'?'':f.id),at:[f.x,f.y] as [number,number],hp:f.hp,def:f.def}));
  const goal=row.win==='escort'?'escort':row.win==='defense'?'defend':targets?'boss':'clear';
  const t=row.transport,pose=([x,y,facing]:NonNullable<typeof t>['start'])=>({at:[x,y] as [number,number],facing});
  const escort=t?{start:pose(t.start),route:t.route.map(pose),exit:t.exit,hp:t.hp,def:t.def,spawnMinDistance:t.spawnMinDistance}:undefined;
  const enemyPlacement=(enemy:Parameters<typeof place>[0])=>({
    ...place(enemy),...(t?[...t.priority,...t.spawnPriority].includes(enemy.id)?{priorityFacility:'transport'}:{}:{}),
  });
  const waveBySlot=new Map(row.waves.flatMap(w=>w.slots.map(id=>[id,w] as const)));
  return {formal:true,name:id==='M40-2'?'M40 第2段階 ジェネシオン戦':id==='M40-1'?'M40 第1段階 前衛部隊':id,
    number:Number(id.slice(1,3)),size:row.n,limit:row.limit,zone:zones[0]!.area,terrain:row.terrain,goal,
    briefing:row.win==='escort'?'輸送車を護衛':goal==='defend'?'防衛施設を守り切る':goal==='boss'?'指定対象をすべて撃破':'必須増援を含む敵を全滅',
    deployment:{zones,minGround:row.minGround??0,minAir:row.minAir??0},
    enemies:row.initial.map(enemyPlacement),waves:row.reinforcements.map(w=>{
      const trigger=waveBySlot.get(w.id);
      if(!trigger)throw Error('増援波がありません '+w.id);
      return {...enemyPlacement(w),round:w.r,alternatives:w.alt,required:w.required,trigger,
        ...(w.requiredForEarlyWin===undefined?{}:{requiredForEarlyWin:w.requiredForEarlyWin})};
    }),
    ...(targets?{defeatTargets:targets}:{}),
    ...(row.lineTarget&&row.lineY!==undefined?{defenseLine:{target:row.lineTarget,southFromY:row.lineY}}:{}),
    ...(facilities.length?{facilities}:{}),
    ...(row.spawnMinDistance===undefined?{}:{facilitySpawnDistance:row.spawnMinDistance}),
    ...(row.bossActions?{bossActions:row.bossActions}:{}),
    ...(escort?{escort}:{}),
    ...(row.carrierGeneration?{carrierGeneration:row.carrierGeneration}:{}),
  };
}

export function threeMission(id:string,d:ThreeDifficulty,tuning:CampaignMapTuning=true):Mission{
  const m=stockThreeMission(id,d);
  return tuning?campaignBattleLayout(m,id,d,tuning===true?undefined:tuning):m;
}
