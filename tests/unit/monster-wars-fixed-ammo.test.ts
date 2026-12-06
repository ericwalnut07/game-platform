import { expect, it } from 'vitest';
import { advanceMissionForty, createBattle, playerUnits, unit } from '../../src/games/monster-wars/battle-state';
import { directCampaign, freshCampaign } from '../../src/games/monster-wars/campaign';
import { models, weaponFor } from '../../src/games/monster-wars/catalog';
import { decode, encode } from '../../src/games/monster-wars/save';

const capacities=[
  ['lightBomber','lightBomberBomb',7],['precisionBomber','precisionBomberBomb',6],
  ['heavyBomber','heavyBomberBomb',6],['strategicBomber','strategicBomb',4],
  ['heavyBeamCar','largeBeam',7],['superHeavyArt','superHeavyCannon',7],
  ['jamDrone','droneJam',6],['emCannonCar','largeEmCannon',7],
  ['superMissileCar','superMissile',4],['bindCar','bindingLauncher',7],
] as const;
const pose=(model:string)=>({id:'P01',model,at:[0,0] as [number,number],facing:0 as const});

it.each(capacities)('loads %s with the approved %s capacity of %i',(model,weapon,count)=>{
  expect(models[model]!.weapons).toContain(weapon);
  expect(weaponFor(model,weapon).uses).toBe(count);
  expect(unit(pose(model),'player',60,100)).toMatchObject({ammo:{[weapon]:count},capacity:{[weapon]:count}});
  expect(Object.values(models).some(m=>!m.slots&&m.weapons.includes(weapon))).toBe(false);
});

it('preserves the bombing ammo bay and binding merit limits',()=>{
  const c=freshCampaign('official');
  const bomber={...c,roster:[{model:'precisionBomber',weapons:[],equipment:['P25']}]};
  expect(unit(pose('precisionBomber'),'player',60,100,bomber,0).capacity.precisionBomberBomb).toBe(7);
  const bind={...c,merits:{bindCar:{effectiveBind:10000}}};
  expect(unit(pose('bindCar'),'player',60,100,bind).capacity.bindingLauncher).toBe(10);
});

it.each([[7,4],[5,3]] as const)('keeps saved capacity %i and replenishes %i on the M40 transition',(capacity,refill)=>{
  const spec={mission:'M40',difficulty:'inferno'} as const;
  const c={...directCampaign(spec.mission,spec.difficulty),roster:[{model:'emCannonCar',weapons:[],equipment:[]}]};
  const battle=createBattle(c,spec.mission,spec.difficulty,true);
  const gun=playerUnits(battle)[0]!;
  expect(gun.capacity.largeEmCannon).toBe(7);
  gun.capacity.largeEmCannon=capacity;
  gun.ammo.largeEmCannon=0;
  const save=decode(encode({campaign:{...c,nextBattle:2},battle},'fixed-ammo',undefined,spec),'official',spec);
  const resumed=save.payload.battle!;
  expect(playerUnits(resumed)[0]).toMatchObject({capacity:{largeEmCannon:capacity},ammo:{largeEmCannon:0}});
  resumed.result='win';
  advanceMissionForty(resumed);
  expect(resumed.stage).toBe(2);
  expect(playerUnits(resumed)[0]).toMatchObject({capacity:{largeEmCannon:capacity},ammo:{largeEmCannon:refill}});
});
