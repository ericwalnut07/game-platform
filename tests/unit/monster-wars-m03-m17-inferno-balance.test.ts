import {expect,it} from 'vitest';
import lineups from '../../docs/monster-wars/campaign-balance-v31-inferno-lineups.json';
import {act,command} from '../../src/games/monster-wars/battle';
import {battleEnemyGrowth,battleMission,createBattle,campaignEnemy,type Battle} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {campaignBalanceVersionFor} from '../../src/games/monster-wars/campaign-balance';
import {missionFor,missionTerrain} from '../../src/games/monster-wars/missions';
import {cellsOf,placement} from '../../src/games/monster-wars/grid';
import {decode,encode} from '../../src/games/monster-wars/save';

for(const [mission,total,changes,waves] of [['M03',40,12,[11,11]],['M17',28,11,[4,4]]] as const){
  it(mission+' adopts the tested Inferno lineup and preserves old saves',()=>{
    const difficulty='inferno', scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty), b=createBattle(c,mission,difficulty,true);
    if(mission==='M17')b.campaignBalance=31;
    const m=battleMission(b),old=missionFor(mission,undefined,difficulty,2),patch=lineups['inferno/'+mission as keyof typeof lineups];
    expect(b.campaignBalance).toBe(31);
    expect(m.enemies.length+m.waves.length).toBe(total);
    expect(Object.keys(patch.models)).toHaveLength(changes);
    expect(m.waves.reduce<Record<number,number>>((sum,w)=>({...sum,[w.round]:(sum[w.round]??0)+1}),{})).toEqual(Object.fromEntries([...new Set(old.waves.map(w=>w.round))].map((round,i)=>[round,waves[i]])));
    expect(m).toEqual({...old,enemies:m.enemies,waves:m.waves});
    const board={size:m.size,terrain:missionTerrain(m),units:[]};
    for(const group of [m.enemies,...[...new Set(m.waves.map(w=>w.round))].map(round=>m.waves.filter(w=>w.round===round))]){
      const used=new Set<string>();
      for(const u of group){
        expect(placement(board,u.model,u,used),u.id).toBe(true);
        cellsOf({...u,hp:1}).forEach(cell=>used.add(cell.layer+':'+cell.at));
      }
    }
    const before=[...old.enemies,...old.waves];
    for(const u of [...m.enemies,...m.waves]){
      if(Object.hasOwn(patch.models,u.id))expect(u.model).toBe((patch.models as Record<string,string>)[u.id]);
      else if(before.some(e=>e.id===u.id))expect(u.model).toBe(before.find(e=>e.id===u.id)?.model);
    }
    expect(m.waves.every(w=>w.trigger?.slots.includes(w.id))).toBe(true);
    expect(m.waves.filter(w=>w.id.includes('-extra')).every(w=>w.required)).toBe(true);
    expect(campaignBalanceVersionFor(mission,'hard')).not.toBe(31);
    expect(campaignBalanceVersionFor(mission,'normal')).not.toBe(31);
    const save=(battle:Battle)=>decode(encode({campaign:{...c,nextBattle:b.id+1},battle},mission,undefined,scenario),'official',scenario).payload.battle!;
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const earlier={...b,campaignBalance:2 as const,units:[...old.enemies.map(e=>campaignEnemy(e,lv,difficulty,scale,2,'B',3,b.earlyEnemyBoost)),...b.units.filter(u=>u.side==='player')]};
    expect(battleMission(save(earlier))).toEqual(old);
    const [baseLv,baseScale]=battleEnemyGrowth(m,difficulty);
    if(mission==='M17')b.units=[...b.units.filter(u=>u.side==='player'),...m.enemies.map(e=>campaignEnemy(e,baseLv,difficulty,baseScale,31,'B',3,b.earlyEnemyBoost))];
    let active=save(b);
    for(let i=0;i<2*(old.limit-2)&&!active.result&&active.round<=Math.max(...m.waves.map(w=>w.round))+1;i++)
      active=act(active,command(active,{type:'end'}))!;
    expect(save(active).spawned).toEqual(active.spawned);
    expect(active.spawned.length).toBeGreaterThan(0);
  });
}
