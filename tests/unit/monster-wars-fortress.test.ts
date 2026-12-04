import { expect, it } from 'vitest';
import { canArm, effectiveAffinity, effectiveDefense, planAttack } from '../../src/games/monster-wars/attack';
import { act, command, enemyAction, movement, paths } from '../../src/games/monster-wars/battle';
import { createBattle, effectiveAttack, unit, type Battle, type Target } from '../../src/games/monster-wars/battle-state';
import { directCampaign, sortieError } from '../../src/games/monster-wars/campaign';
import { decode, encode } from '../../src/games/monster-wars/save';

const scenario={mission:'M26',difficulty:'inferno'} as const;
const aim=(x:number,y:number):Target=>({at:[x,y],layer:'ground'});
const setup=()=>{
  const campaign=directCampaign(scenario.mission,scenario.difficulty);
  const b=createBattle(campaign,scenario.mission,scenario.difficulty,true);
  const boss=unit({id:'fortress',model:'R17',at:[10,10],facing:0},'enemy',1,100);
  const tank=unit({id:'P01',model:'tank',at:[11,5],facing:2},'player',1,100);
  const right=unit({id:'P02',model:'tank',at:[14,11],facing:3},'player',1,100);
  const left=unit({id:'P03',model:'tank',at:[9,11],facing:1},'player',1,100);
  for(const ally of [tank,right,left])ally.hp=ally.maxHp=4000;
  b.round=3; b.units=[boss,tank,right,left]; b.terrain.fill('plain');
  return {campaign,b:act(b,command(b,{type:'end'}))!};
};

it.each(['normal','hard','inferno'] as const)('deploys M26 %s with the eight R17 weapons and ten parts',d=>{
  const c=directCampaign('M26',d);
  expect(sortieError(c,'M26',d,true)).toBe('');
  const b=createBattle(c,'M26',d,true);
  expect(b.units.find(u=>u.model==='R17')).toMatchObject({weapons:expect.arrayContaining(['fortressMain','fortressDefenseGun'])});
  expect(Object.keys(b.units.find(u=>u.model==='R17')!.parts)).toHaveLength(10);
});

it('spends both side turrets on perimeter fire and guards only as the final action',()=>{
  const {b}=setup();
  const u=b.units[0]!;
  expect(u.attacksLeft).toBe(2);
  expect(act(b,command(b,{type:'guard',id:u.id}))).toBeNull();
  const shot=planAttack(b,u,'fortressDefenseGun',aim(14,11))!;
  expect(shot.weapon.hits).toBe(5);
  expect(shot.hits.map(h=>h.id)).toEqual(['P02','P03']);
  const fired=act(b,command(b,{type:'attack',id:u.id,weapon:'fortressDefenseGun',target:aim(14,11)}))!;
  expect(fired.units[0]!.usedOrgans).toEqual(['turretL','turretR']);
  expect(canArm(fired,fired.units[0]!,'fortressLeft')).toBe(false);
  expect(canArm(fired,fired.units[0]!,'fortressRight')).toBe(false);
  const guarded=act(fired,command(fired,{type:'guard',id:u.id}));
  expect(guarded?.units[0]?.guarding).toBe(true);
});

it('resolves a fixed warned shot under electronic status and preserves its turret state in saves',()=>{
  const {b,campaign}=setup();
  const u=b.units[0]!;
  const warned=act(b,command(b,{type:'attack',id:u.id,weapon:'fortressPiercer',target:aim(11,5)}))!;
  expect(warned.warning).toMatchObject({due:4,target:{origin:[11,10]},weapon:'fortressPiercer'});
  expect(warned.units[0]!.usedOrgans).toEqual(['mainTurret']);
  expect(canArm(warned,warned.units[0]!,'fortressMain')).toBe(false);
  expect(canArm(warned,warned.units[0]!,'fortressRight')).toBe(true);
  const saved=encode({campaign:{...campaign,nextBattle:2},battle:warned},'fortress',undefined,scenario);
  expect(decode(JSON.parse(JSON.stringify(saved)),'official',scenario).payload.battle?.units[0]?.usedOrgans).toEqual(['mainTurret']);
  const post=act(warned,command(warned,{type:'end'}))!;
  post.units[1]!.at=[12,5]; // Retreat does not rotate or expand the fixed cells.
  const due=act(post,command(post,{type:'end'}))!;
  due.units[0]!.electronicStop={through:4,immuneThrough:5,reduced:true};
  due.units[0]!.disruptionThrough=4;
  due.units[0]!.parts.engine=0;
  expect(effectiveAttack(due,due.units[0]!)).toBeCloseTo(160*0.7*0.8);
  expect(canArm(due,due.units[0]!,'fortressMissile')).toBe(false);
  expect(canArm(due,due.units[0]!,'fortressMain')).toBe(false);
  const action=enemyAction(due);
  expect(action).toMatchObject({type:'attack',weapon:'fortressPiercer'});
  const released=act(due,command(due,action))!;
  expect(released.warning).toBeUndefined();
  expect(released.units[0]!.cooldown.fortressPiercer).toBe(8);
  expect(released.units[1]!.hp).toBe(4000);
  expect(paths(released,released.units[0]!).size).toBe(0);
});

it('applies directional armor and damage to movement and turret coverage independently',()=>{
  const {b}=setup();
  const target=b.units[0]!, attacker=b.units[1]!;
  attacker.weapons=['tank'];
  attacker.at=[11,8];
  const hit=(source:typeof attacker,x:number,y:number,board:Battle=b)=>planAttack(board,source,'tank',aim(x,y))!.hits[0]!.damage;
  const frontal=hit(attacker,11,10);
  const side=hit({...attacker,at:[8,11]},10,11);
  const rear=hit({...attacker,at:[11,15],facing:0},11,13);
  expect(frontal).toBeLessThan(side);
  expect(side).toBeLessThan(rear);
  target.parts.frontL=0;
  expect(hit(attacker,11,10)).toBeGreaterThan(frontal);
  expect(hit({...attacker,at:[8,11]},10,11)).toBe(side);
  expect(effectiveAffinity(b,target,'shell','armor')).toBe(125);
  expect(effectiveAffinity(b,target,'electric','armor')).toBe(150);
  target.parts.armor=0;
  expect(effectiveDefense(target)).toBe(45);
  target.parts.turretL=0;
  const partial=planAttack(b,target,'fortressDefenseGun',aim(14,11))!;
  expect(partial.weapon.hits).toBe(3);
  expect(partial.hits.map(h=>h.id)).toEqual(['P02']);
  target.parts.trackL=0;
  expect(movement(target)).toBe(1);
  target.parts.trackR=0;
  expect(movement(target)).toBe(0);
  expect(paths(b,target).size).toBe(0);
});
