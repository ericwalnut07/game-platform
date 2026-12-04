import { decode, encode } from '../../src/games/monster-wars/save';
import { expect, it } from 'vitest';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { applyElectronicStop, clearIssuedSupport, createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { enemyAction } from '../../src/games/monster-wars/battle';
import { directCampaign, rosterEntryReady, sortieError } from '../../src/games/monster-wars/campaign';
import { threeDifficulties } from '../../src/games/monster-wars/three-difficulty';

it('connects the four enemies and opens the affected chapter-three sorties',()=>{
  for(const model of ['R05','R07','K30','K31'])
    expect(rosterEntryReady({model,weapons:[],equipment:[]}),model).toBe(true);
  for(const id of ['M18','M19','M21','M22','M23'])for(const d of threeDifficulties){
    const campaign=directCampaign(id,d);
    expect(sortieError(campaign,id,d,true),id+':'+d).toBe('');
    expect(createBattle(campaign,id,d,true).units.length).toBeGreaterThan(1);
  }
});

it('lets Repaired pursue and repair other ground robots while rejecting creatures and itself',()=>{
  const b=createBattle(directCampaign('M19','normal'),'M19','normal',true);
  b.terrain.fill('plain');
  b.side='enemy';
  const medic=unit({id:'a',model:'R07',at:[6,6],facing:0},'enemy',1,100);
  const robot=unit({id:'b',model:'R05',at:[6,3],facing:0},'enemy',1,100);
  const animal=unit({id:'c',model:'K27',at:[7,5],facing:0},'enemy',1,100);
  const foe=unit({id:'d',model:'tank',at:[11,11],facing:0},'player',1,100);
  b.units=[medic,robot,animal,foe];
  medic.main=true;
  robot.hp=100;
  animal.hp=50;
  expect(planAttack(b,medic,'repairedRepair',{at:animal.at,layer:'ground'})).toBeNull();
  expect(planAttack(b,medic,'repairedRepair',{at:medic.at,layer:'ground'})).toBeNull();
  expect(enemyAction(b)).toMatchObject({type:'attack',weapon:'repairedRepair'});
  robot.at=[6,1];
  medic.move=true;
  expect(enemyAction(b)).toMatchObject({type:'move',id:medic.id});
});

it('spreads mucus from the occupied area to opposing ground targets only',()=>{
  const b=createBattle(directCampaign('M19','normal'),'M19','normal',true);
  b.terrain.fill('plain');
  b.side='enemy';
  const mucus=unit({id:'m',model:'K30',at:[6,6],facing:0},'enemy',1,100);
  const ally=unit({id:'ally',model:'R07',at:[6,4],facing:0},'enemy',1,100);
  const a=unit({id:'a',model:'tank',at:[8,7],facing:0},'player',1,100);
  const z=unit({id:'z',model:'infantry',at:[5,5],facing:0},'player',1,100);
  const air=unit({id:'air',model:'helicopter',at:[8,7],facing:0},'player',1,100);
  b.units=[mucus,ally,a,z,air];
  const plan=planAttack(b,mucus,'mucusSpread',{at:a.at,layer:'ground'})!;
  expect(plan.hits.map(hit=>hit.id)).toEqual(['a','z']);
  resolveAttack(b,mucus,'mucusSpread',plan);
  expect(a.bound?.through).toBe(2);
  expect(z.bound?.source).toBe(mucus.id);
  expect(mucus.cooldown.mucusSpread).toBe(4);
  expect(air.bound??ally.bound).toBeUndefined();
});

it('commands up to three eligible robots and drops the non-stacking bonus on support loss',()=>{
  const selection={mission:'M22',difficulty:'inferno'} as const;
  const campaign=directCampaign(selection.mission,selection.difficulty);
  const b=createBattle(campaign,selection.mission,selection.difficulty,true);
  b.terrain.fill('plain');
  b.side='enemy';
  const source=unit({id:'a',model:'R15',at:[6,6],facing:0},'enemy',1,100);
  const allies=[5,6,7,8].map((x,i)=>unit({id:'r'+i,model:'R01',at:[x,5],facing:0},'enemy',1,100));
  const animal=unit({id:'beast',model:'K27',at:[5,6],facing:0},'enemy',1,100);
  const target=unit({id:'p',model:'infantry',at:[6,3],facing:0},'player',1,100);
  const second=unit({id:'command2',model:'R15',at:[8,7],facing:0},'enemy',1,100);
  b.units=[source,...allies,animal,target,second];
  source.main=true;
  for(const ally of allies)ally.main=true;
  const action=enemyAction(b);
  expect(action).toMatchObject({type:'attack',weapon:'commanderSupport'});
  const ally=allies[1]!;
  const aim={at:target.at,layer:'ground'} as const;
  const shot=()=>planAttack(b,ally,'soldoGun',aim)!.hits[0]!.damage;
  const base=shot();
  const plan=planAttack(b,source,'commanderSupport',{at:ally.at,layer:'ground'})!;
  expect(plan.command?.ids).toHaveLength(3);
  expect(plan.command?.ids).not.toContain(animal.id);
  resolveAttack(b,source,'commanderSupport',plan);
  expect(shot()).toBeGreaterThan(base);
  const saved=decode(encode({campaign:{...campaign,nextBattle:2},battle:b},'commander',undefined,selection),'official',selection);
  expect(saved.payload.battle?.units.find(unit=>unit.id===ally.id)?.commands).toEqual({a:15});
  const boosted=shot();
  ally.commands![second.id]=15;
  expect(shot()).toBe(boosted);
  clearIssuedSupport(b,second);
  applyElectronicStop(b,source);
  expect(shot()).toBe(base);
});
