import { expect, it } from 'vitest';
import { effectiveAffinity, effectiveDefense, planAttack } from '../../src/games/monster-wars/attack';
import { act, command, movement, paths } from '../../src/games/monster-wars/battle';
import { effectiveAttack, unit, type Battle, type Target, type Unit } from '../../src/games/monster-wars/battle-state';
import { rosterEntryReady } from '../../src/games/monster-wars/campaign';
import { weaponFor } from '../../src/games/monster-wars/catalog';
import { trials, trial } from '../../apps/monster-wars/vfx/trial';

function setup(model:string,id:string,targetModel='R02',layer:Target['layer']='ground', side:Unit['side']='player', at:Target['at']=[6,5]){
  const source=unit({id:'source',model,at:[6,8],facing:0},side,1,100);
  const target=unit({id:'target',model:targetModel,at,facing:2},side==='player'?'enemy':'player',1,100);
  target.hp=target.maxHp=6000;source.main=true;
  source.weapons.push(id);
  source.ammo[id]=source.capacity[id]=weaponFor(model,id).uses!;
  const b:Battle={id:1,mission:'MVP01',difficulty:'normal',rules:3,round:3,side,size:16,terrain:Array(256).fill('plain'),
    units:[source,target],spawned:[],revision:0,log:[],stats:{}};
  const aim:Target={at:target.at,layer};
  return {source,target,b,aim};
}

function fire(s:ReturnType<typeof setup>,id:string){
  const {b,source,target,aim}=s;
  const next=act(b,command(b,{type:'attack',id:source.id,weapon:id,target:aim}))!;
  expect(next).not.toBeNull();
  expect(next.units[0]!.ammo[id]).toBe(source.ammo[id]!-1);
  return next.units.find(u=>u.id===target.id)!;
}

it.each([
  ['aa','W17'],['lightArt','W27'],['coolingCar','W28'],['heavyArt','W31'],
  ['emTank','W33'],['emTank','W34'],['rocketArt','W35'],['bindCar','W44'],
])('connects %s with %s for sortie and real Core effects', (model,id)=>{
  expect(rosterEntryReady({model:model!,weapons:[id!],equipment:[]})).toBe(true);
  const scene=trial(trials.find(t=>t.weapon===id)!);
  expect(scene.after?.events?.some(e=>e.kind==='attack'&&e.weapon===id)).toBe(true);
});

it('keeps W17 air-only and applies 3-turn armor break',()=>{
  const st=setup('aa','W17','R11','air');
  expect(planAttack(st.b,st.source,'W17',{...st.aim,layer:'ground'})).toBeNull();
  const damaged=fire(st,'W17');
  expect(damaged.armorBreak).toBe(3);
  expect(effectiveDefense(damaged)).toBe(effectiveDefense(st.target)*0.75);
  expect(effectiveAffinity(st.b,damaged,'gun')).toBe(effectiveAffinity(st.b,st.target,'gun')+25);
});

it.each(['W27','W31'] as const)('%s uses a cross and light/heavy/long artillery movement rules',id=>{
  const light=setup('lightArt',id);
  light.source.usedMovement=true;
  light.b.terrain[7*light.b.size+6]='building';
  const shot=planAttack(light.b,light.source,id,light.aim)!;
  expect(shot.area).toHaveLength(5);
  expect(shot.weapon.afterMove??100).toBe(100);
  const heavy=setup('heavyArt',id);
  const stopped=planAttack(heavy.b,heavy.source,id,heavy.aim)!.hits[0]!.damage;
  heavy.source.usedMovement=true;
  const moving=planAttack(heavy.b,heavy.source,id,heavy.aim)!;
  expect(moving.weapon.afterMove).toBe(80);
  expect(moving.hits[0]!.damage).toBeLessThan(stopped);
  const long=setup('longRangeArt',id);
  expect(planAttack(long.b,long.source,id,long.aim)).not.toBeNull();
  long.source.usedMovement=true;
  expect(planAttack(long.b,long.source,id,long.aim)).toBeNull();
  const affected=fire(light,id);
  if(id==='W27')expect(affected.burn).toEqual({source:light.source.id,remaining:3});
  else{
    expect(affected.chill?.through).toBe(light.b.round+1);
    expect(movement(affected,light.b.round)).toBe(movement(light.target,light.b.round)-2);
  }
});

it('W28 burns and suppresses distinct effects; W29 suppression reduces external repair',()=>{
  const burn=setup('coolingCar','W28','B01');
  expect(fire(burn,'W28')).toMatchObject({burn:{remaining:3},regenerationSuppressed:2});
  const st=setup('tank','W29','R02');
  const suppressed=fire(st,'W29');
  expect(suppressed.regenerationSuppressed).toBe(3);
  expect(suppressed.burn).toBeUndefined();
  const {b}=st;
  const repair=unit({id:'repair',model:'R07',at:[6,6],facing:2},'enemy',1,100);
  b.units=[repair,suppressed]; b.side='enemy';
  suppressed.hp=1;
  const out=planAttack(b,repair,repair.weapons[0]!,{at:suppressed.at,layer:'ground'});
  const availableRepair=repair.weapons.find(id=>weaponFor(repair.model,id).kind==='repair')!;
  expect(out?.support).toBeUndefined(); // its attack, not the repair, cannot target allies
  const weakened=planAttack(b,repair,availableRepair,{at:suppressed.at,layer:'ground'})!.support!.amount;
  delete suppressed.regenerationSuppressed;
  const ordinary=planAttack(b,repair,availableRepair,{at:suppressed.at,layer:'ground'})!.support!.amount;
  expect(weakened).toBe(Math.floor(ordinary/4));
});

it('distinguishes disruption from turn-stopping EMP and does not affect biological targets',()=>{
  const jam=setup('emTank','W33');
  const jammed=fire(jam,'W33');
  expect(jammed.disruptionThrough).toBe(jam.b.round+1);
  expect(jammed.electronicStop).toBeUndefined();
  expect(effectiveAttack(jam.b,jammed)).toBeCloseTo(jam.target.atk*0.8);
  const stop=setup('emTank','W34');
  const stopped=fire(stop,'W34');
  expect(stopped.electronicStop).toMatchObject({through:stop.b.round,immuneThrough:stop.b.round+1});
  expect(stopped.disruptionThrough).toBeUndefined();
  expect(fire(setup('emTank','W34','K03'),'W34').electronicStop).toBeUndefined();
  const cross=setup('rocketArt','W35');
  expect(planAttack(cross.b,cross.source,'W35',cross.aim)?.area).toHaveLength(5);
  expect(fire(cross,'W35').disruptionThrough).toBe(cross.b.round+1);
});

it('W44 binds without freezing; W32 freezes, clears chill and neither extends active shared resistance',()=>{
  const st=setup('bindCar','W44','K03');
  const bound=fire(st,'W44');
  expect(bound.bound).toEqual({source:st.source.id,through:st.b.round,immuneThrough:st.b.round+1});
  bound.move=true;
  expect(paths(st.b,bound).size).toBe(0);
  const freeze=setup('coolingCar','W32','K03');
  freeze.target.chill={source:freeze.source.id,through:freeze.b.round+1};
  const frozen=fire(freeze,'W32');
  expect(frozen.bound?.frozen).toBe(true);
  expect(frozen.chill).toBeUndefined();
  st.target.bound=frozen.bound;
  expect(fire(st,'W44').bound).toEqual(frozen.bound);
});

it('W12 keeps the standard armor-break effect and W30 keeps two enemy turns of cooling',()=>{
  expect(fire(setup('mobileTank','W12'),'W12').armorBreak).toBe(3);
  const st=setup('infantry','W30','K03');
  expect(fire(st,'W30').chill).toEqual({source:st.source.id,through:st.b.round+1});
  expect(weaponFor('infantry','W30').supplyPoints).toBe(1);
});
