import {expect,it} from 'vitest';
import {act,command} from '../../src/games/monster-wars/battle';
import {battleEnemyGrowth,battleMission,campaignEnemy,createBattle,type Battle} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {campaignBalanceVersionFor} from '../../src/games/monster-wars/campaign-balance';
import {cellsOf,placement} from '../../src/games/monster-wars/grid';
import {missionFor,missionTerrain} from '../../src/games/monster-wars/missions';
import {decode,encode} from '../../src/games/monster-wars/save';

it('resumes M37 Inferno revision 32 with both early five-unit groups unchanged',()=>{
  const mission='M37',difficulty='inferno',scenario={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
  const legacy=missionFor(mission,undefined,difficulty,32),old=missionFor(mission,undefined,difficulty,2);
  const [lv,scale]=battleEnemyGrowth(legacy,difficulty);
  const b={...fresh,campaignBalance:32 as const,units:[...legacy.enemies.map(e=>campaignEnemy(e,lv,difficulty,scale,32)),...fresh.units.filter(u=>u.side==='player')]};
  const m=battleMission(b);
  expect(b.campaignBalance).toBe(32);
  expect(m.enemies[0]?.at).toEqual([13,7]);
  expect(m.waves.map(w=>w.round).sort()).toEqual([2,2,2,2,2,3,3,3,3,3]);
  expect(m.waves.filter(w=>w.id.includes('-extra')).map(w=>w.model)).toEqual(['K16','K16','K08','K08']);
  expect(m).toEqual({...old,enemies:m.enemies,waves:m.waves});
  const board={size:m.size,terrain:missionTerrain(m),units:[]};
  for(const group of [m.enemies,...[2,3].map(round=>m.waves.filter(w=>w.round===round))]){
    const used=new Set<string>();
    for(const u of group){
      expect(placement(board,u.model,u,used),u.id).toBe(true);
      cellsOf({...u,hp:1}).forEach(cell=>used.add(cell.layer+':'+cell.at));
    }
  }
  expect(m.waves.every(w=>w.trigger?.slots.length===5&&w.trigger.slots.includes(w.id)&&w.trigger.earliest===w.round&&w.trigger.latest===w.round)).toBe(true);
  expect(campaignBalanceVersionFor(mission,'hard')).not.toBe(32);
  expect(campaignBalanceVersionFor(mission,'normal')).not.toBe(32);
  const saved=(battle:Battle)=>decode(encode({campaign:{...c,nextBattle:b.id+1},battle},mission,undefined,scenario),'official',scenario).payload.battle!;
  const earlier={...b,campaignBalance:2 as const,units:[...old.enemies.map(e=>campaignEnemy(e,lv,difficulty,scale,2)),...b.units.filter(u=>u.side==='player')]};
  expect(battleMission(saved(earlier))).toEqual(old);
  let active=saved(b);
  for(let i=0;i<6&&!active.result&&active.round<4;i++)active=act(active,command(active,{type:'end'}))!;
  expect(active.spawned).toEqual(expect.arrayContaining(m.waves.map(w=>w.id)));
  expect(saved(active).spawned).toEqual(active.spawned);
});

it('deploys the new seven-unit and five-unit groups on M37 Inferno',()=>{
  const scenario={mission:'M37',difficulty:'inferno'} as const;
  const c=directCampaign(scenario.mission,scenario.difficulty);
  let b=createBattle(c,scenario.mission,scenario.difficulty,true);
  const m=battleMission(b);
  expect(b.campaignBalance).toBe(55);
  expect(m.waves.filter(w=>w.round===2)).toHaveLength(7);
  expect(m.waves.filter(w=>w.round===3)).toHaveLength(5);
  expect(m.waves.every(w=>w.trigger?.slots.length===(w.round===2?7:5)&&
    w.trigger.slots.includes(w.id)&&w.trigger.earliest===w.round&&w.trigger.latest===w.round)).toBe(true);
  while(!b.result&&b.round<4)b=act(b,command(b,{type:'end'}))!;
  expect([...b.spawned].sort()).toEqual(m.waves.map(w=>w.id).sort());
});
