import {expect,it} from 'vitest';
import {act,command,type Action} from '../../src/games/monster-wars/battle';
import {createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {freshCampaign} from '../../src/games/monster-wars/campaign';

function fixture(){
  const b=createBattle(freshCampaign('official'),'M01','normal');
  const automatic={...unit({id:'P1',model:'infantry',at:[4,4],facing:0},'player',1,100),automatic:true};
  const other={...unit({id:'P2',model:'tank',at:[5,4],facing:0},'player',1,100),automatic:true};
  const enemy=unit({id:'E1',model:'K01',at:[3,2],facing:2},'enemy',1,100);
  const manual={...unit({id:'P3',model:'apc',at:[4,6],facing:0},'player',1,100),automatic:false,order:{kind:'focus',target:enemy.id} as const};
  b.units=[automatic,other,manual,enemy];
  return {b,automatic,other,manual,enemy};
}

it('applies one whole-force order atomically only to living automatic player units',()=>{
  const {b,other,manual}=fixture();
  other.main=false;other.move=false;
  b.units.push({...other,id:'fallen',hp:0});
  const before=structuredClone(b);
  const action:Action={type:'orderAuto',order:{kind:'guardPoint',at:[7,7]}};
  const next=act(b,command(b,action))!;
  expect(b).toEqual(before);
  expect(next.revision).toBe(b.revision+1);
  expect(next.units.map(u=>u.order)).toEqual([action.order,action.order,manual.order,undefined,undefined]);
  expect(next.units[1]).toMatchObject({move:false,main:false,automatic:true});
  expect(next.units[2]).toEqual(manual);
});

it('holds an automated guardee in place while the others escort it, without changing manual orders',()=>{
  const {b,automatic,manual}=fixture();
  const order={kind:'guard',target:automatic.id} as const;
  const next=act(b,command(b,{type:'orderAuto',order}))!;
  expect(next.units.map(u=>u.order)).toEqual([{kind:'guardPoint',at:automatic.at},order,manual.order,undefined]);
  expect(act(b,command(b,{type:'configure',ids:[automatic.id],order}))).toBeNull();
});

it('does not issue a whole-force order during automation, with no recipients, or to an occupied point',()=>{
  const {b,automatic,other}=fixture();
  const free={type:'orderAuto',order:{kind:'free'}} as const;
  expect(act(b,command(b,{type:'orderAuto',order:{kind:'guardPoint',at:other.at}}))).toBeNull();
  expect(act({...b,automation:'run'},command(b,free))).toBeNull();
  automatic.automatic=false;other.automatic=false;
  expect(act(b,command(b,free))).toBeNull();
});

it.each(['facility','transport'])('accepts a living allied %s as a guard target, never as a recipient',model=>{
  const {b,automatic,other,manual}=fixture();
  const objective=unit({id:model,model,at:[7,7],facing:0},'player',1,100);
  b.units.push(objective);
  const order={kind:'guard',target:objective.id} as const;
  const individual=act(b,command(b,{type:'configure',ids:[automatic.id],order}))!;
  expect(individual.units.find(u=>u.id===automatic.id)?.order).toEqual(order);
  expect(individual.units.find(u=>u.id===other.id)?.order).toBeUndefined();
  const group=act(b,command(b,{type:'orderAuto',order}))!;
  expect(group.units.filter(u=>[automatic.id,other.id].includes(u.id)).map(u=>u.order)).toEqual([order,order]);
  expect(group.units.find(u=>u.id===manual.id)).toEqual(manual);
  expect(group.units.find(u=>u.id===objective.id)).toEqual(objective);
  expect(act(b,command(b,{type:'configure',ids:[objective.id],order:{kind:'free'}}))).toBeNull();
  expect(act(b,command(b,{type:'orderAuto',order:{kind:'focus',target:objective.id}}))).toBeNull();
  objective.hp=0;
  expect(act(b,command(b,{type:'orderAuto',order}))).toBeNull();
});
