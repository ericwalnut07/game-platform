import {expect,it} from 'vitest';
import {battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {decode,encode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

it('regroups all 29 M27 Inferno placements without changing the deadline or prior saves',()=>{
  const mission='M27',difficulty='inferno',scenario={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty);
  const starting=createBattle(c,mission,difficulty,true);
  const before=threeMission(mission,difficulty,23), layout=threeMission(mission,difficulty,24);
  const [groupLv,groupScale]=battleEnemyGrowth(layout,difficulty);
  const fresh={...starting,campaignBalance:24 as const,units:[
    ...starting.units.filter(u=>u.side==='player'),
    ...layout.enemies.map(p=>unit(p,'enemy',groupLv,campaignBossScale(p,difficulty,groupScale,true))),
  ]};
  const now=battleMission(fresh);
  expect(fresh.campaignBalance).toBe(24);
  expect([before.enemies.length,before.waves.length,now.enemies.length,now.waves.length]).toEqual([17,12,5,24]);
  expect([now.goal,now.limit,now.deployment,now.terrain]).toEqual(['clear',20,before.deployment,before.terrain]);
  const byId=(m:typeof now)=>new Map([...m.enemies,...m.waves].map(({id,model,at,facing})=>[id,{model,at,facing}]));
  expect(byId(now)).toEqual(byId(before));
  expect(now.waves.reduce<Record<number,number>>((out,w)=>{
    expect(w.required).toBe(true);
    out[w.round]=(out[w.round]??0)+1;
    return out;
  },{})).toEqual({3:8,6:8,9:8});
  const [lv,scale]=battleEnemyGrowth(before,difficulty);
  const historical={...fresh,campaignBalance:23 as const,units:[
    ...before.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true))),
    ...fresh.units.filter(u=>u.side==='player'),
  ]};
  for(const [battle,expected] of [[historical,before],[fresh,now]] as const){
    const resumed=decode(encode({campaign:{...c,nextBattle:2},battle},'m27-regrouped',undefined,scenario),'official',scenario).payload.battle!;
    expect(resumed).toEqual(battle);
    expect(battleMission(resumed)).toEqual(expected);
  }
  expect(threeMission(mission,'normal')).toEqual(threeMission(mission,'normal',23));
  expect(threeMission(mission,'hard')).toEqual(threeMission(mission,'hard',23));
});
