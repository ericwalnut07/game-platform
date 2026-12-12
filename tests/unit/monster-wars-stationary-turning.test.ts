import {expect,it} from 'vitest';
import {canArm,planAttack} from '../../src/games/monster-wars/attack';
import {act,autoAction,command,enemyAction} from '../../src/games/monster-wars/battle';
import {createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {decode,encode} from '../../src/games/monster-wars/save';
import {weaponDescription} from '../../apps/monster-wars/presentation';

const scenario={mission:'M01',difficulty:'normal'} as const;
function setup(){
  const c=directCampaign(scenario.mission,scenario.difficulty);
  const b=createBattle(c,scenario.mission,scenario.difficulty,true);
  const source=unit({id:'P01',model:'emCannonCar',at:[4,5],facing:0},'player',1,100);
  const foe=unit({id:'E01',model:'K03',at:[8,6],facing:0},'enemy',1,100);
  foe.hp=foe.maxHp=4000;
  b.units=[source,foe];b.terrain.fill('plain');
  return {c,b,source,foe};
}
const bolt='largeEmCannon';

it('allows a real stationary shot after turning in place, including across save/resume',()=>{
  const {c,b,source,foe}=setup();
  const aim={at:foe.at,layer:'ground'} as const;
  expect(planAttack(b,source,bolt,aim)).toBeNull();
  const turned=act(b,command(b,{type:'move',id:source.id,pose:{at:source.at,facing:1}}))!;
  expect(turned.units[0]).toMatchObject({at:source.at,facing:1,move:false,main:true,usedMovement:true,moved:0,turnedInPlace:true});
  const saved=encode({campaign:{...c,nextBattle:2},battle:turned},'stationary-turn',undefined,scenario);
  const restored=decode(saved,'official',scenario).payload.battle!;
  expect(restored.units[0]?.turnedInPlace).toBe(true);
  const fired=act(restored,command(restored,{type:'attack',id:source.id,weapon:bolt,target:aim}))!;
  expect(fired.units[1]!.hp).toBeLessThan(foe.hp);
  expect(fired.units[0]!.ammo[bolt]).toBe(source.ammo[bolt]!-1);
  const legacy=structuredClone(turned);delete legacy.units[0]!.turnedInPlace;
  expect(planAttack(legacy,legacy.units[0]!,bolt,aim)).toBeNull();
  expect(weaponDescription(source.model,bolt).conditions.join(' ')).toContain('その場での向き変更のみなら使用可');
});

it('still blocks firing after a path translates as well as rotating',()=>{
  const {b,source,foe}=setup();
  const aim={at:foe.at,layer:'ground'} as const;
  const after=act(b,command(b,{type:'move',id:source.id,pose:{at:[4,4],facing:1}}))!;
  const moved=after.units[0]!;
  expect(moved).toMatchObject({at:[4,4],facing:1,usedMovement:true,move:false,moved:1});
  expect(moved.turnedInPlace).toBeUndefined();
  expect(planAttack(after,moved,bolt,aim)).toBeNull();
  expect(planAttack(after,{...moved,usedMovement:false},bolt,aim)).not.toBeNull();
});

it('does not classify takeoff at an unchanged position as a turn',()=>{
  const {b}=setup();
  const flyer=unit({id:'P01',model:'K15',at:[4,5],facing:0,flightLayer:'ground'},'player',1,100);
  b.units[0]=flyer;
  const after=act(b,command(b,{type:'move',id:flyer.id,pose:{at:flyer.at,facing:0,flightLayer:'air'}}))!;
  expect(after.units[0]).toMatchObject({at:flyer.at,flightLayer:'air',usedMovement:true,moved:0});
  expect(after.units[0]!.turnedInPlace).toBeUndefined();
});

it('allows enemy AI to plan the stationary shot from a turning-only path',()=>{
  const {b,source,foe}=setup();
  source.side='enemy';
  foe.side='player';
  foe.move=foe.main=false;
  b.side='enemy';
  const pivot=enemyAction(b);
  expect(pivot).toMatchObject({type:'move',id:source.id,pose:{at:source.at,facing:1}});
  const turned=act(b,command(b,pivot))!;
  expect(canArm(turned,turned.units[0]!,bolt)).toBe(true);
  expect(enemyAction(turned)).toMatchObject({type:'attack',id:source.id,weapon:bolt});
});

it('lets full player auto turn to land the stationary attack in the same round',()=>{
  const {b,source}=setup();
  source.automatic=true;
  b.automation='run';
  const pivot=autoAction(b);
  expect(pivot).toMatchObject({type:'move',id:source.id,pose:{at:source.at,facing:1}});
  const turned=act(b,command(b,pivot))!;
  expect(autoAction(turned)).toMatchObject({type:'attack',id:source.id,weapon:bolt});
});
