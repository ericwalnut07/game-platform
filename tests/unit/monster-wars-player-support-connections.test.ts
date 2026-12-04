import { expect, it } from 'vitest';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { act, command } from '../../src/games/monster-wars/battle';
import { applyElectronicStop, clearIssuedSupport, createBattle, unit, type Unit } from '../../src/games/monster-wars/battle-state';
import { directCampaign, rosterEntryReady } from '../../src/games/monster-wars/campaign';
import { decode, encode } from '../../src/games/monster-wars/save';

const make=(id:string,model:string,at:[number,number],side:Unit['side']='player')=>unit({id,model,at,facing:0},side,1,100);
function setup(){
  const scenario={mission:'M12',difficulty:'hard'} as const;
  const campaign=directCampaign(scenario.mission,scenario.difficulty);
  const battle=createBattle(campaign,scenario.mission,scenario.difficulty,true);
  battle.terrain.fill('plain');
  const commander=make('command','commandCar',[5,8]), defender=make('guard','barrierCar',[8,8]);
  const tank=make('tank','tank',[5,6]), aircraft=make('air','helicopter',[6,7]);
  const infantry=make('infantry','infantry',[4,8]), apc=make('apc','apc',[6,8]);
  const target=make('foe','K03',[5,4],'enemy');
  target.hp=target.maxHp=10000;
  battle.units=[commander,defender,tank,aircraft,infantry,apc,target];
  return {battle,campaign,commander,defender,tank,aircraft,infantry,apc,target,scenario};
}

it('commands up to three other player units, across layers and through buildings',()=>{
  const {battle,commander,aircraft}=setup();
  expect(rosterEntryReady({model:'commandCar',weapons:[],equipment:[]})).toBe(true);
  commander.ranks=[5,0,5];
  battle.terrain[7*battle.size+6]='building';
  const at={at:aircraft.at,layer:'air'} as const;
  const plan=planAttack(battle,commander,'commandSupport',at)!;
  expect(plan.command?.power).toBe(30);
  expect(plan.command?.ids).toHaveLength(3);
  expect(plan.command?.ids).toContain(aircraft.id);
  expect(plan.command?.ids).not.toContain(commander.id);
  expect(planAttack(battle,commander,'commandSupport',{at:commander.at,layer:'ground'})).toBeNull();
  resolveAttack(battle,commander,'commandSupport',plan);
  aircraft.at=[0,0];
  expect(aircraft.commands?.[commander.id]).toBe(30);
  clearIssuedSupport(battle,commander);
  expect(aircraft.commands?.[commander.id]).toBeUndefined();
});

it('counts only effective merit, once per target and issue, and validates save restoration',()=>{
  const {battle,campaign,scenario,commander,tank,target}=setup();
  const at={at:target.at,layer:'ground'} as const;
  const initial=planAttack(battle,tank,'tank',at)!.hits[0]!.damage;
  const issue=planAttack(battle,commander,'commandSupport',{at:tank.at,layer:'ground'})!;
  resolveAttack(battle,commander,'commandSupport',issue);
  const plan=planAttack(battle,tank,'tank',at)!;
  const boosted=plan.hits[0]!.damage;
  expect(boosted).toBeGreaterThan(initial);
  expect(battle.stats.commandCar).toBeUndefined();
  resolveAttack(battle,tank,'tank',plan);
  resolveAttack(battle,tank,'tank',planAttack(battle,tank,'tank',at)!);
  expect(battle.stats.commandCar).toEqual({commandTargets:1,commandBonusDamage:(boosted-initial)*2,commandedDamage:boosted*2});
  const envelope=encode({campaign:{...campaign,nextBattle:2},battle},'command',undefined,scenario);
  const persisted=decode(JSON.parse(JSON.stringify(envelope)),'official',scenario).payload.battle!;
  expect(persisted.units.find(u=>u.id===commander.id)?.commandCredits).toEqual([tank.id]);
  expect(persisted.units.find(u=>u.id===tank.id)?.commands).toEqual({command:15});
  expect(applyElectronicStop(battle,commander)).toBe(true);
  expect(tank.commands?.[commander.id]).toBeUndefined();
});

it('scales barrier merits and P39, selects other units and awards only actual mitigation',()=>{
  const {battle,defender,tank,target}=setup();
  target.model='tank';target.weapons=['tank'];target.at=[5,4];target.facing=2;
  const aim={at:tank.at,layer:'ground'} as const;
  const before=planAttack(battle,target,'tank',aim)!.hits[0]!.damage;
  defender.at=[7,6];
  defender.ranks=[5,0,5];
  defender.equipment=['P39'];
  expect(rosterEntryReady({model:'barrierCar',weapons:[],equipment:['P39']})).toBe(true);
  defender.main=true;
  const after=act(battle,command(battle,{type:'attack',id:defender.id,weapon:'barrierField',target:aim}))!;
  const guard=after.units.find(u=>u.id===defender.id)!;
  const guarded=after.units.find(u=>u.id===tank.id)!;
  const foe=after.units.find(u=>u.id===target.id)!;
  expect(guard.barriers?.[guard.id]).toBeUndefined();
  expect(guarded.barriers?.[guard.id]).toBe(50);
  expect(guard.ammo.barrierField).toBeUndefined();
  expect(after.stats.barrierCar).toBeUndefined();
  guard.at=[0,0];
  const reduced=planAttack(after,foe,'tank',aim)!;
  expect(reduced.hits[0]!.damage).toBeLessThan(before);
  resolveAttack(after,foe,'tank',reduced);
  expect(after.stats.barrierCar).toEqual({effectiveBarrier:1,barrierReduction:before-reduced.hits[0]!.damage});
  expect(applyElectronicStop(after,guard)).toBe(true);
  expect(guarded.barriers?.[guard.id]).toBeUndefined();
});
