import {expect,it} from 'vitest';
import {act,autoAction,command,legalTargets} from '../../src/games/monster-wars/battle';
import {battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {directCampaign,freshCampaign} from '../../src/games/monster-wars/campaign';
import {cellsOf,distance} from '../../src/games/monster-wars/grid';

function fixture(){
  const b=createBattle(freshCampaign('official'),'M01','normal');
  b.terrain.fill('plain');
  const tank={...unit({id:'P1',model:'tank',at:[7,8],facing:0},'player',30,100),automatic:true,move:false};
  const weak=unit({id:'E1',model:'K01',at:[6,5],facing:2},'enemy',30,100);
  const strong=unit({id:'E2',model:'K01',at:[8,5],facing:2},'enemy',30,100);
  b.units=[tank,weak,strong];b.automation='run';
  return {b,tank,weak,strong};
}

it('takes a guaranteed elimination over a higher-damage shot in free or default action',()=>{
  const {b,tank,weak,strong}=fixture();
  weak.hp=1;
  for(const explicit of [false,true]){
    if(explicit)tank.order={kind:'free'};
    const before=structuredClone(b);
    const shot=autoAction(b);
    expect(shot).toMatchObject({type:'attack',target:{at:weak.at}});
    expect(b).toEqual(before);
    const after=act(b,command(b,shot))!;
    expect(after.units.find(v=>v.id===weak.id)?.hp).toBe(0);
    expect(after.units.find(v=>v.id===strong.id)?.hp).toBe(strong.hp);
  }
});

it('honors a legal focus shot instead of finishing a different enemy or moving for a better shot',()=>{
  const {b,tank,weak,strong}=fixture();
  strong.hp=1;
  tank.move=true;
  tank.order={kind:'focus',target:weak.id};
  const shot=autoAction(b);
  expect(shot).toMatchObject({type:'attack',target:{at:weak.at}});
  const after=act(b,command(b,shot))!;
  expect(after.units.find(v=>v.id===weak.id)!.hp).toBeLessThan(weak.hp);
  expect(after.units.find(v=>v.id===strong.id)?.hp).toBe(1);
});

it('prioritizes the focus enemy even when its low HP makes the other shot score higher',()=>{
  const {b,tank,weak,strong}=fixture();
  weak.hp=1;tank.order={kind:'focus',target:weak.id};
  expect(autoAction(b)).toMatchObject({type:'attack',target:{at:weak.at}});
  expect(strong.hp).toBeGreaterThan(80);
});

it('falls back to a legal target when the focus target is out of reach',()=>{
  const {b,tank,weak,strong}=fixture();
  weak.at=[0,0];tank.order={kind:'focus',target:weak.id};
  expect(tank.weapons.flatMap(w=>legalTargets(b,tank,w)).flatMap(a=>a.plan.hits).some(h=>h.id===weak.id)).toBe(false);
  expect(autoAction(b)).toMatchObject({type:'attack',target:{at:strong.at}});
});

it('an escort follows a moving transport after firing without stopping in the vehicle’s next route cells',()=>{
  const b=createBattle(directCampaign('M20','normal'),'M20','normal',true);
  const {route}=battleMission(b).escort!;
  const transport=b.units.find(v=>v.model==='transport')!;
  const {strong}=fixture();
  const guard={...unit({id:'P1',model:'infantry',at:[Math.max(0,transport.at[0]-5),transport.at[1]],facing:0},'player',30,100),automatic:true,main:false,
    order:{kind:'guard',target:transport.id} as const};
  const ahead=new Set(route.slice(1,5).flatMap(p=>cellsOf({...transport,...p}).map(c=>String(c.at))));
  strong.weapons=[]; b.units=[guard,transport,strong]; b.terrain.fill('plain'); b.automation='run';
  const separation=(at:typeof guard.at)=>Math.min(...cellsOf(transport).map(c=>distance(at,c.at)));
  const move=autoAction(b);
  expect(move).toMatchObject({type:'move',id:guard.id});
  if(move.type!=='move')throw new Error('Expected escort move');
  expect(separation(move.pose.at)).toBeLessThan(separation(guard.at));
  expect(ahead.has(String(move.pose.at))).toBe(false);
});
