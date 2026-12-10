import {expect,it} from 'vitest';
import {act,command} from '../../src/games/monster-wars/battle';
import {battleEnemyGrowth,battleMission,campaignEnemy,createBattle,type Battle} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {campaignBalanceVersionFor} from '../../src/games/monster-wars/campaign-balance';
import {cellsOf,placement} from '../../src/games/monster-wars/grid';
import {missionFor,missionTerrain} from '../../src/games/monster-wars/missions';
import {decode,encode} from '../../src/games/monster-wars/save';

for(const [mission,difficulty,total,add] of [
 ['M15','inferno',19,3],
] as const){
 it('keeps '+mission+' '+difficulty+' grouped with adopted reinforcements and original victory conditions',()=>{
   const scenario={mission,difficulty} as const;
   const c=directCampaign(mission,difficulty),b=createBattle(c,mission,difficulty,true);
   const m=battleMission(b),old=missionFor(mission,undefined,difficulty,2);
   expect(b.campaignBalance).toBe(36);
   expect(m.enemies.length+m.waves.length).toBe(total);
   expect(m).toEqual({...old,enemies:m.enemies,waves:m.waves});
   const added=m.waves.filter(w=>w.id.includes('-extra'));
   expect(added.length+m.enemies.length-old.enemies.length).toBe(add);
   expect(added.every(w=>w.required===(m.goal==='clear'))).toBe(true);
   if(m.goal==='defend'){
     expect(added.every(w=>w.requiredForEarlyWin===true)).toBe(true);
     expect(added.filter(w=>w.priority).map(w=>w.model)).toEqual(['K06','K06']);
   }
   const rounds=(slots:typeof m.waves)=>[...new Set(slots.map(w=>w.round))];
   expect(m.enemies.find(e=>e.id==='M15-I-E10')).toMatchObject({model:'K16',at:[4,13]});
   expect(m.enemies.find(e=>e.id==='M15-I-E01')?.at).toEqual([12,1]);
   expect(m.waves.filter(w=>w.round===2)).toHaveLength(4);
   expect(m.waves.filter(w=>w.round===3)).toHaveLength(3);
   expect(m.defeatTargets).toEqual(['M15-I-E01']);
   expect(campaignBalanceVersionFor(mission,'hard')).not.toBe(36);
   expect(rounds(m.waves)).toEqual([2,3]);
   expect(m.waves.every(w=>w.trigger?.slots.includes(w.id))).toBe(true);
   const board={size:m.size,terrain:missionTerrain(m),units:[]};
   for(const group of [m.enemies,...[...new Set(m.waves.map(w=>w.round))].map(r=>m.waves.filter(w=>w.round===r))]){
     const used=new Set<string>();
     for(const u of group){
       expect(placement(board,u.model,u,used),u.id).toBe(true);
       cellsOf({...u,hp:1}).forEach(cell=>used.add(cell.layer+':'+cell.at));
     }
   }
   const saved=(battle:Battle)=>decode(encode({campaign:{...c,nextBattle:b.id+1},battle},mission,undefined,scenario),'official',scenario).payload.battle!;
   const [lv,scale]=battleEnemyGrowth(old,difficulty);
   const earlier={...b,campaignBalance:2 as const,units:[...old.enemies.map(e=>campaignEnemy(e,lv,difficulty,scale,2,'B',3,b.earlyEnemyBoost)),...b.units.filter(u=>u.side==='player')]};
   expect(battleMission(saved(earlier))).toEqual(old);
   let active=saved(b);
   for(let i=0;i<6&&!active.result&&active.round<=3;i++)active=act(active,command(active,{type:'end'}))!;
   expect(active.revision).toBeGreaterThan(0);
   expect(saved(active).spawned).toEqual(active.spawned);
   expect(battleMission(saved(active))).toEqual(m);
   expect(campaignBalanceVersionFor(mission,'normal')).not.toBe(36);
 });
}
