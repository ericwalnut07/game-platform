import {expect,it} from 'vitest';
import {planAttack,resupplyAmount} from '../../src/games/monster-wars/attack';
import {act,autoAction,command} from '../../src/games/monster-wars/battle';
import {createBattle,unit,type Unit} from '../../src/games/monster-wars/battle-state';
import {freshCampaign,rosterCost} from '../../src/games/monster-wars/campaign';
import {loadoutItemCost,weaponFor} from '../../src/games/monster-wars/catalog';
import type {Cell} from '../../src/games/monster-wars/types';

const make=(id:string,model:string,at:Cell,side:'player'|'enemy'='player')=>unit({id,model,at,facing:0},side,30,100);
function board(...units:Unit[]){
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');b.units=units;b.automation='end';
  return b;
}
it('uses the new official weapon prices in the overall formation without charging for gear',()=>{
  expect(['W20','W15','W24','W47','W50','W48','W49','P23','P25','P36','P38']
    .map(id=>loadoutItemCost(id,'official'))).toEqual([2,3,4,1,2,3,3,0,0,0,0]);
  const base={model:'heavyArt',weapons:[],equipment:[]};
  expect(rosterCost([{...base,weapons:['W20'],equipment:['P23']}],'official')-rosterCost([base],'official')).toBe(2);
});
it('grants two extra rounds per limited selected weapon while leaving the fixed and support pools alone',()=>{
  const c=freshCampaign('official');
  c.roster=[{model:'tank',weapons:['W09','W11'],equipment:['P23']}];
  const tank=unit({id:'tank',model:'tank',at:[5,5],facing:0},'player',30,100,c,0);
  for(const id of ['W09','W11'])expect(tank.capacity[id]).toBe(weaponFor('tank',id).uses!+2);
  for(const id of tank.weapons.filter(id=>!['W09','W11'].includes(id)))expect(tank.capacity[id]).toBe(weaponFor('tank',id).uses);
});
it('keeps the portable supplier distinct while giving P36 an effect on two- and three-point ammo',()=>{
  const supplier=make('supply','supply',[5,5]),target=make('target','superMissileCar',[5,4]);
  target.weapons.push('W15');target.capacity.W15=3;target.ammo.W15=0;target.ammo.superMissile=0;
  const restore=(id:string)=>['W15','superMissile'].map(ammo=>resupplyAmount(supplier,weaponFor('supply',id),target,ammo));
  expect(restore('supply')).toEqual([1,0]);
  expect(restore('W47')).toEqual([0,0]);
  supplier.equipment=['P36'];
  expect(restore('supply')).toEqual([2,1]);
  expect(restore('W47')).toEqual([1,1]);
});
it('extends tactical communication to range three across layers but not range four or the emitter itself',()=>{
  const attacker=make('P01','infantry',[5,6]),foe=make('E01','K01',[5,4],'enemy'),radio=make('P02','helicopter',[5,9]);
  radio.equipment=['P38'];attacker.equipment=['P38'];
  const b=board(attacker,foe,radio),damage=()=>planAttack(b,attacker,'rifle',{at:foe.at,layer:'ground'})!.hits[0]!.damage;
  const buffed=damage();
  radio.at=[5,10];
  expect(buffed).toBeGreaterThan(damage());
  radio.at=[5,9];radio.hp=0;
  expect(damage()).toBeLessThan(buffed);
});
it('only improves post-move power for the fixed multi-rocket weapon',()=>{
  const rocket=make('P01','rocketArt',[5,6]),foe=make('E01','K01',[5,2],'enemy');
  const b=board(rocket,foe);
  const aim={at:foe.at,layer:'ground'} as const;
  const still=planAttack(b,rocket,'multiRocket',aim)!.hits[0]!.damage;
  rocket.usedMovement=true;rocket.moved=1;
  expect(weaponFor('rocketArt','multiRocket')).toMatchObject({power:40,hits:4,afterMove:70});
  expect(planAttack(b,rocket,'multiRocket',aim)!.hits[0]!.damage).toBeLessThan(still);
});
it.each([['barrierCar','barrierField'],['commandCar','W49']])('auto %s uses %s against a direct threat only', (model,id)=>{
  const support=make('P01',model,[5,6]),ally=make('P02','tank',[5,4]),enemy=make('E01','K27',[5,2],'enemy');
  support.weapons=[id];support.ammo[id]=4;support.capacity[id]=4;support.automatic=true;support.move=false;
  ally.move=ally.main=false;
  enemy.weapons=['ray'];
  const b=board(support,ally,enemy);
  const action=autoAction(b);
  expect(action).toMatchObject({type:'attack',id:'P01',weapon:id});
  const after=act(b,command(b,action))!;
  expect(after.units[1]!.barriers?.P01).toBeGreaterThan(0);
  enemy.weapons=['lightArt'];
  expect(autoAction(b)).not.toMatchObject({type:'attack',weapon:id});
});
it.each([['reconDrone','reconAnalysis'],['commandCar','W48']])('auto %s uses %s before an attack that meaningfully damages a part', (model,id)=>{
  const support=make('P01',model,[6,7]),shooter=make('P02','heavyArt',[5,8]),enemy=make('E01','K21',[5,4],'enemy');
  support.weapons=[id];support.ammo[id]=4;support.capacity[id]=4;support.automatic=true;support.move=false;
  shooter.weapons=['heavyArt'];shooter.automatic=true;shooter.move=false;enemy.weapons=[];
  const b=board(support,shooter,enemy);
  const action=autoAction(b);
  expect(action).toMatchObject({type:'attack',id:'P01',weapon:id});
  const after=act(b,command(b,action))!;
  expect(after.units[2]!.analysis?.P01?.bonus).toBeGreaterThan(0);
  expect(autoAction(after)).toMatchObject({type:'attack',id:'P02'});
});
