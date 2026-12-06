import {expect,it} from 'vitest';
import {planAttack} from '../../src/games/monster-wars/attack';
import {act,autoAction,command,legalTargets,type Action} from '../../src/games/monster-wars/battle';
import {createBattle,unit,type Battle} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {cellsOf} from '../../src/games/monster-wars/grid';
import type {Cell} from '../../src/games/monster-wars/types';

const id='M24-I-E01';
function fixture(){
  const b=createBattle(directCampaign('M24','inferno'),'M24','inferno',true);
  b.round=4;b.automation='end';b.terrain=b.terrain.map(()=> 'plain');
  const boss=unit({id,model:'R18',at:[10,10],facing:2},'enemy',53,110);
  b.units=[boss];
  return {b,boss};
}
function player(model:string,id:string,at:Cell){
  return {...unit({id,model,at,facing:0},'player',52,100),automatic:true};
}
function step(b:Battle,a:Action){
  const out=act(b,command(b,a));expect(out).not.toBeNull();return out!;
}
function finishAuto(b:Battle){
  for(let i=0;i<20&&b.automation;i++)b=step(b,autoAction(b));
  expect(b.automation).toBeUndefined();
  return b;
}

it('does not leave a vulnerable automatic unit inside a due boss forecast, or mutate live state while choosing',()=>{
  const {b,boss}=fixture();
  const u=player('kaijuTank','P01',[10,16]);u.hp=50;
  b.units.push(u);
  const target=cellsOf(u)[0]!;
  const plan=planAttack(b,boss,'titanChest',target,{prepare:true})!;
  expect(plan.hits.find(hit=>hit.id===u.id)!.damage).toBeGreaterThanOrEqual(u.hp);
  b.warning={source:boss.id,weapon:'titanChest',target:{...target,origin:plan.origin},cells:plan.area,due:b.round,delays:0};
  const before=structuredClone(b);
  autoAction(b);
  expect(b).toEqual(before);
  const finished=finishAuto(b);
  const enemy=finished.units.find(v=>v.id===id)!;
  const shot=planAttack(finished,enemy,'titanChest',finished.warning!.target,{fixed:finished.warning!.cells});
  expect(shot).not.toBeNull();
  expect(shot!.hits.find(hit=>hit.id===u.id)).toBeUndefined();
  const manual=structuredClone(b);manual.units[1]!.automatic=false;
  expect(autoAction(manual)).toEqual({type:'end'});
});

it('prepares a safe firing position for a stationary gun without firing an illegal move-and-fire shot',()=>{
  const {b,boss}=fixture();boss.weapons=[];
  const a=player('superHeavyArt','P01',[13,21]);
  b.units.push(a);
  expect(a.weapons.some(w=>legalTargets(b,a,w).some(x=>x.plan.hits.length))).toBe(false);
  const move=autoAction(b);expect(move.type).toBe('move');
  const moved=step(b,move);
  const actor=moved.units.find(v=>v.id===a.id)!;
  expect(actor.usedMovement).toBe(true);
  expect(actor.weapons.some(w=>legalTargets(moved,actor,w).some(x=>x.plan.hits.length))).toBe(false);
  expect(actor.weapons.some(w=>legalTargets(moved,{...actor,usedMovement:false,moved:0},w).some(x=>x.plan.hits.length))).toBe(true);
});

it('issues an effective command before the planned shot, but skips command that cannot improve it',()=>{
  const {b,boss}=fixture();boss.weapons=[];
  const a=player('kaijuTank','P01',[10,14]);
  const car=player('commandCar','P02',[9,15]);
  a.move=false;car.move=false;
  b.units.push(a,car);
  const legal=a.weapons.flatMap(w=>legalTargets(b,a,w));
  expect(legal.some(p=>p.plan.hits.length)).toBe(true);
  const first=autoAction(b);
  expect(first).toMatchObject({type:'attack',id:car.id,weapon:'commandSupport'});
  const issued=step(b,first);
  expect(issued.units.find(v=>v.id===a.id)?.commands?.[car.id]).toBeGreaterThan(0);
  expect(autoAction(issued)).toMatchObject({type:'attack',id:a.id});
  a.commands={[car.id]:30};
  expect(autoAction(b)).toMatchObject({type:'attack',id:a.id});
  a.main=false;
  expect(autoAction(b)).toEqual({type:'guard',id:car.id});
});
