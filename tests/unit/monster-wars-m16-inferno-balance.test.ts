import {expect,it} from 'vitest';
import {act,command} from '../../src/games/monster-wars/battle';
import {battleEnemyGrowth,battleMission,campaignEnemy,createBattle} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {campaignBalanceVersionFor,campaignEnemyStats} from '../../src/games/monster-wars/campaign-balance';
import {cellsOf,placement} from '../../src/games/monster-wars/grid';
import {missionFor,missionTerrain} from '../../src/games/monster-wars/missions';
import {decode,encode} from '../../src/games/monster-wars/save';

it('applies only the adopted M16 Inferno formation and preserves the earlier save map',()=>{
  const mission='M16',difficulty='inferno',scenario={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty), fresh=createBattle(c,mission,difficulty,true);
  const accepted=missionFor(mission,undefined,difficulty,32);
  const [legacyLv,legacyScale]=battleEnemyGrowth(accepted,difficulty);
  const b={...fresh,campaignBalance:32 as const,units:[...fresh.units.filter(u=>u.side==='player'),
    ...accepted.enemies.map(e=>campaignEnemy(e,legacyLv,difficulty,legacyScale,32,'B',3,fresh.earlyEnemyBoost))]};
  const m=battleMission(b), old=missionFor(mission,undefined,difficulty,2);
  expect(b.campaignBalance).toBe(32);
  const previous=missionFor(mission,undefined,difficulty,30);
  expect(m.enemies.filter(e=>e.id.includes('-extra')).map(e=>[e.model,e.at])).toEqual([['K31',[7,14]],['K11',[12,13]]]);
  expect({...m,enemies:m.enemies.filter(e=>!e.id.includes('-extra'))}).toEqual(previous);
  expect(m.enemies.filter(e=>e.model==='K06').map(e=>[e.id,e.at])).toEqual([
    ['M16-I-E05',[7,10]],['M16-I-E06',[11,10]],
  ]);
  expect(m.waves.map(e=>[e.model,e.at,e.round,e.trigger?.earliest,e.trigger?.slots])).toEqual([
    ['K06',[8,12],2,2,['M16-I-W01','M16-I-W02']],
    ['K06',[10,12],2,2,['M16-I-W01','M16-I-W02']],
  ]);
  expect([m.enemies.length,m.waves.length,m.limit,m.defeatTargets,m.terrain,m.deployment]).toEqual([
    old.enemies.length+2,old.waves.length,old.limit,old.defeatTargets,old.terrain,old.deployment,
  ]);
  const board={size:m.size,terrain:missionTerrain(m),units:[]};
  const reserved=new Set<string>();
  for(const unit of [...m.enemies,...m.waves]){
    expect(placement(board,unit.model,unit,reserved),unit.id).toBe(true);
    cellsOf({...unit,hp:1}).forEach(cell=>reserved.add(cell.layer+':'+cell.at));
  }
  const bosses=b.units.filter(u=>m.defeatTargets?.includes(u.id));
  expect(bosses.map(u=>u.maxHp)).toEqual([11557,10401]);
  expect(bosses.every(u=>campaignEnemyStats(u,difficulty,32)?.atkFactor===1.1)).toBe(true);
  expect(campaignBalanceVersionFor(mission,'hard')).not.toBe(32);
  expect(campaignBalanceVersionFor(mission,'normal')).not.toBe(32);
  const saved=(battle:typeof b)=>decode(encode({campaign:{...c,nextBattle:b.id+1},battle},'M16',undefined,scenario),'official',scenario).payload.battle!;
  const [enemyLevel,scale]=battleEnemyGrowth(old,difficulty);
  const oldMap={...b,campaignBalance:2 as const,units:[...old.enemies.map(e=>campaignEnemy(e,enemyLevel,difficulty,scale,2)),...b.units.filter(u=>u.side==='player')]};
  expect(battleMission(saved(oldMap))).toEqual(old);
  const revision30={...b,campaignBalance:30 as const,units:b.units.filter(u=>!u.id.includes('-extra'))};
  expect(battleMission(saved(revision30))).toEqual(previous);
  let active=saved(b);
  for(let i=0;i<6&&!active.result&&active.round<3;i++)active=act(active,command(active,{type:'end'}))!;
  expect(active.spawned).toEqual(['M16-I-W01','M16-I-W02']);
  expect(saved(active).spawned).toEqual(active.spawned);
});

it('deploys the revised seven-enemy wave and retains the same boss stats and victory target',()=>{
  const mission='M16',difficulty='inferno',scenario={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty), b=createBattle(c,mission,difficulty,true);
  const old=missionFor(mission,undefined,difficulty,32), m=battleMission(b);
  expect(b.campaignBalance).toBe(38);
  expect(m).toEqual({...old,enemies:m.enemies,waves:m.waves});
  expect(m.enemies).toHaveLength(10);
  expect(m.waves.map(e=>e.model)).toEqual(['K06','K06','K16','K16','K31','K31','K11']);
  expect(m.waves.every(w=>w.round===2&&w.trigger?.earliest===2&&w.trigger?.latest===2)).toBe(true);
  expect(m.waves.every(w=>w.trigger?.slots.join()===m.waves.map(w=>w.id).join())).toBe(true);
  expect(m.waves.find(w=>w.id==='M16-I-extra4')?.at).toEqual([16,16]);
  const board={size:m.size,terrain:missionTerrain(m),units:[]};
  for(const group of [m.enemies,m.waves]){
    const used=new Set<string>();
    for(const u of group){
      expect(placement(board,u.model,u,used),u.id).toBe(true);
      cellsOf({...u,hp:1}).forEach(cell=>used.add(cell.layer+':'+cell.at));
    }
  }
  for(const u of b.units.filter(u=>m.defeatTargets?.includes(u.id))){
    expect(campaignEnemyStats(u,difficulty,38)).toEqual(campaignEnemyStats(u,difficulty,32));
  }
  let active=b;
  for(let i=0;i<6&&!active.result&&active.round<3;i++)active=act(active,command(active,{type:'end'}))!;
  expect([...active.spawned].sort()).toEqual(m.waves.map(w=>w.id).sort());
  const saved=decode(encode({campaign:{...c,nextBattle:b.id+1},battle:active},mission,undefined,scenario),'official',scenario).payload.battle!;
  expect(battleMission(saved)).toEqual(m);
  expect(saved.spawned).toEqual(active.spawned);
  for(const d of ['normal','hard'] as const)expect(campaignBalanceVersionFor(mission,d)).not.toBe(38);
});
