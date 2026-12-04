import { expect, it } from 'vitest';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { applyElectronicStop, createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { enemyAction } from '../../src/games/monster-wars/battle';
import { directCampaign, sortieError } from '../../src/games/monster-wars/campaign';
import { threeDifficulties } from '../../src/games/monster-wars/three-difficulty';

it('opens M25 and M29 in all difficulties',()=>{
  for(const id of ['M25','M29'])for(const difficulty of threeDifficulties){
    const campaign=directCampaign(id,difficulty);
    expect(sortieError(campaign,id,difficulty,true),id+':'+difficulty).toBe('');
    expect(createBattle(campaign,id,difficulty,true).units.length).toBeGreaterThan(1);
  }
});

it('sets a Spinos watch when it cannot attack and spreads spines only over opposing ground cells',()=>{
  const battle=createBattle(directCampaign('M25','normal'),'M25','normal',true);
  battle.terrain.fill('plain');
  battle.side='enemy';
  const spinos=unit({id:'a',model:'spinos',at:[6,6],facing:0},'enemy',1,100);
  const robot=unit({id:'b',model:'R01',at:[6,5],facing:0},'enemy',1,100);
  const tank=unit({id:'p',model:'tank',at:[6,2],facing:2},'player',1,100);
  const heli=unit({id:'h',model:'helicopter',at:[7,2],facing:2},'player',1,100);
  battle.units=[spinos,robot,tank,heli];
  spinos.main=true;
  expect(enemyAction(battle)).toMatchObject({type:'watch',weapon:'spinosSpines'});
  tank.at=heli.at=[7,7];
  const spread=planAttack(battle,spinos,'spinosSpread',{at:tank.at,layer:'ground'});
  expect(spread?.hits.map(hit=>hit.id)).toEqual(['p']);
});

it('protects up to three other robots, keeps only the strongest barrier and clears it on EMP',()=>{
  const battle=createBattle(directCampaign('M29','normal'),'M29','normal',true);
  battle.terrain.fill('plain');
  battle.side='enemy';
  const source=unit({id:'a',model:'shieldron',at:[6,7],facing:0},'enemy',1,100);
  const robots=[5,6,7,8].map((x,i)=>unit({id:'r'+i,model:'R01',at:[x,6],facing:0},'enemy',1,100));
  const monster=unit({id:'beast',model:'spinos',at:[6,8],facing:0},'enemy',1,100);
  const tank=unit({id:'p',model:'tank',at:[6,3],facing:2},'player',1,100);
  battle.units=[source,...robots,monster,tank];
  source.main=true;
  const target=robots[1]!,aim={at:target.at,layer:'ground'} as const;
  const shot=()=>planAttack(battle,tank,'tank',aim)!.hits[0]!.damage;
  const base=shot();
  expect(planAttack(battle,source,'shieldronBarrier',{at:source.at,layer:'ground'})).toBeNull();
  expect(planAttack(battle,source,'shieldronBarrier',{at:monster.at,layer:'ground'})).toBeNull();
  const barrier=planAttack(battle,source,'shieldronBarrier',aim)!;
  expect(barrier.barrierGroup?.ids).toHaveLength(3);
  expect(barrier.barrierGroup?.reduction).toBeGreaterThan(0);
  resolveAttack(battle,source,'shieldronBarrier',barrier);
  const protectedDamage=shot();
  expect(protectedDamage).toBeLessThan(base);
  target.barriers![robots[0]!.id]=10;
  expect(shot()).toBe(protectedDamage);
  expect(applyElectronicStop(battle,source)).toBe(true);
  expect(source.electronicStop?.reduced).toBe(true);
  expect(target.barriers?.[source.id]).toBeUndefined();
  expect(shot()).toBeGreaterThan(protectedDamage);
  expect(planAttack(battle,source,'shieldronBarrier',aim)).toBeNull();
});
