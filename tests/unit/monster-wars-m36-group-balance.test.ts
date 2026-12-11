import {expect,it} from 'vitest';
import {campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {encode,decode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

it.each([
  ['hard',39,30,5,22,{'2':3,'5':8,'8':5,'9':5,'12':4}],
  ['inferno',40,32,15,24,{'5':6,'9':6,'12':5}],
] as const)('keeps grouped, required M36 %s waves on new sorties only',(difficulty,before,after,initial,limit,waves)=>{
  const mission='M36',scenario={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty),started=createBattle(c,mission,difficulty,true);
  const base=threeMission(mission,difficulty,18),[baseLv,baseScale]=battleEnemyGrowth(base,difficulty);
  const fresh={...started,campaignBalance:18 as const,units:[
    ...base.enemies.map(p=>unit(p,'enemy',baseLv,campaignBossScale(p,difficulty,baseScale,true))),
    ...started.units.filter(u=>u.side==='player'),
  ]};
  const now=battleMission(fresh),old=threeMission(mission,difficulty,2);
  expect(fresh.campaignBalance).toBe(18);
  expect(now.enemies.length).toBe(initial);
  expect(old.enemies.length+old.waves.length).toBe(before);
  expect(now.enemies.length+now.waves.length).toBe(after);
  expect(now.goal).toBe('clear');
  expect(now.limit).toBe(limit);
  expect(now.terrain).toEqual(old.terrain);
  expect(now.deployment).toEqual(old.deployment);
  expect(now.waves.every(w=>w.required)).toBe(true);
  expect(now.waves.reduce<Record<number,number>>((n,w)=>{n[w.round]=(n[w.round]??0)+1;return n;},{})).toEqual(waves);
  const priorById=new Map([...old.enemies,...old.waves].map(u=>[u.id,u.model]));
  for(const u of [...now.enemies,...now.waves])expect(priorById.get(u.id)).toBe(u.model);
  const [lv,scale]=battleEnemyGrowth(old,difficulty);
  const previous={...fresh,campaignBalance:2 as const,units:[
    ...old.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true))),
    ...fresh.units.filter(u=>u.side==='player'),
  ]};
  for(const [state,layout] of [[previous,old],[fresh,now]] as const){
    const resumed=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m36-wave-revision',undefined,scenario),'official',scenario).payload.battle!;
    expect(resumed).toEqual(state);
    expect(battleMission(resumed)).toEqual(layout);
  }
  expect(threeMission(mission,'normal')).toEqual(threeMission(mission,'normal',9));
});
