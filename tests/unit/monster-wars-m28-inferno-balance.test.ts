import {expect,it} from 'vitest';
import {battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {decode,encode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

it('groups M28 Inferno escorts without changing the carrier or existing saves',()=>{
  const mission='M28',difficulty='inferno',scenario={mission,difficulty} as const;
  const campaign=directCampaign(mission,difficulty);
  const fresh=createBattle(campaign,mission,difficulty,true);
  const old=threeMission(mission,difficulty,2),now=battleMission(fresh);
  expect([fresh.campaignBalance,now.enemies.length,now.waves.length]).toEqual([23,7,10]);
  expect([now.goal,now.limit,now.defeatTargets,now.terrain,now.deployment,now.carrierGeneration])
    .toEqual(['boss',24,old.defeatTargets,old.terrain,old.deployment,old.carrierGeneration]);
  const initialCarrier=old.enemies.find(u=>u.model==='R19')!;
  expect(now.enemies.find(u=>u.id===initialCarrier.id)).toEqual({...initialCarrier,at:[11,7]});
  const sorted=(m:typeof now)=>[...m.enemies,...m.waves].map(u=>u.id+':'+u.model).sort();
  expect(sorted(now)).toEqual(sorted(old));
  expect(now.waves.reduce<Record<number,number>>((n,w)=>{
    expect(w.required).toBe(false);
    n[w.round]=(n[w.round]??0)+1;
    return n;
  },{})).toEqual({2:4,4:3,6:3});
  const [lv,scale]=battleEnemyGrowth(old,difficulty);
  const previous={...fresh,campaignBalance:2 as const,units:[
    ...old.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true))),
    ...fresh.units.filter(u=>u.side==='player'),
  ]};
  for(const [state,layout] of [[previous,old],[fresh,now]] as const){
    const resumed=decode(encode({campaign:{...campaign,nextBattle:2},battle:state},'m28-group-revision',undefined,scenario),'official',scenario).payload.battle!;
    expect(resumed).toEqual(state);
    expect(battleMission(resumed)).toEqual(layout);
  }
  expect(threeMission(mission,'normal')).toEqual(threeMission(mission,'normal',8));
  expect(threeMission(mission,'hard')).toEqual(threeMission(mission,'hard',2));
});
