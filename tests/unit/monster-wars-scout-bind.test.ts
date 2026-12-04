import { expect, it } from 'vitest';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { act, command, movement, paths } from '../../src/games/monster-wars/battle';
import { createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { directCampaign, rosterEntryReady, sortieError } from '../../src/games/monster-wars/campaign';
import { encode, decode } from '../../src/games/monster-wars/save';

const scenario={mission:'M16',difficulty:'hard'} as const;
const aim=(x:number,y:number)=>({at:[x,y] as [number,number],layer:'ground' as const});
const entry=(model:string)=>({model,weapons:[],equipment:[]});
function setup(){
  const campaign={...directCampaign(scenario.mission,scenario.difficulty),roster:[entry('scoutCar'),entry('bindCar')]};
  expect(campaign.open).toEqual(expect.arrayContaining(['scoutCar','bindCar']));
  expect(campaign.roster.every(rosterEntryReady)).toBe(true);
  expect(sortieError(campaign,scenario.mission,scenario.difficulty,true)).toBe('');
  const b=createBattle(campaign,scenario.mission,scenario.difficulty,true);
  const scout=unit({id:'P01',model:'scoutCar',at:[8,10],facing:0},'player',1,100);
  const bind=unit({id:'P02',model:'bindCar',at:[14,10],facing:0},'player',1,100);
  const small=unit({id:'foe',model:'K03',at:[14,6],facing:2},'enemy',1,100);
  small.hp=small.maxHp=5000;
  const target=unit({id:'K22',model:'K22',at:[10,4],facing:2},'enemy',1,100);
  b.units=[scout,bind,small,target];b.terrain.fill('plain');
  return {campaign,b};
}

it('awards the scout voluntary net movement only upon an effective attack and preserves it in saves',()=>{
  const {b,campaign}=setup();
  const pose={at:[8,6] as [number,number],facing:0 as const};
  const moved=act(b,command(b,{type:'move',id:'P01',pose}))!;
  expect(moved.units[0]!.scoutDistance).toBe(4);
  expect(moved.stats.scoutCar?.effectiveMovement).toBeUndefined();
  const save=encode({campaign:{...campaign,nextBattle:2},battle:moved},'scout-net',undefined,scenario);
  expect(decode(JSON.parse(JSON.stringify(save)),'official',scenario).payload.battle?.units[0]?.scoutDistance).toBe(4);
  const post=act(moved,command(moved,{type:'attack',id:'P01',weapon:'scoutAutocannon',target:aim(10,6)}))!;
  expect(post.stats.scoutCar?.effectiveMovement).toBe(4);
  expect(post.units[0]!.scoutDistance).toBeUndefined();
});

it('adds rank and P31 in the same step and ignores the scout merit on reactions or <4 net cells',()=>{
  const {b}=setup(), scout=b.units[0]!;
  scout.at=[8,6]; scout.atk=250; scout.moved=4; scout.scoutDistance=4;
  const target=b.units[3]!;
  target.parts={};target.partMax={};target.facing=0;
  const damage=(reaction=false)=>planAttack(b,scout,'scoutAutocannon',aim(10,6),{reaction})!.hits[0]!.damage;
  scout.ranks=[0,0,0]; const base=damage(); const reactionBase=damage(true);
  scout.equipment=['P31']; const gearDamage=damage();
  scout.ranks=[0,0,3]; const rankedDamage=damage();
  expect(rankedDamage).toBeGreaterThan(gearDamage);
  expect(rankedDamage/base).toBeCloseTo(1.33,1);
  expect(damage(true)).toBe(reactionBase);
  scout.scoutDistance=3;
  expect(damage()).toBe(gearDamage);
  const react=planAttack(b,scout,'scoutAutocannon',aim(10,6),{reaction:true})!;
  resolveAttack(b,scout,'scoutAutocannon',react);
  expect(b.stats.scoutCar?.effectiveMovement).toBeUndefined();
});

it('binds a survivor once, records actual enemy-turn loss and ignores existing bind immunity',()=>{
  const {b}=setup();
  const actor=b.units[1]!;
  const target=b.units[2]!;
  const shot={type:'attack',id:actor.id,weapon:'bindingLauncher',target:aim(14,6)} as const;
  const attacked=act(b,command(b,shot))!;
  expect(attacked.units[1]!.ammo.bindingLauncher).toBe(4);
  expect(attacked.units[2]!.bound).toMatchObject({source:actor.id,through:1,immuneThrough:2});
  expect(attacked.stats.bindCar).toMatchObject({effectiveBind:1});
  const enemy=act(attacked,command(attacked,{type:'end'}))!;
  expect(paths(enemy,enemy.units[2]!).size).toBe(0);
  expect(enemy.stats.bindCar?.blockedMovement).toBe(movement(target,enemy.round));
  const immunity=planAttack(attacked,attacked.units[1]!,'bindingLauncher',aim(14,6))!;
  resolveAttack(attacked,attacked.units[1]!,'bindingLauncher',immunity);
  expect(attacked.stats.bindCar?.effectiveBind).toBe(1);
});

it('credits only the original binder and only additional move loss on large targets',()=>{
  const {b}=setup();
  const giant=b.units[3]!;
  giant.bound={source:'P02',through:1,immuneThrough:2};
  giant.chill={source:'P01',through:1};
  const {bound,...unbound}=giant;
  const expected=Math.max(0,movement(unbound,1)-movement(giant,1));
  const enemy=act(b,command(b,{type:'end'}))!;
  expect(enemy.stats.bindCar?.blockedMovement??0).toBe(expected);
  giant.electronicStop={through:1,immuneThrough:2};
  const stopped=act(b,command(b,{type:'end'}))!;
  expect(stopped.stats.bindCar?.blockedMovement).toBeUndefined();
  giant.bound={source:'P01',through:1,immuneThrough:2};
  delete giant.electronicStop;
  const uncredited=act(b,command(b,{type:'end'}))!;
  expect(uncredited.stats.bindCar?.blockedMovement).toBeUndefined();
});

it('applies bindCar rank to HP, fixed ammunition and incoming direct damage',()=>{
  const {b,campaign}=setup();
  const ranked={...campaign,merits:{bindCar:{effectiveBind:135,blockedMovement:450}}};
  const bind=unit({id:'P02',model:'bindCar',at:[14,10],facing:0},'player',1,100,ranked,1);
  expect(bind.maxHp).toBe(312);
  expect(bind.capacity.bindingLauncher).toBe(10);
  const target=b.units[2]!;
  target.at=[14,9]; target.facing=2;
  const weapon=target.weapons.find(id=>planAttack(b,target,id,aim(14,10)))!;
  const compare=(actor:typeof bind)=>planAttack({...b,units:[b.units[0]!,actor,...b.units.slice(2)]},target,weapon,aim(14,10))!.hits[0]!.damage;
  expect(compare(bind)).toBeLessThan(compare(b.units[1]!));
});
