import {expect,it} from 'vitest';
import {createBattle} from '../../src/games/monster-wars/battle-state';
import {directCampaign,rosterEntryReady,sortieError} from '../../src/games/monster-wars/campaign';
import {officialModelDesignKeys} from '../../src/games/monster-wars/official-compatibility';
import {enemyModels} from '../../src/games/monster-wars/encyclopedia';
import {threeDifficulties} from '../../src/games/monster-wars/three-difficulty';
import {adoptedMaps} from '../../src/games/monster-wars/three-difficulty-maps';

it.each(threeDifficulties)('builds all destinations in the official %s internal playtest',difficulty=>{
  for(let i=1;i<=40;i++){
    const mission='M'+String(i).padStart(2,'0');
    const campaign=directCampaign(mission,difficulty);
    expect(sortieError(campaign,mission,difficulty,true),difficulty+':'+mission).toBe('');
    expect(createBattle(campaign,mission,difficulty,true)).toMatchObject({mission,difficulty});
  }
  const campaign=directCampaign('M40',difficulty);
  expect(createBattle(campaign,'M40',difficulty,true,2)).toMatchObject({mission:'M40',stage:2,trialStage:2,difficulty});
});

it('registers exactly one coordinate set per official battlefield',()=>{
  const keys=adoptedMaps.map(row=>row.difficulty+':'+row.m);
  expect(keys).toHaveLength(123);
  expect(new Set(keys).size).toBe(123);
});

it('connects the fixed loadouts of every official player and enemy model',()=>{
  const playerModels=Object.keys(officialModelDesignKeys);
  expect(playerModels).toHaveLength(60);
  expect(enemyModels).toHaveLength(50);
  const pending=[...playerModels,...enemyModels].filter(model=>!rosterEntryReady({model,weapons:[],equipment:[]}));
  expect(pending).toEqual([]);
  const campaign=directCampaign('M40','inferno');
  for(const model of playerModels){
    const c={...campaign,roster:[{model,weapons:[],equipment:[]}]};
    expect(sortieError(c,'M40','inferno',true),model).toBe('');
    const battle=createBattle(c,'M40','inferno',true,2);
    const unit=battle.units.find(u=>u.side==='player'&&u.model===model);
    expect(unit?.weapons.length,model).toBeGreaterThan(0);
  }

});
