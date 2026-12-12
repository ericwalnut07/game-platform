import { expect, it } from 'vitest';
import { planAttack } from '../../src/games/monster-wars/attack';
import { act, command, enemyAction } from '../../src/games/monster-wars/battle';
import { createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { freshCampaign } from '../../src/games/monster-wars/campaign';

it.each([['R03','rapidoBlade',93,112],['K27','velzaStrike',69,83]] as const)(
  'applies %s acceleration only after four cells of voluntary movement',(model,weapon,base,accelerated)=>{
    const b=createBattle(freshCampaign(),'MVP01','normal');
    b.side='enemy';
    b.terrain.fill('plain');
    const attacker=unit({id:'source',model,at:[3,6],facing:0},'enemy',1,100);
    Object.assign(attacker,{atk:100,move:true,main:true});
    const target=unit({id:'target',model:'infantry',at:[8,6],facing:0},'player',1,100);
    Object.assign(target,{hp:500});
    b.units=[attacker,target];
    const aim={at:target.at,layer:'ground'} as const;
    const adjacent={...attacker,at:[7,6] as [number,number]};
    expect(planAttack(b,{...adjacent,usedMovement:true,moved:3},weapon,aim)?.hits[0]?.damage).toBe(base);
    expect(planAttack(b,{...adjacent,moved:4},weapon,aim)?.hits[0]?.damage).toBe(base);
    const moved=act(b,command(b,{type:'move',id:attacker.id,pose:{at:[7,6],facing:0}}))!;
    expect(moved.units[0]?.moved).toBe(4);
    expect(planAttack(moved,moved.units[0]!,weapon,aim)?.hits[0]?.damage).toBe(accelerated);
    const attacked=act(moved,command(moved,{type:'attack',id:attacker.id,weapon,target:aim}))!;
    expect(attacked.units[1]?.hp).toBe(500-accelerated);
  },
);

it('uses Soldo overwatch when no direct attack or useful move is available',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.side='enemy';
  b.terrain.fill('plain');
  const soldo=unit({id:'source',model:'R01',at:[3,3],facing:0},'enemy',1,100);
  soldo.main=true;
  const target=unit({id:'target',model:'infantry',at:[3,7],facing:0},'player',1,100);
  b.units=[soldo,target];
  const action=enemyAction(b);
  expect(action).toEqual({type:'watch',id:soldo.id,weapon:'soldoGun'});
  const watching=act(b,command(b,action))!;
  watching.side='player';
  const result=act(watching,command(watching,{type:'move',id:target.id,pose:{at:[3,6],facing:0}}))!;
  expect(result.events).toContainEqual(expect.objectContaining({kind:'attack',weapon:'soldoGun',reaction:true}));
  expect(result.units[0]?.overwatch).toBeUndefined();
});
