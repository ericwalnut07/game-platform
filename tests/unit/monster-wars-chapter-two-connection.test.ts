import { expect, it } from 'vitest';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { act, command, enemyAction, paths } from '../../src/games/monster-wars/battle';
import { directCampaign, rosterEntryReady, sortieError } from '../../src/games/monster-wars/campaign';
import { threeDifficulties } from '../../src/games/monster-wars/three-difficulty';
import { flightDisabled, tryForcedLanding } from '../../src/games/monster-wars/grid';

it('connects six chapter-one models and opens the supported chapter-two sorties',()=>{
  for(const model of ['assault','machineGun','lightHeli','engineer','rocket','kaijuTank'])
    expect(rosterEntryReady({model,weapons:[],equipment:[]}),model).toBe(true);
  for(const difficulty of threeDifficulties)for(const id of ['M10','M11','M12','M13']){
    const c=directCampaign(id,difficulty);
    expect(sortieError(c,id,difficulty,true),id+':'+difficulty).toBe('');
    expect(createBattle(c,id,difficulty,true).units.length).toBeGreaterThan(1);
  }
});

it('uses Skyra flight and same-layer legality, and applies Varwing forced landing after wing loss',()=>{
  const battle=createBattle(directCampaign('M10','normal'),'M10','normal',true);
  battle.terrain.fill('plain');
  battle.side='enemy';
  const skyra=unit({id:'skyra',model:'K14',at:[6,6],facing:0},'enemy',1,100);
  const tank=unit({id:'tank',model:'tank',at:[6,3],facing:0},'player',1,100);
  battle.units=[skyra,tank];
  skyra.move=skyra.main=true;
  expect([...paths(battle,skyra).values()].some(path=>path.at(-1)?.flightLayer==='air')).toBe(true);
  expect(planAttack(battle,skyra,'skyraDive',{at:tank.at,layer:'ground'})).toBeNull();
  skyra.at=[6,4];
  skyra.move=false;
  expect(enemyAction(battle)).toMatchObject({type:'attack',weapon:'skyraWing'});
  skyra.flightLayer='air';
  expect(planAttack(battle,skyra,'skyraWing',{at:tank.at,layer:'ground'})).toBeNull();
  const after=act(battle,command(battle,{type:'attack',id:skyra.id,weapon:'skyraDive',target:{at:tank.at,layer:'ground'}}))!;
  expect(after.units[0]?.flightLayer).toBe('air');
  expect(after.units[0]?.cooldown.skyraDive).toBe(3);
  const wing=unit({id:'wing',model:'K15',at:[8,5],facing:0,flightLayer:'air'},'enemy',1,100);
  battle.units=[wing,tank];
  wing.parts.wingL=0;
  expect(flightDisabled(wing)).toBe(true);
  expect(tryForcedLanding(battle,wing)).toBe(true);
  expect(wing.flightLayer).toBe('ground');
});

it('counts only damaging machine gun hits up to the killing shot',()=>{
  const battle=createBattle(directCampaign('M10','normal'),'M10','normal',true);
  battle.terrain.fill('plain');
  const source=unit({id:'mg',model:'machineGun',at:[4,5],facing:0},'player',1,100);
  const foe=unit({id:'foe',model:'K27',at:[4,4],facing:0},'enemy',1,100);
  foe.hp=1;
  battle.units=[source,foe];
  const plan=planAttack(battle,source,'machineGun',{at:foe.at,layer:'ground'})!;
  expect(plan.hits[0]?.damage).toBeGreaterThan(1);
  resolveAttack(battle,source,'machineGun',plan);
  expect(battle.stats.machineGun?.multiHit).toBe(1);
  expect(foe.hp).toBe(0);
});
