import {expect,it} from 'vitest';
import {act,autoAction,command,legalTargets} from '../../src/games/monster-wars/battle';
import {createBattle,unit,type Battle,type Unit} from '../../src/games/monster-wars/battle-state';
import {freshCampaign} from '../../src/games/monster-wars/campaign';
import {distance} from '../../src/games/monster-wars/grid';
import type {Cell} from '../../src/games/monster-wars/types';

const ally=(model:string,id:string,at:Cell,automatic=true)=>({...unit({id,model,at,facing:0},'player',30,100),automatic});
const foe=(model:string,id:string,at:Cell)=>unit({id,model,at,facing:2},'enemy',30,100);
function board(...units:Unit[]){
  const b=createBattle(freshCampaign('official'),'M01','normal');
  b.units=units;b.terrain.fill('plain');b.automation='run';return b;
}
function apply(b:Battle){
  const before=structuredClone(b),action=autoAction(b);
  expect(b).toEqual(before);
  const next=act(b,command(b,action));
  expect(next).not.toBeNull();
  return {action,next:next!};
}
function find(b:Battle,id:string){return b.units.find(u=>u.id===id)!;}

it('uses a low-damage EMP to prevent a robot turn, but does not prefer it against immunity',()=>{
  const actor=ally('jamDrone','P01',[6,8]);actor.move=false;
  actor.weapons.push('W33');actor.ammo.W33=4;actor.capacity.W33=4;
  const robot=foe('R02','E01',[6,5]);robot.atk=180;
  const front=ally('tank','P02',[5,7],false);
  const b=board(actor,front,robot);
  const damage=(id:string)=>Math.max(...legalTargets(b,actor,id).flatMap(a=>a.plan.hits.map(h=>h.damage)));
  expect(damage('droneJam')).toBeLessThan(damage('W33'));
  const use=apply(b);
  expect(use.action).toMatchObject({type:'attack',weapon:'droneJam'});
  expect(find(use.next,robot.id).electronicStop?.through).toBe(b.round);
  expect(find(use.next,front.id).automatic).toBe(false);
  robot.electronicStop={through:0,immuneThrough:b.round};
  expect(apply(b).action).toMatchObject({type:'attack',weapon:'W33'});
});

it('uses finite regeneration suppression where it actually prevents large healing',()=>{
  const actor=ally('specialEngineer','P01',[5,8]);actor.move=false;actor.weapons.push('W42');
  actor.capacity.W42=4;actor.ammo.W42=4;
  const enemy=foe('B04','E01',[5,5]);enemy.hp=Math.min(1000,enemy.hp-500);enemy.weapons=[];
  const b=board(actor,enemy);
  expect(legalTargets(b,actor,'suppressionRound').length).toBeGreaterThan(0);
  const use=apply(b);
  expect(use.action).toMatchObject({type:'attack',weapon:'suppressionRound'});
  expect(find(use.next,enemy.id).regenerationSuppressed).toBeGreaterThan(0);
  enemy.regenerationSuppressed=3;
  expect(apply(b).action).toMatchObject({type:'attack',weapon:'W42'});
});

it('moves an air support drone to a hurt friendly aircraft and repairs it without changing manual control',()=>{
  const drone=ally('supportDrone','P01',[5,9]);
  const patient=ally('multirole','P02',[5,3],false);patient.hp=35;
  const ground=ally('tank','P03',[5,8],false);ground.hp=5;
  const b=board(drone,patient,ground,foe('K01','E01',[12,12]));
  const first=apply(b);
  expect(first.action).toMatchObject({type:'move',id:drone.id});
  const closed=distance(find(first.next,drone.id).at,patient.at);
  expect(closed).toBeLessThan(distance(drone.at,patient.at));
  const second=apply(first.next);
  expect(second.action).toMatchObject({type:'attack',id:drone.id,weapon:'droneRepair'});
  expect(find(second.next,patient.id).hp).toBeGreaterThan(patient.hp);
  expect(find(second.next,ground.id).hp).toBe(ground.hp);
  expect(find(second.next,patient.id).automatic).toBe(false);
});

it('gives a command vehicle a position near its frontline when its short gun and support have no current targets',()=>{
  const leader=ally('commandCar','P01',[5,11]);
  const frontline=ally('heavyArt','P02',[5,5],false);
  const enemy=foe('R04','E01',[5,1]);enemy.weapons=[];
  const b=board(leader,frontline,enemy);
  const chosen=apply(b);
  expect(chosen.action).toMatchObject({type:'move',id:leader.id});
  expect(distance(find(chosen.next,leader.id).at,frontline.at)).toBeLessThan(distance(leader.at,frontline.at));
});

it('sets a legal overwatch for an approaching enemy when there is no present shot',()=>{
  const sentry=ally('machineGun','P01',[5,10]);sentry.move=false;sentry.equipment=['P29'];
  const enemy=foe('K01','E01',[5,4]);
  const b=board(sentry,enemy);
  expect(legalTargets(b,sentry,'machineGun')).toHaveLength(0);
  const chosen=apply(b);
  expect(chosen.action).toMatchObject({type:'watch',id:sentry.id,weapon:'machineGun'});
  const armed=find(chosen.next,sentry.id);
  expect(armed.overwatch).toBe('machineGun');
  expect(armed.main).toBe(false);
  enemy.bound={source:sentry.id,through:b.round,immuneThrough:b.round+1};
  expect(apply(b).action).toMatchObject({type:'guard',id:sentry.id});
});

it('does not waste an optional flight block while the target is already airborne',()=>{
  const actor=ally('commandCar','P01',[5,8]);actor.move=false;actor.weapons=['W50'];actor.ammo.W50=3;actor.capacity.W50=3;
  const ground=ally('infantry','P02',[4,7],false);
  const enemy=foe('K15','E01',[5,5]);
  const b=board(actor,ground,enemy);
  expect(apply(b).action).toMatchObject({type:'attack',weapon:'W50'});
  enemy.flightLayer='air';
  expect(legalTargets(b,actor,'W50').length).toBeGreaterThan(0);
  expect(apply(b).action).toMatchObject({type:'guard',id:actor.id});
});

it('repositions a command vehicle before a profitable shot and then uses its support before firing',()=>{
  const leader=ally('commandCar','P01',[5,12]);leader.weapons=['commandSupport'];
  const shooter=ally('heavyArt','P02',[5,6]);shooter.move=false;
  const target=foe('K21','E01',[5,2]);target.weapons=[];
  const b=board(leader,shooter,target);
  expect(legalTargets(b,leader,'commandSupport')).toHaveLength(0);
  expect(legalTargets(b,shooter,'heavyArt').length).toBeGreaterThan(0);
  const first=apply(b);
  expect(first.action).toMatchObject({type:'move',id:leader.id});
  const second=apply(first.next);
  expect(second.action).toMatchObject({type:'attack',id:leader.id,weapon:'commandSupport'});
  expect(find(second.next,shooter.id).commands?.P01).toBeGreaterThan(0);
  expect(apply(second.next).action).toMatchObject({type:'attack',id:shooter.id});
});

it('uses analysis to set up a manually controlled ally without taking that ally’s action',()=>{
  const scout=ally('reconDrone','P01',[6,7]);scout.move=false;
  const shooter=ally('heavyArt','P02',[5,8],false);shooter.move=false;
  const target=foe('K21','E01',[5,4]);target.weapons=[];
  const first=apply(board(scout,shooter,target));
  expect(first.action).toMatchObject({type:'attack',id:scout.id,weapon:'reconAnalysis'});
  expect(find(first.next,shooter.id)).toMatchObject({automatic:false,main:true});
});

it('backs a long-range artillery model out of its minimum range instead of defending in place',()=>{
  const gun=ally('longRangeArt','P01',[5,7]);
  const target=foe('K01','E01',[5,5]);target.weapons=[];
  const b=board(gun,target);
  expect(legalTargets(b,gun,'longRangeHowitzer')).toHaveLength(0);
  const first=apply(b);
  expect(first.action).toMatchObject({type:'move',id:gun.id});
  expect(distance(find(first.next,gun.id).at,target.at)).toBeGreaterThan(distance(gun.at,target.at));
});
