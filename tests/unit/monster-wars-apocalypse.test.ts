import { expect, it } from 'vitest';
import { effectiveAffinity, planAttack } from '../../src/games/monster-wars/attack';
import { act, command, enemyAction, movement, paths } from '../../src/games/monster-wars/battle';
import { createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { directCampaign, sortieError } from '../../src/games/monster-wars/campaign';
import { cellsOf } from '../../src/games/monster-wars/grid';
import { decode, encode } from '../../src/games/monster-wars/save';

const mission='M37',difficulty='hard';
const fixture=()=>{
  const c=directCampaign(mission,difficulty);
  const b=createBattle(c,mission,difficulty,true);
  const k=b.units.find(u=>u.model==='K26')!;
  const v=unit({id:'P01',model:'tank',at:[10,8],facing:2},'player',1,100);
  v.hp=v.maxHp=9000;
  Object.assign(k,{at:[10,10],facing:0});
  b.units=[k,v];b.terrain.fill('plain');b.round=3;
  const ready=act(b,command(b,{type:'end'}))!;
  return {c,b:ready,k:ready.units[0]!};
};

it.each(['normal','hard','inferno'] as const)('allows M37 on %s with 24 occupied layer-cells',d=>{
  const c=directCampaign(mission,d);
  expect(sortieError(c,mission,d,true)).toBe('');
  const k=createBattle(c,mission,d,true).units.find(u=>u.model==='K26')!;
  expect(cellsOf(k)).toHaveLength(24);
  expect(Object.keys(k.parts)).toHaveLength(15);
});

it('locks legs during quake preparation, retains forecast after another attack, and saves the organ state',()=>{
  const {c,b,k}=fixture();
  const target={at:[10,8] as [number,number],layer:'ground' as const};
  const quake=planAttack(b,k,'K26Quake',target,{prepare:true});
  expect(quake?.area).toHaveLength(36);
  const warned=act(b,command(b,{type:'attack',id:k.id,weapon:'K26Quake',target}))!;
  expect(warned.warning?.due).toBe(4);
  expect(warned.units[0]?.usedOrgans).toEqual(['legs']);
  expect(paths(warned,warned.units[0]!).size).toBe(0);
  const heat=act(warned,command(warned,{type:'attack',id:k.id,weapon:'K26Heat',target}))!;
  expect(heat.warning?.weapon).toBe('K26Quake');
  expect(heat.units[0]?.usedOrgans).toEqual(['legs','heatOrgan']);
  const scenario={mission,difficulty} as const;
  const save=encode({campaign:{...c,nextBattle:2},battle:heat},'apocalypse-quake',undefined,scenario);
  expect(decode(JSON.parse(JSON.stringify(save)),'official',scenario).payload.battle?.warning?.weapon).toBe('K26Quake');
  let due=act(heat,command(heat,{type:'end'}))!;
  due=act(due,command(due,{type:'end'}))!;
  const fired=act(due,command(due,{type:'attack',id:k.id,weapon:'K26Quake',target}))!;
  expect(fired.warning).toBeUndefined();
  expect(fired.units[0]?.cooldown.K26Quake).toBe(8);
  expect(paths(fired,fired.units[0]!).size).toBe(0);
});

it('derates the independent spines and immobilizes only after all four legs are destroyed',()=>{
  const {b,k}=fixture();
  const t={at:[12,14] as [number,number],layer:'ground' as const};
  b.units.push(unit({id:'P02',model:'tank',at:t.at,facing:0},'player',1,100));
  expect(planAttack(b,k,'K26Spines',t)?.weapon.hits).toBe(5);
  k.parts.tail=0;k.parts.spineL=0;
  expect(planAttack(b,k,'K26Spines',t)?.weapon.hits).toBe(3);
  k.parts.spineR=0;
  expect(planAttack(b,k,'K26Spines',t)).toBeNull();
  expect(effectiveAffinity(b,k,'shell','foreL')).toBe(150);
  expect(effectiveAffinity(b,k,'heat','heatOrgan')).toBe(50);
  for(const [i,leg] of ['foreL','foreR','hindL','hindR'].entries()){
    k.parts[leg]=0;
    expect(movement(k)).toBe([2,1,1,0][i]);
  }
  expect(paths(b,k).size).toBe(0);
  expect(planAttack(b,k,'K26Quake',{at:[10,8],layer:'ground'},{prepare:true})).toBeNull();
  expect(planAttack(b,k,'K26Heat',{at:[10,8],layer:'ground'})).not.toBeNull();
});

it('moves towards the defense line and loses immediately on the first occupied cell crossing it',()=>{
  const {b,k}=fixture();
  k.at=[13,22];k.facing=2;
  const action=enemyAction(b);
  expect(action).toMatchObject({type:'move',id:k.id});
  const result=act(b,command(b,action))!;
  expect(result).toMatchObject({result:'loss',reason:'防衛ライン突破'});
  expect(result.units[0]?.at).toEqual([13,23]);
});
