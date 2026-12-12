import { expect, it } from 'vitest';
import { effectiveAffinity, effectiveDefense, planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { act, command, movement, paths } from '../../src/games/monster-wars/battle';
import { applyElectronicStop, createBattle, effectiveAttack, unit } from '../../src/games/monster-wars/battle-state';
import { directCampaign, sortieError } from '../../src/games/monster-wars/campaign';
import { cellsOf } from '../../src/games/monster-wars/grid';
import { adaptOmnicron, advanceOmnicron, omnicronActions, omnicronBarrier, omnicronCommand } from '../../src/games/monster-wars/omnicron';
import { decode, encode } from '../../src/games/monster-wars/save';

const scenario={mission:'M38',difficulty:'inferno'} as const;
function board(){
  const c=directCampaign(scenario.mission,scenario.difficulty);
  const b=createBattle(c,scenario.mission,scenario.difficulty,true);
  const u=unit({id:'R20',model:'R20',at:[10,10],facing:0},'enemy',1,100);
  const target=unit({id:'P01',model:'tank',at:[12,7],facing:0},'player',1,100);
  target.hp=target.maxHp=10000;
  b.terrain.fill('plain'); b.units=[u,target]; b.round=3;
  return {c,b,u,target};
}

it('spawns the Inferno M38 boss at the end of round six with 28 occupied cells and ten connected weapons',()=>{
  const c=directCampaign(scenario.mission,scenario.difficulty);
  expect(sortieError(c,scenario.mission,scenario.difficulty,true)).toBe('');
  const start=createBattle(c,scenario.mission,scenario.difficulty,true);
  expect(start.units.some(u=>u.model==='R20')).toBe(false);
  const prev=act({...start,round:5,side:'enemy'},command(start,{type:'end'}))!;
  expect(prev.units.some(u=>u.model==='R20')).toBe(false);
  const b=act({...prev,side:'enemy'},command(prev,{type:'end'}))!;
  const u=b.units.find(u=>u.model==='R20')!;
  expect(b.round).toBe(7);
  // The revision 51 flank wave reserves the nominal anchor in this fixture.
  // Keep the actual fallback distinct from the authored slot.
  expect(u.at).toEqual([15,15]);
  expect(b.spawned).toContain(u.id);
  expect(cellsOf(u).filter(c=>c.layer==='ground')).toHaveLength(16);
  expect(cellsOf(u).filter(c=>c.layer==='air')).toHaveLength(12);
  expect(Object.keys(u.parts)).toHaveLength(18);
  expect(u.weapons).toHaveLength(10);
});

it('keeps phase and organ damage irreversible, and collapses movement after leg destruction',()=>{
  const {b,u}=board();
  u.hp=4200; advanceOmnicron(u);
  expect(u.omnicronPhase).toBe(2);
  expect(effectiveAttack(b,u)).toBeCloseTo(218.5);
  expect(effectiveDefense(u)).toBe(40);
  u.hp=2100; u.parts.combatCore=0; u.parts.reactor=0; advanceOmnicron(u);
  expect(u.omnicronPhase).toBe(3);
  expect(effectiveAttack(b,u)).toBeCloseTo(159.6);
  expect(effectiveDefense(u)).toBe(25);
  expect(movement(u)).toBe(4);
  u.hp=u.maxHp; advanceOmnicron(u);
  expect(u.omnicronPhase).toBe(3);
  u.parts.legL=u.parts.legR=0; u.move=true;
  expect(movement(u)).toBe(0);
  expect(paths(b,u).size).toBe(0);
});

it('separates body adaptation from machine parts and suppresses barrier and command with EMP',()=>{
  const {b,u}=board();
  u.hp=3500; advanceOmnicron(u);
  const robot=unit({id:'R01',model:'R01',at:[15,10],facing:0},'enemy',1,100); b.units.push(robot);
  adaptOmnicron(b,u,'shell'); adaptOmnicron(b,u,'electric');
  expect(effectiveAffinity(b,u,'shell')).toBe(65);
  expect(effectiveAffinity(b,u,'shell','reactor')).toBe(125);
  expect(omnicronBarrier(b,u)).toBe(30); expect(omnicronCommand(b,robot)).toBe(25);
  u.parts.barrierL=0; expect(omnicronBarrier(b,u)).toBe(15);
  u.disruptionThrough=b.round;
  expect(applyElectronicStop(b,u)).toBe(true);
  expect(effectiveAttack(b,u)).toBeCloseTo(190*1.15*.7);
  expect(u.omnicronAdaptation).toBeUndefined();
  expect(omnicronBarrier(b,u)).toBe(0); expect(omnicronCommand(b,robot)).toBe(0);
  b.round++;
  expect(omnicronBarrier(b,u)).toBe(15); expect(omnicronCommand(b,robot)).toBe(25);
});

it('charges the once-per-battle 88-cell burst, preserves it through save, and fires even after retreat',()=>{
  const {c,b,u,target}=board();
  const aim={at:target.at,layer:'ground' as const};
  expect(planAttack(b,u,'omniBurst',aim,{prepare:true})).toBeNull();
  u.hp=2100; advanceOmnicron(u);
  const started=act(b,command(b,{type:'end'}))!;
  expect(started.units[0]!.attacksLeft).toBe(2);
  const warned=act(started,command(started,{type:'attack',id:u.id,weapon:'omniBurst',target:aim}))!;
  expect(warned.warning?.cells).toHaveLength(88);
  expect(warned.units[0]!.ammo.omniBurst).toBe(0);
  expect(warned.units[0]!.usedOrgans).toEqual(['combatCore']);
  expect(paths(warned,warned.units[0]!).size).toBe(0);
  const encoded=encode({campaign:{...c,nextBattle:2},battle:warned},'omni-save',undefined,scenario);
  expect(decode(JSON.parse(JSON.stringify(encoded)),'official',scenario).payload.battle?.warning?.weapon).toBe('omniBurst');
  const round=act(warned,command(warned,{type:'end'}))!;
  round.units[1]!.at=[4,4];
  const due=act(round,command(round,{type:'end'}))!;
  const fired=act(due,command(due,{type:'attack',id:u.id,weapon:'omniBurst',target:aim}))!;
  expect(fired?.warning).toBeUndefined();
  expect(fired?.units[1]?.hp).toBe(10000);
  expect(fired?.units[0]?.ammo.omniBurst).toBe(0);
  expect(fired?.units[0]?.attacksLeft).toBe(1);
  expect(paths(fired!,fired!.units[0]!).size).toBe(0);
});

it('starts the new phase after an attack and lets air attacks damage the shared reactor',()=>{
  const {b,u,target}=board();
  target.weapons=['W16']; target.at=[11,16]; target.atk=900; u.hp=4400;
  const plan=planAttack(b,target,'W16',{at:[11,13],layer:'air'});
  expect(plan?.hits[0]?.parts.reactor).toBeGreaterThan(0);
  resolveAttack(b,target,'W16',plan!);
  expect(u.omnicronPhase).toBeGreaterThan(1);
  expect(u.parts.reactor).toBeLessThan(1800);
});

it('inherits the legacy Hard per-phase action caps for formal Inferno',()=>{
  const {b,u}=board();
  expect(([1,2,3] as const).map(phase=>omnicronActions({...u,omnicronPhase:phase},b,true))).toEqual([1,2,2]);
  expect(([1,2,3] as const).map(phase=>omnicronActions({...u,omnicronPhase:phase},b))).toEqual([2,2,3]);
});
