import {expect,it} from 'vitest';
import {planAttack,resolveAttack} from '../../src/games/monster-wars/attack';
import {paths} from '../../src/games/monster-wars/battle';
import {createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {directCampaign,sortieError} from '../../src/games/monster-wars/campaign';

function fixture(){
  const c=directCampaign('M38','hard');
  const b=createBattle(c,'M38','hard',true);
  b.terrain.fill('plain');
  const car=unit({id:'cold',model:'coolingCar',at:[6,8],facing:0},'player',1,100);
  const victim=unit({id:'robot',model:'R01',at:[6,5],facing:2},'enemy',1,100);
  victim.hp=victim.maxHp=9999; victim.move=true;
  b.units=[car,victim]; return {b,car,victim};
}
it('deploys the cooling vehicle and credits only effective status additions',()=>{
  const c=directCampaign('M38','hard');
  c.roster=[{model:'coolingCar',weapons:[],equipment:[]}];
  expect(sortieError(c,'M38','hard',true)).toBe('');
  const {b,car,victim}=fixture();
  const fire=()=>resolveAttack(b,car,'coolingCross',planAttack(b,car,'coolingCross',{at:victim.at,layer:'ground'})!);
  fire();fire();
  expect(b.stats.coolingCar).toMatchObject({effectiveChill:1,effectiveChillFreeze:1});
  b.round++; fire();
  expect(b.stats.coolingCar).toMatchObject({effectiveChill:2,effectiveChillFreeze:2});
});
it('freeze replaces chill and shares the existing movement-immunity window',()=>{
  const {b,car,victim}=fixture();
  const aim={at:victim.at,layer:'ground'} as const;
  resolveAttack(b,car,'coolingCross',planAttack(b,car,'coolingCross',aim)!);
  car.weapons.push('W32'); car.ammo.W32=3;
  const freeze=()=>resolveAttack(b,car,'W32',planAttack(b,car,'W32',aim)!);
  freeze(); expect(victim.chill).toBeUndefined();
  expect(victim.bound).toMatchObject({frozen:true,through:1,immuneThrough:2});
  expect(paths(b,victim).size).toBe(0);
  b.round=2;freeze();expect(victim.bound.through).toBe(1);
  expect(b.stats.coolingCar).toMatchObject({effectiveChill:1,effectiveChillFreeze:2});
});
