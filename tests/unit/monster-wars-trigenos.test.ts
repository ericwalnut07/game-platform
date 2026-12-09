import { expect, it } from 'vitest';
import { effectiveAffinity, effectiveDefense, planAttack } from '../../src/games/monster-wars/attack';
import { act, command, movement, paths } from '../../src/games/monster-wars/battle';
import { createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { directCampaign, sortieError } from '../../src/games/monster-wars/campaign';
import { weaponFor } from '../../src/games/monster-wars/catalog';
import { cellsOf } from '../../src/games/monster-wars/grid';
import { decode, encode } from '../../src/games/monster-wars/save';

const scenario={mission:'M35',difficulty:'hard'} as const;
const setup=()=>{
  const campaign=directCampaign(scenario.mission,scenario.difficulty);
  const b=createBattle(campaign,scenario.mission,scenario.difficulty,true);
  const k=unit({id:'K23',model:'K23',at:[10,10],facing:0},'enemy',1,100);
  const v=unit({id:'P01',model:'tank',at:[10,7],facing:2},'player',1,100);
  v.hp=v.maxHp=9000;
  b.units=[k,v]; b.round=3; b.terrain.fill('plain');
  const enemy=act(b,command(b,{type:'end'}))!;
  return {campaign,b:enemy,k:enemy.units[0]!};
};

it.each(['normal','hard','inferno'] as const)('starts the official M35 %s sortie with the three heads in the air',d=>{
  const c=directCampaign('M35',d);
  expect(sortieError(c,'M35',d,true)).toBe('');
  const b=createBattle(c,'M35',d,true);
  const k=b.units.find(u=>u.model==='K23')!;
  expect(cellsOf(k).filter(u=>u.layer==='air')).toHaveLength(3);
  expect(cellsOf(k).filter(u=>u.layer==='ground')).toHaveLength(9);
  expect(k.parts.shell).toBeGreaterThan(0);
  expect(k.weapons).toHaveLength(9);
  expect(weaponFor(k.model,'K23Heat')).toMatchObject({power:160,status:'burn',range:[2,6]});
  expect(weaponFor(k.model,'K23Cold')).toMatchObject({power:144,status:'chill',range:[2,6],effectRounds:2});
  expect(weaponFor(k.model,'K23HeatArea')).toMatchObject({power:150,telegraph:true});
  expect(weaponFor(k.model,'K23BeamLine')).toMatchObject({power:310,telegraph:true});
});

it('reserves the warning head, saves spent heads and preserves other head actions',()=>{
  const {campaign,b,k}=setup();
  const heat={at:[10,7],layer:'ground'} as const;
  expect(planAttack(b,k,'K23Heat',heat)?.sourceLayer).toBe('air');
  expect(planAttack(b,k,'K23Heat',{at:[11,7],layer:'ground'})).toBeNull();
  const warned=act(b,command(b,{type:'attack',id:k.id,weapon:'K23HeatArea',target:heat}))!;
  expect(warned.warning?.due).toBe(4);
  expect(warned.units[0]?.usedOrgans).toEqual(['heatHead']);
  expect(warned.units[0]?.main).toBe(true);
  expect(paths(warned,warned.units[0]!).size).toBe(0);
  expect(act(warned,command(warned,{type:'attack',id:k.id,weapon:'K23Heat',target:heat}))).toBeNull();
  expect(planAttack(warned,warned.units[0]!,'K23Beam',heat)).not.toBeNull();
  const saved=encode({campaign:{...campaign,nextBattle:2},battle:warned},'tg-warning',undefined,scenario);
  expect(decode(JSON.parse(JSON.stringify(saved)),'official',scenario).payload.battle?.units[0]?.usedOrgans).toEqual(['heatHead']);
  const attacked=act(warned,command(warned,{type:'attack',id:k.id,weapon:'K23Beam',target:heat}))!;
  expect(attacked.warning?.weapon).toBe('K23HeatArea');
  let due=act(attacked,command(attacked,{type:'end'}))!;
  due=act(due,command(due,{type:'end'}))!;
  const fired=act(due,command(due,{type:'attack',id:k.id,weapon:'K23HeatArea',target:heat}))!;
  expect(fired.warning).toBeUndefined();
  expect(fired.units[0]?.cooldown.K23HeatArea).toBe(7);
  expect(fired.units[0]?.main).toBe(true);
  expect(paths(fired,fired.units[0]!).size).toBe(0);
});

it('applies separate head affinities and disables movement when all four legs are broken',()=>{
  const {b,k}=setup();
  expect(effectiveAffinity(b,k,'heat')).toBe(75);
  expect(effectiveAffinity(b,k,'heat','heatHead')).toBe(50);
  expect(effectiveAffinity(b,k,'heat','coldHead')).toBe(150);
  expect(effectiveAffinity(b,k,'heat','shell')).toBe(100);
  expect(effectiveAffinity(b,k,'shell','beamHead')).toBe(125);
  const base=effectiveDefense(k);
  k.parts.shell=0;
  expect(effectiveDefense(k)).toBe(base-15);
  k.parts.foreL=k.parts.foreR=k.parts.hindL=k.parts.hindR=0;
  expect(movement(k)).toBe(0);
  expect(paths(b,k).size).toBe(0);
  expect(planAttack(b,k,'K23Stomp',{at:[10,9],layer:'ground'})).toBeNull();
});
