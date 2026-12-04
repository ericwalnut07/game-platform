import { decode, encode } from '../../src/games/monster-wars/save';
import { expect, it } from 'vitest';
import { effectiveDefense, planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { applyElectronicStop, battleMission, clearIssuedSupport, createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { act, command, enemyAction, movement } from '../../src/games/monster-wars/battle';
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

it('opens M24 and applies Titan mode, range and shoulder rules',()=>{
  for(const d of threeDifficulties){
    const campaign=directCampaign('M24',d);
    expect(sortieError(campaign,'M24',d,true),d).toBe('');
    expect(createBattle(campaign,'M24',d,true).units.some(unit=>unit.model==='R18')).toBe(true);
  }
  const b=createBattle(directCampaign('M24','normal'),'M24','normal',true);
  b.terrain.fill('plain');
  const titan=unit({id:'titan',model:'R18',at:[6,6],facing:0},'enemy',1,100);
  const tank=unit({id:'tank',model:'tank',at:[7,2],facing:2},'player',1,100);
  b.units=[titan,tank];
  const aim={at:tank.at,layer:'ground'} as const;
  expect(effectiveDefense(titan)).toBe(55);
  expect(movement(titan)).toBe(2);
  const intact=planAttack(b,titan,'titanShoulder',aim)!;
  expect(intact.weapon.hits).toBe(4);
  expect(intact.weapon.range).toEqual([2,7]);
  titan.parts.shoulderL=0;
  expect(planAttack(b,titan,'titanShoulder',aim)?.weapon.hits).toBe(2);
  titan.parts.shoulderR=0;
  expect(planAttack(b,titan,'titanShoulder',aim)).toBeNull();
  b.round=3;
  tank.at=[7,5];
  const next=act(b,command(b,{type:'end'}))!;
  expect(next.units[0]?.titanMode).toEqual({melee:true,since:3});
  expect(effectiveDefense(next.units[0]!)).toBe(35);
  expect(movement(next.units[0]!)).toBe(4);
});

it('uses three Titan chest lanes with reduced outer power',()=>{
  const b=createBattle(directCampaign('M24','normal'),'M24','normal',true);
  b.round=3;
  b.side='enemy';
  b.terrain.fill('plain');
  const titan=unit({id:'titan',model:'R18',at:[6,6],facing:0},'enemy',1,100);
  const center=unit({id:'center',model:'tank',at:[7,2],facing:2},'player',1,100);
  const outer=unit({id:'outer',model:'tank',at:[6,2],facing:2},'player',1,100);
  const air=unit({id:'air',model:'helicopter',at:[8,2],facing:2},'player',1,100);
  b.units=[titan,center,outer,air];
  const aim={at:outer.at,layer:'ground'} as const;
  const plan=planAttack(b,titan,'titanChest',aim,{prepare:true})!;
  expect(plan.hits.map(hit=>hit.id)).toEqual(['center','outer','air']);
  expect(plan.hits[0]!.damage).toBeGreaterThan(plan.hits[1]!.damage);
  titan.main=true;
  const warning=act(b,command(b,{type:'attack',id:titan.id,weapon:'titanChest',target:aim}))!;
  expect(warning.warning?.due).toBe(4);
  expect(warning.warning?.cells).toEqual(plan.area);
});

it('moves the M20 transport automatically, preserves a saved position, and wins with both cells in the exit',()=>{
  for(const difficulty of threeDifficulties){
    const selection={mission:'M20',difficulty} as const;
    const campaign=directCampaign(selection.mission,difficulty);
    expect(sortieError(campaign,selection.mission,difficulty,true)).toBe('');
    let b=createBattle(campaign,selection.mission,difficulty,true);
    const start=b.units.find(unit=>unit.model==='transport')!;
    expect(start.move||start.main).toBe(false);
    expect(start.maxHp).toBe({normal:600,hard:720,inferno:840}[difficulty]);
    expect(act(b,command(b,{type:'wait',id:start.id}))).toBeNull();
    b=act(b,command(b,{type:'end'}))!;
    const after=b.units.find(unit=>unit.id===start.id)!;
    expect(after.escortIndex).toBeGreaterThan(0);
    const saved=decode(encode({campaign:{...campaign,nextBattle:2},battle:b},'escort',undefined,selection),'official',selection);
    expect(saved.payload.battle?.units.find(unit=>unit.id===start.id)?.escortIndex).toBe(after.escortIndex);
    const escort=battleMission(b).escort!;
    const index=escort.route.length-2;
    b.side='player';
    Object.assign(after,escort.route[index],{escortIndex:index});
    const finish=act(b,command(b,{type:'end'}));
    expect(finish?.result).toBe('win');
    expect(finish?.reason).toContain('脱出');
  }
});
