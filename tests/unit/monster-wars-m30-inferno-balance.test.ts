import {expect,it} from 'vitest';
import {battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {encode,decode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

it.each([
  ['inferno',27,27,5,{'3':4,'5':7,'8':3,'9':4,'12':4}],
] as const)('uses grouped and mandatory M30 %s waves for new sorties only',(difficulty,before,after,initial,waves)=>{
  const mission='M30',scenario={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty);
  const starting=createBattle(c,mission,difficulty,true);
  const persisted=threeMission(mission,difficulty,22),[persistedLv,persistedScale]=battleEnemyGrowth(persisted,difficulty);
  const fresh={...starting,campaignBalance:22 as const,units:[
    ...starting.units.filter(u=>u.side==='player'),
    ...persisted.enemies.map(p=>unit(p,'enemy',persistedLv,campaignBossScale(p,difficulty,persistedScale,true))),
  ]};
  const old=threeMission(mission,difficulty,2),now=battleMission(fresh);
  const count=(m:typeof now)=>m.enemies.length+m.waves.length;
  expect([fresh.campaignBalance,count(old),count(now),now.enemies.length]).toEqual([22,before,after,initial]);
  expect([now.goal,now.limit,now.deployment,now.terrain]).toEqual(['clear',22,old.deployment,old.terrain]);
  expect(now.waves.reduce<Record<number,number>>((n,w)=>{
    expect(w.required).toBe(true);
    n[w.round]=(n[w.round]??0)+1;
    return n;
  },{})).toEqual(waves);
  expect(now.waves.filter(w=>w.model==='B02'&&w.required)).toHaveLength(4);
  const priorModels=new Map([...old.enemies,...old.waves].map(u=>[u.id,u.model]));
  for(const u of [...now.enemies,...now.waves])expect(priorModels.get(u.id)).toBe(u.model);

  const [lv,scale]=battleEnemyGrowth(old,difficulty);
  const previous={...fresh,campaignBalance:2 as const,units:[
    ...old.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true))),
    ...fresh.units.filter(u=>u.side==='player'),
  ]};
  for(const [state,layout] of [[previous,old],[fresh,now]] as const){
    const resumed=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m30-group-revision',undefined,scenario),'official',scenario).payload.battle!;
    expect(resumed).toEqual(state);
    expect(battleMission(resumed)).toEqual(layout);
  }
  expect(threeMission(mission,'normal')).toEqual(threeMission(mission,'normal',11));
  expect(threeMission(mission,'hard')).toEqual(threeMission(mission,'hard',21));
});
