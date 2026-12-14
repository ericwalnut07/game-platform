import { expect, it } from 'vitest';
import { timeline } from '../../apps/monster-wars/vfx/timeline';
import { trials, trial } from '../../apps/monster-wars/vfx/trial';
import { planAttack, resupplyAmount } from '../../src/games/monster-wars/attack';
import { act, command, legalTargets, paths } from '../../src/games/monster-wars/battle';
import { unit, type Battle, type Target } from '../../src/games/monster-wars/battle-state';
import { loadoutItemCost, weaponFor } from '../../src/games/monster-wars/catalog';

const aim=(x:number,y:number,layer:Target['layer']='ground'):Target=>({at:[x,y],layer});
const ids='W02 W03 W05 W07 W08 W10 W15 W21 W36 W37 W38 W39 W42'.split(' ');
const relevant=(id:string)=>trial(trials.find(s=>s.weapon===id)!);

it.each(ids)('%s executes the real preview, spends one round and has a rendered effect',id=>{
  const {before,after}=relevant(id);
  expect(after).not.toBeNull();
  const fired=after!.units.find(u=>u.id==='demo-source')!,was=before.units.find(u=>u.id===fired.id)!;
  expect(fired.ammo[id]).toBe(was.ammo[id]!-1);
  expect(timeline(before,after!,'normal').effects.length).toBeGreaterThan(0);
  expect(after!.events).toContainEqual(expect.objectContaining({kind:'attack',weapon:id,strikes:weaponFor(fired.model,id).hits??1}));
});

it('aims spread weapons in selectable cardinal axes and checks each cell’s direct LOS',()=>{
  const {before}=relevant('W07'),source=before.units[0]!;
  const [x,y]=source.at;
  const hidden=unit({id:'hidden',model:'K03',at:[x-3,y],facing:0},'enemy',1,100);
  const visible=unit({id:'visible',model:'K03',at:[x-1,y+1],facing:0},'enemy',1,100);
  const north=unit({id:'north',model:'K03',at:[x,y-2],facing:0},'enemy',1,100);
  before.units=[source,hidden,visible,north];
  before.terrain[y*before.size+x-1]='building';
  const west=planAttack(before,source,'W07',aim(x-1,y))!;
  expect(west.hits.map(h=>h.id)).toEqual(['visible']);
  expect(west.area).not.toContainEqual([x-3,y]);
  expect(legalTargets(before,source,'W07').map(t=>t.target.at)).toEqual(expect.arrayContaining([[x-1,y],[x,y-1]]));
  const east=planAttack(before,source,'W07',aim(x+1,y));
  expect(east).toBeNull();
});

it.each(['W15','W39'])('%s cannot fire and move in either order',id=>{
  const {before,after}=relevant(id),source=before.units[0]!;
  const available=legalTargets(before,source,id)[0]!;
  expect(available).toBeDefined();
  const moved=paths(before,source).values().next().value?.at(-1);
  expect(moved).toBeDefined();
  const shotAfterMove=planAttack(before,{...source,usedMovement:true},id,available.target);
  expect(shotAfterMove).toBeNull();
  expect(after!.units[0]!.move).toBe(false);
  expect(act(after!,command(after!,{type:'move',id:source.id,pose:moved!}))).toBeNull();
});

it('keeps the adopted Chapter 3/4 performance and the current official weapon costs',()=>{
  expect(weaponFor('rocketArt','W21')).toMatchObject({power:55,hits:4,shape:'cross',indirect:true,range:[3,7],afterMove:60,uses:3,supplyPoints:2});
  expect(weaponFor('longRangeAA','W36')).toMatchObject({attribute:'electric',power:210,range:[2,7],uses:3,supplyPoints:2,layers:['air']});
  expect(weaponFor('heavyHeli','W36')).toMatchObject({layers:['ground','air']});
  expect(weaponFor('emTank','W37')).toMatchObject({attribute:'beam',power:190,pierce:30,afterMove:80});
  expect(weaponFor('heavyFighter','W38')).toMatchObject({power:45,hits:6,uses:4,supplyPoints:1});
  expect(weaponFor('heavyBeamCar','W39')).toMatchObject({power:250,pierce:40,partBonus:30,stationary:true});
  expect(weaponFor('tank','W42')).toMatchObject({power:220,pierce:20,layers:['ground']});
  expect(ids.map(id=>loadoutItemCost(id,'official'))).toEqual([1,2,2,3,3,4,3,4,4,4,3,5,3]);
  const {after}=relevant('W36'),v=after!.units[0]!;
  expect(resupplyAmount(v,{...weaponFor('supply','supply'),power:1},v,'W36')).toBe(0);
  expect(resupplyAmount(v,weaponFor('combinedSupport','combinedSupply'),v,'W36')).toBe(1);
});

it('uses front-row origins for W10 tank mounts, with all-direction launchers on rocket infantry',()=>{
  const {before}=relevant('W10'),source=before.units[0]!,from:[number,number]=[5,6];
  const foe=unit({id:'behind',model:'K03',at:[5,10],facing:0},'enemy',1,100);
  const map={...before,units:[source,foe]} satisfies Battle;
  const withArm=(model:string)=>{
    const u=unit({id:'demo-source',model,at:from,facing:0},'player',1,100);
    u.weapons.push('W10');u.ammo.W10=4;return u;
  };
  for(const model of ['tank','heavy','kaijuTank','mobileTank','emTank']){
    const u=withArm(model);
    expect(planAttack({...map,units:[u,foe]},u,'W10',aim(...foe.at))).toBeNull();
  }
  for(const model of ['rocket','heavyMissile']){
    const u=withArm(model);
    expect(planAttack({...map,units:[u,foe]},u,'W10',aim(...foe.at))).not.toBeNull();
  }
});
