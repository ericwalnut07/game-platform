import { expect, it } from 'vitest';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { legalTargets } from '../../src/games/monster-wars/battle';
import { createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { directCampaign, rosterEntryReady, sortieError } from '../../src/games/monster-wars/campaign';
import { weaponEffects } from '../../apps/monster-wars/vfx/weapons';
import type { Cell } from '../../src/games/monster-wars/types';

const entry=(model:string)=>({model,weapons:[],equipment:[]});
const ground=(at:Cell)=>({at,layer:'ground' as const});
const setup=()=>{
  const c=directCampaign('M35','hard');
  c.roster=['strategicBomber','superMissileCar'].map(entry);
  expect(sortieError(c,'M35','hard',true)).toBe('');
  const b=createBattle(c,'M35','hard',true);
  const bomber=b.units.find(u=>u.model==='strategicBomber')!;
  const missile=b.units.find(u=>u.model==='superMissileCar')!;
  Object.assign(bomber,{at:[6,7],facing:0});
  Object.assign(missile,{at:[14,14],facing:0});
  b.terrain.fill('plain');
  b.units=[bomber,missile];
  return {b,bomber,missile};
};
const enemy=(id:string,at:Cell,model='K01')=>unit({id,model,at,facing:0},'enemy',1,100);

it('deploys the two unlocked models with three real attack rounds and a mapped effect for each',()=>{
  const {bomber,missile}=setup();
  expect(rosterEntryReady(entry('strategicBomber'))).toBe(true);
  expect(rosterEntryReady(entry('superMissileCar'))).toBe(true);
  expect(bomber.capacity.strategicBomb).toBe(3);
  expect(missile.capacity.superMissile).toBe(3);
  expect([weaponEffects.strategicBomb,weaponEffects.superMissile].every(Boolean)).toBe(true);
});

it('rotates the carpet, clips it to the board, and credits only a simultaneous multi-entity hit',()=>{
  const {b,bomber}=setup();
  const a=enemy('a',[6,3]); const z=enemy('z',[6,5]);
  b.units.push(a,z);
  const aim=ground([6,4]);
  const north=planAttack(b,bomber,'strategicBomb',aim)!;
  expect(north.area).toHaveLength(15);
  expect(north.area).toContainEqual([6,2]);
  expect(north.area).not.toContainEqual([4,4]);
  expect(legalTargets(b,bomber,'strategicBomb').some(pair=>String(pair.target.at)==='6,4')).toBe(true);
  b.units.pop();
  const single=planAttack(b,bomber,'strategicBomb',aim)!;
  const rank0=single.hits[0]!.damage;
  bomber.ranks[2]=1;
  expect(planAttack(b,bomber,'strategicBomb',aim)?.hits[0]?.damage).toBeGreaterThan(rank0);
  resolveAttack(b,bomber,'strategicBomb',single);
  expect(b.stats.strategicBomber?.multiEntityDamage).toBeUndefined();
  a.hp=a.maxHp;
  b.units.push(z);
  const both=planAttack(b,bomber,'strategicBomb',aim)!;
  const before=a.hp+z.hp;
  resolveAttack(b,bomber,'strategicBomb',both);
  expect(b.stats.strategicBomber?.multiEntityDamage).toBe(before-a.hp-z.hp);
  expect(bomber.ammo.strategicBomb).toBe(1);
  Object.assign(bomber,{at:[0,1],facing:1});
  b.units=[bomber,enemy('edge',[2,0])];
  const edge=planAttack(b,bomber,'strategicBomb',ground([2,0]))!;
  expect(edge.area).toHaveLength(10);
  expect(edge.area).toContainEqual([0,0]);
  expect(edge.area).not.toContainEqual([2,2]);
  expect(planAttack(b,bomber,'strategicBomb',ground([0,1]))).toBeNull();
});

it('uses a 13-cell diamond, counts only covered hostile coordinates, and requires no prior move',()=>{
  const {b,missile}=setup();
  const giant=enemy('giant',[13,6],'K22');
  const air=enemy('air',[15,7],'K04');air.flightLayer='air';
  b.units.push(giant,air);
  const aim=ground([14,7]);
  const plan=planAttack(b,missile,'superMissile',aim)!;
  expect(plan.area).toHaveLength(13);
  expect(plan.area).not.toContainEqual([12,5]);
  const covered=plan.area.filter(([x,y])=>x>=13&&x<=15&&y>=6&&y<=8).length;
  expect(plan.hits.map(h=>[h.id,h.blastCells])).toEqual([['giant',covered]]);
  resolveAttack(b,missile,'superMissile',plan);
  expect(b.stats.superMissileCar?.blastCells).toBe(covered);
  expect(missile.ammo.superMissile).toBe(2);
  missile.usedMovement=true;
  expect(planAttack(b,missile,'superMissile',aim)).toBeNull();
});
