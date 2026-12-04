import { expect, it } from 'vitest';
import { planAttack } from '../../src/games/monster-wars/attack';
import { act, command, legalTargets } from '../../src/games/monster-wars/battle';
import { unit, type Battle } from '../../src/games/monster-wars/battle-state';
import { weaponFor } from '../../src/games/monster-wars/catalog';
import type { Cell, Layer } from '../../src/games/monster-wars/types';

function scene(model:string,id:string,at:Cell=[5,8]){
  const u=unit({id:'source',model,at,facing:0},'player',1,100);
  const w=weaponFor(model,id);
  u.weapons.push(id);
  u.ammo[id]=u.capacity[id]=w.uses!;
  const b:Battle={id:1,mission:'MVP01',difficulty:'easy',side:'player',revision:0,rules:3,size:13,
    round:1,terrain:Array(169).fill('plain'),units:[u],spawned:[],log:[],stats:{}};
  return {u,b};
}
function foe(b:Battle,id:string,at:Cell,model='K03'){
  const v=unit({id,model,at,facing:0},'enemy',1,100);
  v.hp=v.maxHp=9000;b.units.push(v);return v;
}
const aim=(at:Cell,layer:Layer='ground')=>({at,layer});
const block=(b:Battle,x:number,y:number)=>{b.terrain[y*b.size+x]='building';};

it('W22/W23 are aircraft to ground, with a cross and a piercing single-cell impact respectively',()=>{
  const guided=scene('lightBomber','W22'),pierce=scene('heavyBomber','W23');
  for(const {b} of [guided,pierce]){
    foe(b,'giant',[5,4],'K21');
    block(b,5,6);
  }
  const a=planAttack(guided.b,guided.u,'W22',aim([5,5]))!;
  const z=planAttack(pierce.b,pierce.u,'W23',aim([5,5]))!;
  expect(a.area).toHaveLength(5);
  expect(z.area).toEqual([[5,5]]);
  expect(z.weapon).toMatchObject({pierce:30,partBonus:40});
  expect([a.sourceLayer,z.sourceLayer]).toEqual(['air','air']);
  expect(planAttack(guided.b,guided.u,'W22',aim([5,5],'air'))).toBeNull();
  guided.u.flightLayer='ground';
  expect(planAttack(guided.b,guided.u,'W22',aim([5,5]))).toBeNull();
});

it('W24 anchors the near row, allows left and right from the same empty anchor, and clips the rotated strip',()=>{
  const {b,u}=scene('heavyBomber','W24');
  foe(b,'left',[4,4]);
  foe(b,'right',[6,4]);
  const at:Cell=[5,6];
  const [l,r]=(['left','right'] as const).map(strip=>planAttack(b,u,'W24',{...aim(at),strip})!);
  expect(l?.hits.map(h=>h.id)).toEqual(['left']);
  expect(r?.hits.map(h=>h.id)).toEqual(['right']);
  expect(l?.area).toHaveLength(10);
  expect(l?.area).toContainEqual([4,2]);
  expect(l?.area).not.toContainEqual([5,7]);
  expect(legalTargets(b,u,'W24').filter(c=>String(c.target.at)===String(at)).map(c=>c.target.strip))
    .toEqual(['left','right']);
  expect(planAttack(b,u,'W24',aim(at))).toBeNull();
  u.at=[8,0];u.facing=1;
  foe(b,'edge',[12,0]);
  const clipped=planAttack(b,u,'W24',{...aim([10,0]),strip:'left'})!;
  expect(clipped.area).toEqual([[10,0],[11,0],[12,0]]);
});

it('W25 is a two-layer cross but W40 hits only the selected layer in a 3×3 square',()=>{
  for(const [id,model] of [['W25','heavyArt'],['W40','emTank']] as const){
    const {b,u}=scene(model,id);
    foe(b,'ground',[5,4]);
    foe(b,'air',[5,4],'K04');
    const plan=planAttack(b,u,id,aim([5,4],'air'))!;
    expect(plan.area).toHaveLength(id==='W25'?5:9);
    expect(plan.hits.map(h=>h.id)).toEqual(id==='W25'?['ground','air']:['air']);
  }
});

it('W41 stops at shielding terrain, pierces both layers, and cannot fire after moving or off its front line',()=>{
  const {b,u}=scene('emTank','W41');
  foe(b,'low',[5,5]);
  foe(b,'high',[5,5],'K04');
  foe(b,'hidden',[5,2]);
  block(b,5,4);
  expect(planAttack(b,u,'W41',aim([5,2]))).toBeNull();
  expect(planAttack(b,u,'W41',aim([6,5]))).toBeNull();
  const plan=planAttack(b,u,'W41',aim([5,5]))!;
  expect(plan.hits.map(h=>h.id)).toEqual(['low','high']);
  expect(plan.area).not.toContainEqual([5,3]);
  u.usedMovement=true;
  expect(planAttack(b,u,'W41',aim([5,5]))).toBeNull();
});

it('W43 pushes its more distant survivors first from the ground footprint, one move per entity',()=>{
  const {b,u}=scene('armoredCar','W43');
  foe(b,'near',[5,7]);foe(b,'far',[5,6]);
  foe(b,'above',[5,7],'K04');foe(b,'outside',[6,5]);
  const target=aim([5,7]);
  const plan=planAttack(b,u,'W43',target)!;
  expect(plan.hits.map(h=>h.id)).toEqual(['near','far']);
  const result=act(b,command(b,{type:'attack',id:u.id,weapon:'W43',target}))!;
  expect(result.events?.filter(e=>e.kind==='move')).toMatchObject([
    {entity:'far',to:[5,5],forced:true},{entity:'near',to:[5,6],forced:true},
  ]);
  expect(result.units[0]?.ammo.W43).toBe(2);
});
