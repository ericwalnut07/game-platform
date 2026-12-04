import { expect,it } from 'vitest';
import { effectiveAffinity, planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { applyElectronicStop, effectiveAttack, unit, type Battle } from '../../src/games/monster-wars/battle-state';
import { act, command, movement, paths } from '../../src/games/monster-wars/battle';
import { freshCampaign, rosterEntryReady, validEntry } from '../../src/games/monster-wars/campaign';
import { designationTargetLabel, designationTargets, equipment } from '../../src/games/monster-wars/catalog';
import { movePaths, poseKey } from '../../src/games/monster-wars/grid';

const board=(...units:Battle['units']):Battle=>({
  id:1,mission:'MVP01',difficulty:'normal',rules:3,size:10,round:4,side:'player',revision:0,
  terrain:Array(100).fill('plain'),units,spawned:[],stats:{},log:[],
});

it('has no unfinished additional equipment from P01 through P38, including the real defensive EMP modifier',()=>{
  const ids=Array.from({length:38},(_,n)=>'P'+String(n+1).padStart(2,'0'));
  expect(ids.filter(id=>!Object.hasOwn(equipment,id)||equipment[id]!.corePending)).toEqual([]);
  expect(rosterEntryReady({model:'tank',weapons:[],equipment:['P12']})).toBe(true);
  const tank=unit({id:'tank',model:'tank',at:[4,5],facing:0},'player',1,100);
  const b=board(tank);
  tank.equipment=['P12'];
  expect(effectiveAffinity(b,tank,'electric')).toBe(80);
  tank.disruptionThrough=b.round;
  expect(effectiveAttack(b,tank)).toBeCloseTo(tank.atk*.9);
  delete tank.disruptionThrough;
  const speed=movement(tank,b.round);
  expect(applyElectronicStop(b,tank)).toBe(true);
  expect([tank.main,tank.move]).toEqual([true,true]);
  expect(effectiveAttack(b,tank)).toBeCloseTo(tank.atk*.8);
  expect(movement(tank,b.round)).toBe(speed-1);
  expect(applyElectronicStop(b,tank)).toBe(false);
});

it('applies P19 to forest and rubble only and never unlocks blocked paths',()=>{
  const tank=unit({id:'tank',model:'tank',at:[4,4],facing:0},'player',1,100);
  const b=board(tank);
  b.terrain[34]='forest'; b.terrain[43]='rubble'; b.terrain[45]='water'; b.terrain[54]='mountain';
  for(const at of [[4,3],[3,4],[5,4],[4,5]] as const){
    const key=poseKey({...tank,at:[...at]});
    const old=movePaths(b,tank,2,false).get(key)?.at(-1)?.cost;
    const withP19=movePaths(b,tank,2,false,[],false,false,true).get(key)?.at(-1)?.cost;
    expect([old,withP19]).toEqual(at[0]<5&&at[1]<5?[2,1]:[undefined,undefined]);
  }
  const monster=unit({id:'monster',model:'K26',at:[4,4],facing:0},'enemy',1,100);
  const city=board(monster);
  city.terrain[34]='building';
  const forward=poseKey({...monster,at:[4,3]});
  expect(movePaths(city,monster,2,false,[],false,false,true).get(forward)?.at(-1)?.cost).toBe(2);
});

it('applies free P20 turning as movement, so stationary P32 does not fire afterwards',()=>{
  const tank=unit({id:'tank',model:'tank',at:[4,4],facing:0},'player',1,100);
  const foe=unit({id:'foe',model:'K03',at:[6,4],facing:0},'enemy',1,100);
  tank.equipment=['P20','P32']; tank.discount=true;
  const b=board(tank,foe);
  const pose={at:tank.at,facing:1} as const;
  expect(paths(b,tank).get(poseKey(pose))?.at(-1)?.cost).toBe(0);
  const moved=act(b,command(b,{type:'move',id:tank.id,pose}))!;
  expect(moved.units[0]).toMatchObject({usedMovement:true,move:false,moved:0,discount:false});
  const aim={at:foe.at,layer:'ground'} as const;
  const withP32=planAttack(moved,moved.units[0]!,'tank',aim)!;
  moved.units[0]!.equipment=[];
  const control=planAttack(moved,moved.units[0]!,'tank',aim)!;
  expect(withP32.hits).toEqual(control.hits);
});

it.each([
  ['W28:burn',4,2],['W28:regenerationSuppressed',3,3],
] as const)('allows P30 to extend exactly one eligible W28 effect: %s',(designation,burn,suppression)=>{
  const source=unit({id:'source',model:'heavyMissile',at:[4,5],facing:0},'player',1,100);
  const foe=unit({id:'foe',model:'K12',at:[4,2],facing:0},'enemy',1,100);
  const entry={model:'heavyMissile',weapons:['W28'],equipment:['P30'],equipmentTargets:{P30:designation}};
  expect(designationTargets('P30','heavyMissile',['W28','W32','W34','W50'])).toEqual(['W28:burn','W28:regenerationSuppressed']);
  expect(designationTargetLabel('heavyMissile',designation)).toContain(designation==='W28:burn'?'燃焼':'再生抑制');
  expect(rosterEntryReady(entry)).toBe(true);
  expect(rosterEntryReady({...entry,equipmentTargets:{P30:'W28'}})).toBe(false);
  source.equipment=entry.equipment;source.equipmentTargets=entry.equipmentTargets;source.weapons.push('W28');
  source.ammo.W28=3;source.capacity.W28=3;
  const b=board(source,foe);
  const attack=planAttack(b,source,'W28',{at:foe.at,layer:'ground'})!;
  resolveAttack(b,source,'W28',attack);
  expect([foe.burn?.remaining,foe.regenerationSuppressed]).toEqual([burn,suppression]);
});

it('requires a real weapon designation and bars duplicate or incompatible ammo expansions',()=>{
  const c=freshCampaign('official');c.open.push('W11','P24','P26','P23','P27','P37','W49');
  const entry={model:'tank',weapons:['W09','W11'],equipment:['P24'],equipmentTargets:{P24:'W09'}};
  expect(validEntry(c,entry)).toBe(true);
  expect(designationTargets('P24','tank',entry.weapons)).toEqual(['W09','W11']);
  expect(rosterEntryReady(entry)).toBe(true);
  expect(rosterEntryReady({...entry,weapons:['W11']})).toBe(false);
  for(const equipment of [['P24','P26'],['P24','P24'],['P23','P26']])
    expect(validEntry(c,{...entry,equipment})).toBe(false);
  expect(designationTargets('P24','supportDrone',['W49'])).toEqual([]);
  expect(designationTargets('P37','supportDrone',[])).toEqual(['droneSupply','droneRepair']);
});

it('adds only one air supply point with P36 even when each attack round costs two points',()=>{
  const drone=unit({id:'supply',model:'supportDrone',at:[4,5],facing:0},'player',1,100);
  drone.equipment=['P36'];
  const plane=unit({id:'plane',model:'interceptor',at:[4,4],facing:0},'player',1,100);
  plane.weapons.push('W14','W32');
  plane.ammo.W14=plane.ammo.W32=0;plane.capacity.W14=plane.capacity.W32=4;
  const b=board(drone,plane);
  const one=planAttack(b,drone,'droneSupply',{at:plane.at,layer:'air',ammo:'W32'})!;
  const two=planAttack(b,drone,'droneSupply',{at:plane.at,layer:'air',ammo:'W14'})!;
  expect([one.support?.amount,two.support?.amount]).toEqual([1,2]);
  resolveAttack(b,drone,'droneSupply',one);
  expect([drone.ammo.droneSupply,plane.ammo.W32]).toEqual([3,1]);
});

it('counts a live movement or electronic debuff for P33 once, not an expired effect or its immunity',()=>{
  const source=unit({id:'a',model:'infantry',at:[4,5],facing:0},'player',1,100);
  source.equipment=['P33'];source.atk=200;
  const foe=unit({id:'b',model:'R04',at:[4,3],facing:0},'enemy',1,100);
  const b=board(source,foe);
  const damage=()=>planAttack(b,source,'rifle',{at:foe.at,layer:'ground'})!.hits[0]!.damage;
  const unmodified=damage();
  foe.bound={source:'a',through:b.round-1,immuneThrough:b.round,frozen:true};
  foe.electronicStop={through:b.round-1,immuneThrough:b.round};
  expect(damage()).toBe(unmodified);
  foe.disruptionThrough=b.round;
  const boosted=damage();
  expect(boosted).toBeGreaterThan(unmodified);
  foe.bound.through=b.round;
  expect(damage()).toBe(boosted);
  delete foe.disruptionThrough;
  expect(damage()).toBe(boosted);
});
