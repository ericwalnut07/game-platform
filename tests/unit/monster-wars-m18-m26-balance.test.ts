import {expect,it} from 'vitest';
import {battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {decode,encode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

it.each([
  ['M18','hard',30,6,16,'clear'],
  ['M18','inferno',32,5,18,'clear'],
  ['M26','inferno',18,3,26,'boss'],
] as const)('preserves revision 24 regrouping and save compatibility for %s %s',(mission,difficulty,total,initial,limit,goal)=>{
  const scenario={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
  if(mission==='M18'&&difficulty==='inferno')fresh.campaignBalance=24;
  const old=threeMission(mission,difficulty,23),now=battleMission(fresh);
  expect([fresh.campaignBalance,now.enemies.length,now.enemies.length+now.waves.length]).toEqual([24,initial,total]);
  expect([now.goal,now.limit,now.defeatTargets,now.deployment,now.terrain]).toEqual([goal,limit,old.defeatTargets,old.deployment,old.terrain]);
  const units=(m:typeof now)=>[...m.enemies,...m.waves].map(({id,model})=>id+':'+model).sort();
  expect(units(now)).toEqual(units(old));
  expect(now.waves.every(w=>w.required===(goal==='clear'))).toBe(true);
  if(mission==='M26'){
    expect(now.enemies.find(u=>u.model==='R17')?.at).toEqual([12,10]);
    expect(now.waves.reduce<Record<number,number>>((n,w)=>{n[w.round]=(n[w.round]??0)+1;return n;},{}))
      .toEqual({3:3,4:3,5:3,7:3,8:3});
  }
  const [lv,scale]=battleEnemyGrowth(old,difficulty);
  const previous={...fresh,campaignBalance:23 as const,units:[
    ...old.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true))),
    ...fresh.units.filter(u=>u.side==='player'),
  ]};
  for(const [state,layout] of [[previous,old],[fresh,now]] as const){
    const resumed=decode(encode({campaign:{...c,nextBattle:2},battle:state},'inferno-24-layout',undefined,scenario),'official',scenario).payload.battle!;
    expect(resumed).toEqual(state);
    expect(battleMission(resumed)).toEqual(layout);
  }
  expect(threeMission(mission,'normal')).toEqual(threeMission(mission,'normal',23));
  if(mission==='M26')expect(threeMission(mission,'hard')).toEqual(threeMission(mission,'hard',23));
});
