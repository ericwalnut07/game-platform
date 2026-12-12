import {expect,it} from 'vitest';
import {battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {occupied,placement} from '../../src/games/monster-wars/grid';
import {decode,encode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

it.each([
  ['hard', [18,16], 8359, {'3':3,'5':4,'6':4,'8':4,'10':4}, 24],
  ['inferno', [13,14], 10899, {'3':3,'6':8,'7':3,'9':2,'10':5}, 24],
] as const)('keeps every enemy slot and starts the new M38 %s waves together', (difficulty,xy,hp,groupCounts,total)=>{
  const mission='M38',scenario={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty),started=createBattle(c,mission,difficulty,true);
  const base=threeMission(mission,difficulty,17),[baseLv,baseScale]=battleEnemyGrowth(base,difficulty);
  const fresh={...started,campaignBalance:17 as const,units:[
    ...base.enemies.map(p=>unit(p,'enemy',baseLv,campaignBossScale(p,difficulty,baseScale,true))),
    ...started.units.filter(u=>u.side==='player'),
  ]};
  const now=battleMission(fresh),prior=threeMission(mission,difficulty,2);
  expect(fresh.campaignBalance).toBe(17);
  expect([now.goal,now.limit,now.deployment,now.terrain,now.defeatTargets])
    .toEqual([prior.goal,prior.limit,prior.deployment,prior.terrain,prior.defeatTargets]);
  const positions=(m:typeof now)=>[...m.enemies,...m.waves].map(u=>[u.id,u.model,u.facing]).sort();
  expect(positions(now)).toHaveLength(total);
  expect(positions(now)).toEqual(positions(prior));
  const bossId=now.defeatTargets![0],boss=[...now.enemies,...now.waves].find(u=>u.id===bossId)!;
  expect(boss.at).toEqual(xy);
  const [lv,scale]=battleEnemyGrowth(now,difficulty);
  expect(unit(boss,'enemy',lv,campaignBossScale(boss,difficulty,scale,true)).maxHp).toBe(hp);
  expect(placement(fresh,boss.model,boss,occupied(fresh,boss.id))).toBe(true);
  expect(now.waves.reduce<Record<string,number>>((n,w)=>{n[w.round]=(n[w.round]??0)+1;return n;},{})).toEqual(groupCounts);
  if(difficulty==='inferno')expect(now.waves.find(u=>u.id===bossId)).toMatchObject({round:6,required:true});
  else expect(fresh.units.find(u=>u.id===bossId)?.maxHp).toBe(hp);
  const old={...fresh,campaignBalance:2 as const,units:[...prior.enemies.map(u=>unit(u,'enemy',lv,campaignBossScale(u,difficulty,scale,true))),...fresh.units.filter(u=>u.side==='player')]};
  for(const [battle,map] of [[old,prior],[fresh,now]] as const){
    const restored=decode(encode({campaign:{...c,nextBattle:2},battle},'m38-v17',undefined,scenario),'official',scenario).payload.battle!;
    expect(restored).toEqual(battle);
    expect(battleMission(restored)).toEqual(map);
  }
  expect(threeMission(mission,'normal',2)).toEqual(threeMission(mission,'normal'));
});
