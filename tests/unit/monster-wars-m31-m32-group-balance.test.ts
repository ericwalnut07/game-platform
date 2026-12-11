import {expect,it} from 'vitest';
import manifest from '../../docs/monster-wars/campaign-balance-v21.json';
import {battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {campaignBossScale,campaignEnemyStats} from '../../src/games/monster-wars/campaign-balance';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {encode,decode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

const scenarios=(['M31','M32'] as const).flatMap(mission=>
  (['hard','inferno'] as const).map(difficulty=>({mission,difficulty})))
  .filter(({mission,difficulty})=>Object.hasOwn(manifest,difficulty+'/'+mission));

it.each(scenarios)('keeps goals and existing saves intact for $mission $difficulty',scenario=>{
  const {mission,difficulty}=scenario;
  const c=directCampaign(mission,difficulty);
  const starting=createBattle(c,mission,difficulty,true);
  const persisted=threeMission(mission,difficulty,21),[persistedLv,persistedScale]=battleEnemyGrowth(persisted,difficulty);
  const fresh={...starting,campaignBalance:21 as const,units:[
    ...starting.units.filter(u=>u.side==='player'),
    ...persisted.enemies.map(p=>unit(p,'enemy',persistedLv,campaignBossScale(p,difficulty,persistedScale,true))),
  ]};
  const prior=threeMission(mission,difficulty,20);
  const now=battleMission(fresh);
  expect(fresh.campaignBalance).toBe(21);
  expect(now).not.toEqual(prior);
  expect([now.goal,now.limit,now.terrain,now.zone,now.deployment,now.facilities,now.defeatTargets,now.bossModel]).toEqual(
    [prior.goal,prior.limit,prior.terrain,prior.zone,prior.deployment,prior.facilities,prior.defeatTargets,prior.bossModel]);
  const currentSlots=[...now.enemies,...now.waves],oldSlots=[...prior.enemies,...prior.waves];
  const byRound=now.waves.reduce<Record<number,number>>((out,w)=>{
    out[w.round]=(out[w.round]??0)+1;return out;
  },{});
  expect(Object.values(byRound).every(n=>n>=2)).toBe(true);
  expect(new Set(currentSlots.map(p=>p.model))).toEqual(new Set(oldSlots.map(p=>p.model)));
  if(mission==='M32'){
    expect(currentSlots).toHaveLength(oldSlots.length);
    expect(now.waves.filter(w=>/-W0[1-6]$/.test(w.id)).map(w=>w.round)).toEqual([5,5,5,5,5,5]);
  }
  const original=new Map(oldSlots.map(p=>[p.id,p]));
  const [lv,scale]=battleEnemyGrowth(prior,difficulty);
  expect(battleEnemyGrowth(now,difficulty)).toEqual([lv,scale]);
  for(const p of [...now.enemies,...now.waves]){
    const before=original.get(p.id)!;
    expect(p.model).toBe(before.model);
    expect(campaignEnemyStats(p,difficulty,21)).toEqual(campaignEnemyStats(before,difficulty,20));
    expect(campaignBossScale(p,difficulty,scale,true)).toBe(campaignBossScale(before,difficulty,scale,true));
  }
  for(const w of now.waves){
    const before=prior.waves.find(p=>p.id===w.id);
    if(before)expect([w.required,w.requiredForEarlyWin]).toEqual([before.required,before.requiredForEarlyWin]);
    else if(mission==='M31')expect(w.requiredForEarlyWin).toBe(true);
  }
  const previous={...fresh,campaignBalance:20 as const,units:[
    ...prior.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true))),
    ...fresh.units.filter(u=>u.side==='player'),
  ]};
  for(const [state,layout] of [[previous,prior],[fresh,now]] as const){
    const resumed=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m31-m32-group-revision',undefined,scenario),'official',scenario).payload.battle!;
    expect(resumed).toEqual(state);
    expect(battleMission(resumed)).toEqual(layout);
  }
  expect(threeMission(mission,'normal')).toEqual(threeMission(mission,'normal',mission==='M31'?9:2));
});
