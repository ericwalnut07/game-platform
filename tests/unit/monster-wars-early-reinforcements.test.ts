import {expect,it} from 'vitest';
import {act,command} from '../../src/games/monster-wars/battle';
import {battleMission,createBattle,type Battle} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {campaignBalanceVersionFor} from '../../src/games/monster-wars/campaign-balance';
import {cellsOf,distance,inRect,placement} from '../../src/games/monster-wars/grid';
import {missionFor,missionTerrain} from '../../src/games/monster-wars/missions';
import {decode,encode} from '../../src/games/monster-wars/save';

const scenarios=[
  {mission:'M01',difficulty:'hard',total:21,byRound:{3:4,5:4},models:['K06','K06']},
  {mission:'M01',difficulty:'inferno',total:36,byRound:{3:11,6:11},models:['K06','K01','K01','K01','K06','K01','K01','K01']},
  {mission:'M02',difficulty:'hard',total:23,byRound:{3:6,5:4,7:4},models:['K01','K01','K01']},
] as const;
for(const {mission,difficulty,total,byRound,models} of scenarios)it(mission+' '+difficulty+' joins existing waves, preserves old saves and reaches real spawn',()=>{
  const scenario={mission,difficulty},c=directCampaign(mission,difficulty);
  const b=createBattle(c,mission,difficulty,true),now=battleMission(b);
  const before=missionFor(mission,undefined,difficulty,2);
  const oldIds=new Set(before.waves.map(w=>w.id));
  const added=now.waves.filter(w=>!oldIds.has(w.id));
  const slotInfo=(w:(typeof now.waves)[number])=>({...w,trigger:w.trigger&&{...w.trigger,slots:w.trigger.slots.filter(id=>oldIds.has(id))}});
  expect(b.campaignBalance).toBe(29);
  expect(b.earlyEnemyBoost).toBe(1);
  expect(now.enemies.length+now.waves.length).toBe(total);
  expect({...now,waves:[]}).toEqual({...before,waves:[]});
  expect(now.waves.filter(w=>oldIds.has(w.id)).map(slotInfo)).toEqual(before.waves);
  expect(added.map(w=>w.model)).toEqual(models);
  expect(now.waves.reduce<Record<number,number>>((a,w)=>{a[w.round]=(a[w.round]??0)+1;return a;},{})).toEqual(byRound);
  const board={size:now.size,terrain:missionTerrain(now),units:[]};
  for(const w of added){
    expect(w.trigger?.slots).toContain(w.id);
    expect(w.required).toBe(now.goal==='clear');
    expect(w.requiredForEarlyWin).toBe(now.goal==='defend'?true:undefined);
    const reserved=new Set([...now.enemies.flatMap(e=>cellsOf({...e,hp:1})),
      ...now.waves.filter(x=>x.id!==w.id).flatMap(x=>[x.at,...x.alternatives].flatMap(at=>cellsOf({...x,at,hp:1})))].map(x=>x.layer+':'+x.at));
    for(const at of [w.at,...w.alternatives]){
      expect(placement(board,w.model,{...w,at},reserved),w.id+':'+at).toBe(true);
      for(const p of cellsOf({...w,at,hp:1})){
        expect(now.deployment?.zones.some(z=>inRect(p.at,z.area))).toBe(false);
        expect(now.facilities?.some(f=>distance(p.at,f.at)<(now.facilitySpawnDistance??2))??false).toBe(false);
      }
    }
  }
  const saved=(state:Battle)=>decode(encode({campaign:{...c,nextBattle:state.id+1},battle:state},'early-waves',undefined,scenario),'official',scenario).payload.battle!;
  expect(battleMission(saved({...b,campaignBalance:2}))).toEqual(before);
  let active=saved(b);
  const last=Math.max(...now.waves.map(w=>w.trigger?.latest??w.round));
  for(let i=0;i<2*(last+1)&&!active.result&&active.round<=last+1;i++)active=act(active,command(active,{type:'end'}))!;
  expect(active.spawned).toEqual(expect.arrayContaining(added.map(w=>w.id)));
  expect(saved(active).spawned).toEqual(active.spawned);
});
it('rev29 does not change Normal, M02 Inferno or M03; later revisions are independent',()=>{
  for(const [id,d] of [['M01','normal'],['M02','normal'],['M02','inferno'],['M03','hard'],['M03','inferno']] as const){
    expect(campaignBalanceVersionFor(id,d)).not.toBe(29);
    expect(missionFor(id,undefined,d,29)).toEqual(missionFor(id,undefined,d,28));
  }
});
