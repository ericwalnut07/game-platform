import { expect, it } from 'vitest';
import { cellsOf } from '../../src/games/monster-wars/grid';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { applyElectronicStop, createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { act, command, enemyAction, movement } from '../../src/games/monster-wars/battle';
import { directCampaign, rosterEntryReady, sortieError } from '../../src/games/monster-wars/campaign';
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

it('opens M27, M31 and M34 in all three difficulties',()=>{
  for(const id of ['M27','M31','M34'])for(const difficulty of threeDifficulties){
    const campaign=directCampaign(id,difficulty);
    expect(sortieError(campaign,id,difficulty,true),id+':'+difficulty).toBe('');
    expect(createBattle(campaign,id,difficulty,true).units.length).toBeGreaterThan(1);
  }
});

it('applies Medulla air-only cold across its entire surrounding area',()=>{
  const b=createBattle(directCampaign('M27','inferno'),'M27','inferno',true);
  b.terrain.fill('plain');
  b.side='enemy';
  const medulla=unit({id:'a',model:'airMedulla',at:[6,6],facing:0},'enemy',1,100);
  const first=unit({id:'air1',model:'helicopter',at:[6,4],facing:0},'player',1,100);
  const second=unit({id:'air2',model:'helicopter',at:[8,7],facing:0},'player',1,100);
  const tank=unit({id:'tank',model:'tank',at:first.at,facing:0},'player',1,100);
  b.units=[medulla,first,second,tank];
  const cold=planAttack(b,medulla,'airMedullaCold',{at:first.at,layer:'air'})!;
  expect(cold.hits.map(hit=>hit.id)).toEqual(['air1','air2']);
  resolveAttack(b,medulla,'airMedullaCold',cold);
  expect(first.chill?.through).toBe(3);
  expect(tank.chill).toBeUndefined();
});

it('preserves fusion biological weapons and respective occupancy during successful EMP',()=>{
  const b=createBattle(directCampaign('M31','inferno'),'M31','inferno',true);
  b.terrain.fill('plain');
  const wyvern=unit({id:'w',model:'cyberWyvern',at:[6,6],facing:0},'enemy',1,100);
  const pillar=unit({id:'p',model:'bioPillar',at:[10,7],facing:0},'enemy',1,100);
  const helicopter=unit({id:'h',model:'helicopter',at:[6,4],facing:0},'player',1,100);
  const apc=unit({id:'c',model:'apc',at:[10,6],facing:0},'player',1,100);
  const second=unit({id:'h2',model:'helicopter',at:[10,6],facing:0},'player',1,100);
  b.units=[wyvern,pillar,helicopter,apc,second];
  const air={at:helicopter.at,layer:'air'} as const;
  const baseline=planAttack(b,wyvern,'cyberWyvernBeam',air)!.hits[0]!.damage;
  expect(planAttack(b,wyvern,'cyberWyvernMissile',air)).not.toBeNull();
  applyElectronicStop(b,wyvern);
  expect(movement(wyvern,b.round)).toBe(5);
  expect(planAttack(b,wyvern,'cyberWyvernMissile',air)).toBeNull();
  expect(planAttack(b,wyvern,'cyberWyvernClaw',air)).not.toBeNull();
  expect(planAttack(b,wyvern,'cyberWyvernBeam',air)!.hits[0]!.damage).toBeLessThan(baseline);
  expect(planAttack(b,pillar,'bioPillarWave',{at:apc.at,layer:'ground'})!.hits.map(hit=>hit.id)).toEqual(['c','h2']);
  applyElectronicStop(b,pillar);
  expect(cellsOf(pillar).map(cell=>cell.layer)).toEqual(['ground','air']);
  expect(movement(pillar,b.round)).toBe(4);
});

it('connects four player models and opens all M32 variants',()=>{
  for(const model of ['specialOps','fireSupportCar','mobileTank','emTank'])
    expect(rosterEntryReady({model,weapons:[],equipment:[]})).toBe(true);
  for(const difficulty of threeDifficulties){
    const campaign=directCampaign('M32',difficulty);
    expect(sortieError(campaign,'M32',difficulty,true)).toBe('');
    expect(createBattle(campaign,'M32',difficulty,true).units.some(unit=>unit.model==='B03')).toBe(true);
  }
});

it('keeps Nexa mechanical fire under EMP and disables the chest forecast when the chest is broken',()=>{
  const b=createBattle(directCampaign('M32','normal'),'M32','normal',true);
  b.terrain.fill('plain');
  b.round=3;
  const nexa=unit({id:'nexa',model:'B03',at:[6,6],facing:0},'enemy',1,100);
  const tank=unit({id:'tank',model:'tank',at:[8,3],facing:2},'player',1,100);
  const aim={at:tank.at,layer:'ground'} as const;
  b.units=[nexa,tank];
  const initial=planAttack(b,nexa,'nexaBeam',aim)!.hits[0]!.damage;
  applyElectronicStop(b,nexa);
  const stopped=planAttack(b,nexa,'nexaBeam',aim);
  expect(stopped?.hits[0]?.damage).toBeLessThan(initial);
  tank.at=[7,3];
  const line={at:tank.at,layer:'ground'} as const;
  expect(planAttack(b,nexa,'nexaFusion',line,{prepare:true})?.origin).toEqual([7,6]);
  nexa.parts.chest=0;
  expect(planAttack(b,nexa,'nexaFusion',line,{prepare:true})).toBeNull();
});


it.each(threeDifficulties)('uses the same Nexabeast regeneration rates on %s',difficulty=>{
  const b=createBattle(directCampaign('M32',difficulty),'M32',difficulty,true);
  const nexa=b.units.find(u=>u.model==='B03')!;
  nexa.hp=Math.floor(nexa.maxHp/2);
  const tank=unit({id:'tank',model:'tank',at:[2,2],facing:0},'player',1,100);
  const restoredHp=(boss:typeof nexa)=>{
    const state={...b,units:[tank,boss]};
    return act(state,command(state,{type:'end'}))!.units.find(u=>u.id===boss.id)!.hp-boss.hp;
  };
  expect(restoredHp(nexa)).toBe(Math.floor(nexa.maxHp*4/100));
  expect(restoredHp({...nexa,parts:{...nexa.parts,control:0}})).toBe(Math.floor(nexa.maxHp*2/100));
  expect(restoredHp({...nexa,parts:{...nexa.parts,regeneration:0}})).toBe(0);
  expect(restoredHp({...nexa,regenerationSuppressed:2,burn:{source:tank.id,remaining:2}}))
    .toBe(Math.floor(nexa.maxHp*4*.25*.5/100));
  expect(restoredHp({...nexa,hp:nexa.maxHp-1})).toBe(1);
});
