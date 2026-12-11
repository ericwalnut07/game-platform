import {expect,it} from 'vitest';
import {act,command} from '../../src/games/monster-wars/battle';
import {battleMission,createBattle,type Battle} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {campaignBalanceVersionFor} from '../../src/games/monster-wars/campaign-balance';
import {missionFor} from '../../src/games/monster-wars/missions';
import {decode,encode} from '../../src/games/monster-wars/save';

it.each([['M13',2,19],['M14',25,22]] as const)('uses the revised waves only for newly deployed %s Inferno battles',(mission,prior,total)=>{
  const difficulty='inferno', scenario={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty), b=createBattle(c,mission,difficulty,true);
  const layout=battleMission(b), legacy=missionFor(mission,undefined,difficulty,prior);
  expect(b.campaignBalance).toBe(37);
  expect(layout.enemies).toEqual(legacy.enemies);
  expect(layout.enemies.length+layout.waves.length).toBe(total);
  expect(layout).toEqual({...legacy,waves:layout.waves});
  for(const [i,w] of layout.waves.entries()){
    const old=legacy.waves[i]!;
    expect(w.id).toBe(old.id);
    expect(w.required).toBe(old.required);
    expect(w.trigger).toEqual({...old.trigger,earliest:w.trigger?.earliest,latest:w.trigger?.latest});
  }
  const slot=(suffix:string)=>layout.waves.find(w=>w.id.endsWith('-'+suffix))!;
  if(mission==='M13'){
    expect(slot('W03')).toMatchObject({at:[16,18],model:'K16',alternatives:[[17,18],[15,18],[16,17]],round:2,
      trigger:{type:'composite',earliest:2,latest:3}});
    expect(slot('W09')).toMatchObject({round:3,trigger:{type:'composite',earliest:3,latest:5}});
  }else{
    expect(slot('W05')).toMatchObject({at:[2,11],round:6,trigger:{type:'composite',earliest:6,latest:8}});
    for(const id of ['E03','E06','E07','E08'])expect(slot(id)).toMatchObject({round:6,trigger:{type:'fixed',earliest:6,latest:6}});
  }
  const save=(battle:Battle)=>decode(encode({campaign:{...c,nextBattle:b.id+1},battle},mission,undefined,scenario),'official',scenario).payload.battle!;
  expect(battleMission(save({...b,campaignBalance:prior}))).toEqual(legacy);
  const active=act(b,command(b,{type:'end'}))!;
  expect(save(active)).toEqual(active);
  expect(battleMission(save(active))).toEqual(layout);
  for(const d of ['normal','hard'] as const)expect(campaignBalanceVersionFor(mission,d)).not.toBe(37);
  expect(campaignBalanceVersionFor('M16',difficulty)).not.toBe(37);
});
