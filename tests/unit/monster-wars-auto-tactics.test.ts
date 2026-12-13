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

function fortFixture(){
  const {b}=fixture();
  const enemy=unit({id:'E01',model:'R02',at:[10,7],facing:2},'enemy',52,100);
  enemy.weapons=['armSoldoGun'];enemy.atk=95;
  const engineer=player('fortEngineer','P01',[10,10]);
  const tank=player('tank','P02',[11,10]);
  engineer.weapons=['fortify'];engineer.move=false;tank.automatic=false;
  b.units=[enemy,engineer,tank];
  return {b,enemy,engineer,tank};
}

it('automatically constructs where allies benefit, including a protected cell other than the anchor',()=>{
  const {b,engineer,tank}=fortFixture();
  const before=structuredClone(b);
  const a=autoAction(b);
  expect(a).toMatchObject({type:'attack',id:engineer.id,weapon:'fortify',target:{at:[10,9]}});
  expect(b).toEqual(before);
  const after=step(b,a);
  expect(after.fortifications?.['10,9']).toMatchObject({size:2,maxHp:engineer.atk*7});
  expect(after.units.find(v=>v.id===engineer.id)?.ammo.fortify).toBe(2);
  const aim=cellsOf(tank)[0]!;
  const damage=(board:Battle)=>planAttack(board,board.units[0]!,'armSoldoGun',aim)?.hits.find(h=>h.id===tank.id)?.damage??0;
  expect(damage(after)).toBeLessThan(damage(b));
});

it('preserves construction charges when the only enemy cannot threaten the ground',()=>{
  const {b,enemy}=fortFixture();
  enemy.weapons=[];
  expect(autoAction(b)).toEqual({type:'guard',id:'P01'});
});

it('moves nearby automatic ground units into non-anchor cover even after attacking, but not manual or air units',()=>{
  const {b,engineer,tank}=fortFixture();
  b.fortifications={'10,10':{source:engineer.id,side:'player',percent:30,size:2,hp:400,maxHp:400}};
  engineer.main=false;tank.at=[12,10];tank.automatic=true;tank.main=false;
  const move=autoAction(b);
  expect(move).toMatchObject({type:'move',id:tank.id});
  const after=step(b,move);
  expect([[11,10],[11,11],[10,11]]).toContainEqual(after.units.find(v=>v.id===tank.id)?.at);
  tank.automatic=false;
  expect(autoAction(b)).toEqual({type:'end'});
  b.units.push({...player('lightHeli','P03',[12,10]),main:false});
  expect(autoAction(b)).toEqual({type:'wait',id:'P03'});
});

it('does not move into a near-broken or hostile fort solely for its cover',()=>{
  const {b,engineer,tank}=fortFixture();
  engineer.main=false;tank.at=[12,10];tank.automatic=true;tank.main=false;
  for(const [side,hp] of [['player',1],['enemy',400]] as const){
    b.fortifications={'10,10':{source:engineer.id,side,percent:30,size:2,hp,maxHp:400}};
    expect(autoAction(b)).toEqual({type:'wait',id:tank.id});
  }
});
