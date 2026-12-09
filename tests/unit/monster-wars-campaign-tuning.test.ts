import { expect, it } from 'vitest';
import { act, command, enemyAction } from '../../src/games/monster-wars/battle';
import { battleEnemyGrowth, createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { campaignBossScale } from '../../src/games/monster-wars/campaign-balance';
import { directCampaign } from '../../src/games/monster-wars/campaign';
import { decode, encode } from '../../src/games/monster-wars/save';
import { threeMission } from '../../src/games/monster-wars/three-difficulty-maps';
import { missionsView } from '../../apps/monster-wars/command-view';

it.each([
  ['M10','normal','M10-N-E03',7,true,undefined],
  ['M12','normal','M12-N-E01',5,false,undefined],
  ['M20','hard','M20-H-E13',6,false,'transport'],
  ['M31','normal','M31-N-E01',5,false,undefined],
  ['M31','normal','M31-N-E11',13,false,undefined],
  ['M31','hard','M31-H-E08',6,false,undefined],
  ['M31','hard','M31-H-E15',6,false,undefined],
] as const)('moves %s %s %s to a dedicated fixed wave',(id,difficulty,slot,round,required,priority)=>{
  // The two original M31 Hard waves are a saved-layout compatibility check.
  const oldHard=id==='M31'&&difficulty==='hard';
  const mission=threeMission(id,difficulty,oldHard?20:true);
  expect(mission.enemies.some(u=>u.id===slot)).toBe(false);
  const wave=mission.waves.find(w=>w.id===slot)!;
  expect(wave).toMatchObject({round,required,trigger:{type:'fixed',earliest:round,latest:round}});
  expect(wave.priorityFacility).toBe(priority);
  if(id==='M12')expect(wave.priority).toBe(true);
  if(id==='M12'||id==='M31')expect(wave.requiredForEarlyWin).toBe(true);
  if(id==='M20')expect([...mission.enemies,...mission.waves].filter(u=>u.priorityFacility==='transport')).toHaveLength(6);
  if(id==='M31')expect([...mission.enemies,...mission.waves].filter(u=>u.priorityFacility)).toHaveLength(difficulty==='normal'?7:8);
  const current=createBattle(directCampaign(id,difficulty),id,difficulty,true);
  if(oldHard){
    current.campaignBalance=20;
    const [lv,scale]=battleEnemyGrowth(mission,difficulty);
    current.units=[...current.units.filter(u=>u.side==='player'),...mission.enemies.map(p=>
      unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true)))];
  }
  current.round=round-1;
  current.side='enemy';
  const before=act(current,command(current,{type:'end'}))!;
  expect(before.spawned).not.toContain(slot);
  before.side='enemy';
  const after=act(before,command(before,{type:'end'}))!;
  expect(after.spawned).toContain(slot);
  expect(after.units.filter(u=>u.id===slot)).toHaveLength(1);
});

it('keeps the old M31 waves for in-progress saves and applies the 21-slot defense to new sorties',()=>{
  const legacy=threeMission('M31','normal',false);
  const current=threeMission('M31','normal');
  const previous=threeMission('M31','normal',2);
  expect([...previous.enemies,...previous.waves]).toHaveLength(19);
  expect([...legacy.enemies,...legacy.waves]).toHaveLength(28);
  expect([...current.enemies,...current.waves]).toHaveLength(21);
  expect(legacy.waves.filter(w=>['M31-N-E07','M31-N-E11'].includes(w.id)).map(w=>[w.id,w.round]))
    .toEqual([['M31-N-E07',6],['M31-N-E11',6]]);
  expect([...current.enemies,...current.waves].some(u=>u.id==='M31-N-E07')).toBe(false);
  expect(current.facilities).toEqual(legacy.facilities);
  expect(current.limit).toBe(legacy.limit);
});

it('extends only Hard phase one and tests lateral deployment on Normal phase two only',()=>{
  for(const [d,limit,secondLimit] of [['normal',16,28],['hard',18,28],['inferno',18,32]] as const){
    expect(threeMission('M40-1',d).limit).toBe(limit);
    const stage=threeMission('M40-2',d);
    expect(stage.limit).toBe(secondLimit);
    expect(stage.deployment?.zones).toEqual([{area:d==='normal'?[1,25,30,31]:[2,25,29,31]}]);
    expect(stage.defeatTargets).toHaveLength(1);
  }
});

it('retains the previous Inferno escort setup after the delayed-spawn candidate regressed',()=>{
  const mission=threeMission('M20','inferno');
  expect(mission.enemies.find(e=>e.id==='M20-I-E09')).toMatchObject({priorityFacility:'transport'});
  expect(mission.waves.some(e=>e.id==='M20-I-E09')).toBe(false);
});

it.each([false,true])('does not respawn a delayed enemy in a prior save where it was already present (defeated: %s)',dead=>{
  const mission='M10',difficulty='normal',direct={mission,difficulty} as const;
  const c=directCampaign(mission,difficulty);
  const b=createBattle(c,mission,difficulty,true);
  delete b.campaignBalance;
  const w=threeMission(mission,difficulty,false).waves.find(row=>row.id==='M10-N-E03')!;
  const formerInitial=unit(w,'enemy',1,100);
  if(dead)formerInitial.hp=0;
  b.units.push(formerInitial);
  b.round=5;
  const encoded=encode({campaign:{...c,nextBattle:2},battle:b},'legacy-in-progress',undefined,direct);
  let current=decode(JSON.parse(JSON.stringify(encoded)),'official',direct).payload.battle!;
  current=act(current,command(current,{type:'end'}))!;
  for(let n=0;n<100&&current.round===5&&!current.result;n++){
    current=act(current,command(current,enemyAction(current)))!;
  }
  expect(current.round).toBe(6);
  expect(current.units.filter(u=>u.id===w.id)).toHaveLength(1);
  expect(current.spawned).not.toContain(w.id);
});

it('shows counter hints and highlights the transport route in the mission preview',()=>{
  const c=directCampaign('M20','hard');
  const view=missionsView(c,'M20','hard',true);
  expect(view).toContain('輸送車の予定経路');
  expect(view.match(/route-preview/g)?.length).toBeGreaterThan(20);
  expect(view).toContain('経路の側面から護衛');
  expect(missionsView(c,'M10','normal',true)).toContain('空中を攻撃できる武装を複数');
});

it('shows the M32 deployment hint only on Normal',()=>{
  const c=directCampaign('M32','normal');
  expect(missionsView(c,'M32','normal',true)).toContain('南西側で重火器と対空武装の射線を確保');
  expect(missionsView(c,'M32','hard',true)).not.toContain('南西側で重火器と対空武装の射線を確保');
});
