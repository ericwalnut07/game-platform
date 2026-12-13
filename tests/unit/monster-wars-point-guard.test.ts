import {expect,it} from 'vitest';
import {planAttack} from '../../src/games/monster-wars/attack';
import {act,autoAction,canOrderGuardPoint,command,guardPointRadius,validOrder,type Action} from '../../src/games/monster-wars/battle';
import {createBattle,unit,type Battle} from '../../src/games/monster-wars/battle-state';
import {freshCampaign,directCampaign} from '../../src/games/monster-wars/campaign';
import {cellsOf,distance} from '../../src/games/monster-wars/grid';
import {decode,encode} from '../../src/games/monster-wars/save';
import type {Cell} from '../../src/games/monster-wars/types';

function fixture(actorAt:Cell,opponentAt:Cell){
  const c=freshCampaign('official');
  const b=createBattle(c,'M01','normal');
  b.terrain.fill('plain');
  const u={...unit({id:'P01',model:'infantry',at:actorAt,facing:0},'player',30,100),automatic:true};
  const enemy=unit({id:'E01',model:'K01',at:opponentAt,facing:0},'enemy',1,100);
  b.units=[u,enemy];
  return {b,c,u,enemy};
}
function apply(b:Battle,a:Action){
  const next=act(b,command(b,a));
  expect(next).not.toBeNull();
  return next!;
}

it('only issues a point order on an empty cell in either layer and preserves it once occupied',()=>{
  const {b,u}=fixture([5,8],[13,13]);
  const at:Cell=[5,5];
  expect(canOrderGuardPoint(b,at)).toBe(true);
  for(const at of [[-1,4],[16,4],[1.25,4],[5,8]] as Cell[]){
    expect(canOrderGuardPoint(b,at)).toBe(false);
    expect(act(b,command(b,{type:'configure',ids:[u.id],order:{kind:'guardPoint',at}}))).toBeNull();
  }
  const airborne=unit({id:'P02',model:'lightHeli',at,facing:0},'player',30,100);
  b.units.push(airborne);
  expect(canOrderGuardPoint(b,at)).toBe(false);
  expect(act(b,command(b,{type:'configure',ids:[u.id],order:{kind:'guardPoint',at}}))).toBeNull();
  b.units.pop();
  const next=apply(b,{type:'configure',ids:[u.id],order:{kind:'guardPoint',at}});
  next.units[1]!.at=at;
  expect(validOrder(next,next.units[0]!.order!)).toBe(true);
  const after=apply(next,{type:'configure',ids:[u.id],automatic:false});
  expect(after.units[0]!.order).toEqual({kind:'guardPoint',at});
});

it('saves a valid coordinate order, including when the point is occupied, and rejects malformed coordinates',()=>{
  const {b,c,u}=fixture([5,5],[13,13]);
  u.order={kind:'guardPoint',at:[5,5]};
  const load=()=>decode(JSON.parse(JSON.stringify(encode({campaign:{...c,nextBattle:2},battle:b},'point'))),'official').payload.battle!;
  expect(load().units[0]!.order).toEqual(u.order);
  u.order={kind:'guardPoint',at:[b.size,5]};
  expect(load).toThrow();
  u.order={kind:'guardPoint',at:[3.5,5]};
  expect(load).toThrow();
});

it('moves an automatic unit toward its assigned post even after it has fired',()=>{
  const {b,u}=fixture([5,10],[13,13]);
  const at:Cell=[5,5];
  u.main=false;u.order={kind:'guardPoint',at};b.automation='run';
  const a=autoAction(b);
  expect(a.type).toBe('move');
  const next=apply(b,a);
  expect(distance(next.units[0]!.at,at)).toBeLessThan(distance(u.at,at));
});

it('can choose a short detour when directly approaching a point is blocked',()=>{
  const {b,u,enemy}=fixture([5,11],[13,13]);
  const at:Cell=[5,6];
  u.order={kind:'guardPoint',at};u.chill={through:1};b.automation='run';
  enemy.weapons=[];
  // This turn cannot end closer, but the guard can start skirting the water.
  for(const [x,y] of [[5,10],[6,11],[5,12]] as Cell[])b.terrain[y*b.size+x]='water';
  const a=autoAction(b);
  expect(a.type).toBe('move');
  const moved=apply(b,a).units[0]!;
  expect(moved.at[0]).toBeLessThan(u.at[0]);
  expect(distance(moved.at,at)).toBeGreaterThanOrEqual(distance(u.at,at));
});

it('holds the patrol area without pursuing a distant enemy and attacks foes already in range',()=>{
  const {b,u,enemy}=fixture([5,7],[5,13]);
  u.order={kind:'guardPoint',at:[5,5]};b.automation='run';
  expect(autoAction(b)).toEqual({type:'guard',id:u.id});
  enemy.at=[5,4];
  const attack=autoAction(b);
  expect(attack).toMatchObject({type:'attack',id:u.id,target:{at:enemy.at}});
  expect(apply(b,attack).units[1]!.hp).toBeLessThan(enemy.hp);
});

it('allows a point guard to abandon that radius temporarily to evade a lethal due forecast',()=>{
  const b=createBattle(directCampaign('M24','inferno'),'M24','inferno',true);
  b.round=4;b.automation='end';b.terrain.fill('plain');
  const boss=unit({id:'M24-I-E01',model:'R18',at:[10,10],facing:2},'enemy',53,110);
  const at:Cell=[10,14];
  const u={...unit({id:'P01',model:'kaijuTank',at:[10,16],facing:0},'player',52,100),automatic:true,hp:50,
    order:{kind:'guardPoint',at} as const};
  b.units=[boss,u];
  const target=cellsOf(u)[0]!;
  const plan=planAttack(b,boss,'titanChest',target,{prepare:true})!;
  expect(plan.hits.find(h=>h.id===u.id)!.damage).toBeGreaterThanOrEqual(u.hp);
  b.warning={source:boss.id,weapon:'titanChest',target:{...target,origin:plan.origin},cells:plan.area,due:b.round,delays:0};
  const a=autoAction(b);
  expect(a.type).toBe('move');
  const moved=apply(b,a);
  const actor=moved.units[1]!;
  expect(Math.min(...cellsOf(actor).map(c=>distance(c.at,at)))).toBeGreaterThan(guardPointRadius);
  expect(actor.order).toEqual(u.order);
  const shot=planAttack(moved,moved.units[0]!,'titanChest',moved.warning!.target,{fixed:moved.warning!.cells});
  expect(shot?.hits.find(h=>h.id===u.id)).toBeUndefined();
});

it('can use effective fort cover inside its sector without detouring out of it',()=>{
  const {b,enemy}=fixture([12,10],[10,7]);
  const u=unit({id:'P01',model:'tank',at:[12,10],facing:0},'player',52,100);u.automatic=true;
  const engineer=unit({id:'P02',model:'fortEngineer',at:[10,10],facing:0},'player',52,100);
  const mech=unit({id:enemy.id,model:'R02',at:enemy.at,facing:2},'enemy',52,100);
  mech.weapons=['armSoldoGun'];mech.atk=95;
  const at:Cell=[12,10];
  b.units=[u,mech,engineer];
  b.fortifications={'10,10':{source:engineer.id,side:'player',percent:30,size:2,hp:350,maxHp:350}};
  u.order={kind:'guardPoint',at};u.main=false;b.automation='run';
  const next=apply(b,autoAction(b));
  expect([[11,10],[11,11],[10,10]]).toContainEqual(next.units[0]!.at);
  expect(distance(next.units[0]!.at,at)).toBeLessThanOrEqual(guardPointRadius);
});
