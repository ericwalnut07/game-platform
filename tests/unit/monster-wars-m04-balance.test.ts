import {expect,it} from 'vitest';
import {act,command} from '../../src/games/monster-wars/battle';
import {battleEnemyGrowth,battleMission,campaignEnemy,createBattle,type Battle} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {campaignBalanceVersionFor} from '../../src/games/monster-wars/campaign-balance';
import {cellsOf,placement} from '../../src/games/monster-wars/grid';
import {missionFor,missionTerrain} from '../../src/games/monster-wars/missions';
import {decode,encode} from '../../src/games/monster-wars/save';

for(const [difficulty,total,groups,models] of [['hard',30,{3:6,6:5},['K11','K11']],['inferno',42,{3:8,6:9,9:7},['K11','K16','K11','K16']]] as const){
 it('keeps M04 '+difficulty+' grouped with adopted reinforcements and original victory conditions',()=>{
   const mission='M04',scenario={mission,difficulty} as const;
   const c=directCampaign(mission,difficulty),b=createBattle(c,mission,difficulty,true);
   const m=battleMission(b),old=missionFor(mission,undefined,difficulty,2);
   expect(b.campaignBalance).toBe(33);
   expect(m.enemies.length+m.waves.length).toBe(total);
   expect(m).toEqual({...old,enemies:m.enemies,waves:m.waves});
   const added=m.waves.filter(w=>w.id.includes('-extra'));
   expect(added.map(w=>w.model)).toEqual(models);
   expect(added.every(w=>w.required)).toBe(true);
   expect(m.waves.reduce<Record<number,number>>((a,w)=>({...a,[w.round]:(a[w.round]??0)+1}),{})).toEqual(groups);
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
   for(let i=0;i<20&&!active.result&&active.round<=7;i++)active=act(active,command(active,{type:'end'}))!;
   expect(active.spawned).toEqual(expect.arrayContaining(added.map(w=>w.id)));
   expect(saved(active).spawned).toEqual(active.spawned);
   expect(campaignBalanceVersionFor(mission,'normal')).not.toBe(33);
 });
}
