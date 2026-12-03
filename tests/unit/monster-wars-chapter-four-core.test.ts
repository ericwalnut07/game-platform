import { decode, encode } from '../../src/games/monster-wars/save';
import { expect, it } from 'vitest';
import { effectiveAffinity, effectiveDefense, planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { act, command, paths, movement, legalTargets } from '../../src/games/monster-wars/battle';
import { missions } from '../../src/games/monster-wars/missions';
import { applyElectronicStop, createBattle, effectiveAttack, unit } from '../../src/games/monster-wars/battle-state';
import { freshCampaign, needsAmmoBayTarget, rosterEntryReady, validEntry } from '../../src/games/monster-wars/campaign';
import { designationTargets, models, weapons } from '../../src/games/monster-wars/catalog';
import { cellsOf, movePaths, occupied, placement, poseKey, tryForcedLanding } from '../../src/games/monster-wars/grid';

it.each([['K03',75], ['K12',50], ['K22',75]] as const)('uses the adopted electric affinity for %s', (model, expected) => {
  const b = createBattle(freshCampaign(), 'MVP01', 'normal');
  const defender = unit({id:'test', model, at:[2,2], facing:0}, 'enemy', 1, 100);
  expect(effectiveAffinity(b, defender, 'electric')).toBe(expected);
});

it('checks all 16 cells on movement and the rotated air footprint on turning', () => {
  models.testFort = {...models.K21!, size:4, airCells:[[0,0]]};
  try {
    const b = createBattle(freshCampaign(), 'MVP01', 'normal');
    b.terrain.fill('plain');
    const enemy = unit({id:'large', model:'testFort', at:[5,5], facing:0}, 'enemy', 1, 100);
    const aircraft = unit({id:'air', model:'helicopter', at:[8,5], facing:0}, 'player', 1, 100);
    b.units = [enemy, aircraft];
    expect(cellsOf(enemy).filter(cell=>cell.layer==='ground')).toHaveLength(16);
    const turn = {at:enemy.at, facing:1 as const};
    expect(placement(b, enemy.model, turn, occupied(b, enemy.id))).toBe(false);
    expect(movePaths(b,enemy,1,false).has(poseKey(turn))).toBe(false);
    b.units = [enemy];
    expect(placement(b, enemy.model, {at:[b.size-3,5], facing:0}, occupied(b, enemy.id))).toBe(false);
    expect(movePaths(b,enemy,1,false).has(poseKey(turn))).toBe(true);
  } finally {
    delete models.testFort;
  }
});

it('aggregates a dual-layer hit on the same coordinate once per entity', () => {
  models.testDual = {...models.K01!, size:1, airCells:[[0,0]], def:0, affinity:{}};
  weapons.testBeam = {name:'test', attribute:'beam', power:100, range:[1,5], layers:['ground','air'], both:true};
  try {
    const b = createBattle(freshCampaign(), 'MVP01', 'normal');
    b.terrain.fill('plain');
    const attacker = unit({id:'attacker', model:'infantry', at:[4,4], facing:0}, 'player', 1, 100);
    attacker.atk = 100;
    attacker.weapons = ['testBeam'];
    const defender = unit({id:'defender', model:'testDual', at:[4,2], facing:0}, 'enemy', 1, 100);
    b.units = [attacker, defender];
    const plan = planAttack(b,attacker,'testBeam',{at:defender.at,layer:'ground'});
    expect(plan?.hits).toHaveLength(1);
    expect(plan?.hits[0]?.damage).toBe(100);
  } finally {
    delete models.testDual;
    delete weapons.testBeam;
  }
});

it('creates independent defense facilities and loses when either falls', () => {
  missions.testM31 = {
    ...missions.MVP02!, size:26, limit:18, zone:[3,20,12,25], number:31, terrain:{}, enemies:[], waves:[],
    facilities:[
      {id:'A', name:'地上司令施設', at:[5,10], hp:1600, def:45},
      {id:'B', name:'航空管制施設', at:[19,15], hp:1400, def:35},
    ],
    facilitySpawnDistance:6,
  };
  try {
    const b = createBattle(freshCampaign(),'testM31','normal');
    b.side = 'enemy';
    const [a, z] = b.units.filter(u=>u.model==='facility');
    expect([a!.hp,z!.hp]).toEqual([1600,1400]);
    expect([effectiveDefense(a!),effectiveDefense(z!)]).toEqual([45,35]);
    expect([cellsOf(a!).length,cellsOf(z!).length]).toEqual([4,4]);
    expect(act(b,command(b,{type:'end'}))?.result).toBe('win');
    for(const facility of [a!,z!]){
      const copy = structuredClone(b);
      copy.round = 18;
      copy.units.find(u=>u.id===facility.id)!.hp=0;
      expect(act(copy,command(copy,{type:'end'}))).toMatchObject({result:'loss',reason:'防衛施設破壊'});
    }
  } finally {
    delete missions.testM31;
  }
});

it.each([[false,90],[true,45]] as const)('regenerates K12 at the enemy turn boundary with burn=%s', (burning, amount) => {
  const battle = createBattle(freshCampaign(),'MVP01','normal');
  const regenerating = unit({id:'regenerating',model:'K12',at:[2,2],facing:0},'enemy',1,100);
  const destroyed = unit({id:'destroyed',model:'K12',at:[5,2],facing:0},'enemy',1,100);
  regenerating.hp -= 100;
  destroyed.hp = 0;
  if (burning) regenerating.burn = {source:'P01',remaining:2};
  battle.units.push(regenerating,destroyed);
  const next = act(battle,command(battle,{type:'end'}))!;
  expect(next.units.find(unit=>unit.id===regenerating.id)?.hp).toBe(regenerating.hp+amount);
  expect(next.units.find(unit=>unit.id===destroyed.id)?.hp).toBe(0);
  expect(act(next,command(battle,{type:'end'}))).toBeNull();
});

it('uses the K22 rotated head and rear air arc and keeps rock available after head destruction',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const boss=unit({id:'boss',model:'K22',at:[4,4],facing:1},'enemy',1,100);
  const infantry=unit({id:'ground',model:'infantry',at:[7,5],facing:0},'player',1,100);
  const helicopter=unit({id:'air',model:'helicopter',at:[3,5],facing:0},'player',1,100);
  b.units=[boss,infantry,helicopter];
  const ids=['zelganosHorn','zelganosTail','zelganosRock'];
  const pending=ids.map(id=>weapons[id]!.corePending);
  try{
    for(const id of ids)delete weapons[id]!.corePending;
    expect(planAttack(b,boss,'zelganosHorn',{at:infantry.at,layer:'ground'})?.origin).toEqual([6,5]);
    expect(planAttack(b,boss,'zelganosTail',{at:helicopter.at,layer:'air'})?.origin).toEqual([4,5]);
    expect(planAttack(b,boss,'zelganosTail',{at:infantry.at,layer:'ground'})).toBeNull();
    boss.parts.head=0;
    expect(planAttack(b,boss,'zelganosHorn',{at:infantry.at,layer:'ground'})).toBeNull();
    expect(planAttack(b,boss,'zelganosRock',{at:helicopter.at,layer:'air'})?.hits.map(hit=>hit.id)).toEqual(['air']);
  }finally{
    ids.forEach((id,i)=>{weapons[id]!.corePending=pending[i];});
  }
});

it('uses the starting movement budget for flight and preserves occupancy when a wing is broken',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const wing=unit({id:'wing',model:'K15',at:[5,5],facing:0},'enemy',1,100);
  b.units=[wing];
  wing.move=true;
  const takeoff=paths(b,wing).get('5,5:0:air')!;
  expect(takeoff.at(-1)?.cost).toBe(2);
  expect(paths(b,wing).get('5,3:0:air')).toBeUndefined();
  wing.flightLayer='air';
  expect(paths(b,wing).get('5,1:0')?.at(-1)?.cost).toBe(6);
  wing.parts.wingL=0;
  b.terrain[5*b.size+5]='building';
  expect(tryForcedLanding(b,wing)).toBe(false);
  expect(cellsOf(wing).map(c=>c.layer)).toEqual(Array(4).fill('air'));
  expect(paths(b,wing).has('5,5:0')).toBe(false);
  b.terrain[5*b.size+5]='plain';
  expect(tryForcedLanding(b,wing)).toBe(true);
  expect(cellsOf(wing).map(c=>c.layer)).toEqual(Array(4).fill('ground'));
  expect(paths(b,wing).has('5,5:0:air')).toBe(false);
});

it('blocks takeoff for two enemy turns and rejects reapplication through the immunity turn',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'infantry',at:[3,5],facing:0},'player',1,100);
  const wing=unit({id:'wing',model:'K15',at:[5,5],facing:0},'enemy',1,100);
  const fixedAir=unit({id:'fixed',model:'helicopter',at:[4,5],facing:0},'enemy',1,100);
  b.units=[source,wing,fixedAir];
  source.weapons=['W50'];
  source.ammo.W50=3;
  wing.move=true;
  expect(planAttack(b,source,'W50',{at:fixedAir.at,layer:'air'})).toBeNull();
  wing.flightLayer='air';
  const plan=planAttack(b,source,'W50',{at:wing.at,layer:'air'})!;
  resolveAttack(b,source,'W50',plan);
  expect(source.ammo.W50).toBe(2);
  expect(wing.flightLayer).toBe('air');
  expect(paths(b,wing).has('5,5:0')).toBe(true);
  wing.flightLayer='ground';
  const aim={at:wing.at,layer:'ground'} as const;
  for(const round of [1,2,3]){
    b.round=round;
    expect(paths(b,wing).has('5,5:0:air')).toBe(round===3);
    expect(planAttack(b,source,'W50',aim)).toBeNull();
  }
  b.round=4;
  expect(planAttack(b,source,'W50',aim)).not.toBeNull();
});

it.each(['normal','hard'] as const)('consumes K22 attack actions independently of movement in %s',difficulty=>{
  let battle=createBattle(freshCampaign(),'MVP01','normal');
  battle.difficulty=difficulty;
  if(difficulty==='hard')battle.mission='M01';
  battle.terrain.fill('plain');
  const boss=unit({id:'boss',model:'K22',at:[4,4],facing:0},'enemy',1,100);
  const target=unit({id:'target',model:'infantry',at:[4,3],facing:0},'player',1,100);
  target.hp=target.maxHp=10000;
  boss.weapons=['claw'];
  battle.units=[boss,target];
  battle=act(battle,command(battle,{type:'end'}))!;
  const attack={type:'attack',id:'boss',weapon:'claw',target:{at:target.at,layer:'ground'}} as const;
  battle=act(battle,command(battle,attack))!;
  expect(battle.units[0]?.move).toBe(true);
  expect(battle.units[0]?.main).toBe(difficulty==='hard');
  const second=act(battle,command(battle,attack));
  if(difficulty==='hard'){
    expect(second?.units[0]?.main).toBe(false);
    expect(act(second!,command(second!,attack))).toBeNull();
  }else expect(second).toBeNull();
});

it('applies armor affinity and attack-type reduction before reporting predicted damage',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'K06',at:[5,5],facing:0},'enemy',1,100);
  const target=unit({id:'target',model:'tank',at:[5,4],facing:0},'player',1,100);
  b.units=[source,target];
  const aim={at:target.at,layer:'ground'} as const;
  const original=planAttack(b,source,'gClaw',aim)!.hits[0]!.damage;
  target.equipment=['P10','P11','P13','P14'];
  expect(['heat','cold','beam'].map(attr=>effectiveAffinity(b,target,attr as 'heat'|'cold'|'beam'))).toEqual([80,80,75]);
  const plan=planAttack(b,source,'gClaw',aim)!;
  expect(plan.hits[0]!.damage).toBeCloseTo(Math.floor(original*0.8),0);
  const before=target.hp;
  resolveAttack(b,source,'gClaw',plan);
  expect(before-target.hp).toBe(Math.min(before,plan.hits[0]!.damage));
});

it('applies the repair module without exceeding missing HP',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  const source=unit({id:'source',model:'repair',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'target',model:'tank',at:[5,4],facing:0},'player',1,100);
  b.units=[source,target];
  target.hp=1;
  source.atk=40;
  const aim={at:target.at,layer:'ground'} as const;
  expect(planAttack(b,source,'repair',aim)?.support?.amount).toBe(140);
  source.equipment=['P35'];
  expect(planAttack(b,source,'repair',aim)?.support?.amount).toBe(175);
  target.hp=target.maxHp-20;
  expect(planAttack(b,source,'repair',aim)?.support?.amount).toBe(20);
});

it('adds chassis mobility and discounts rough terrain without enabling building entry',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const tank=unit({id:'tank',model:'tank',at:[5,5],facing:0},'player',1,100);
  const air=unit({id:'air',model:'helicopter',at:[7,5],facing:0},'player',1,100);
  b.units=[tank,air];
  b.terrain[4*b.size+5]='forest';
  b.terrain[3*b.size+5]='building';
  expect(paths(b,tank).get('5,4:0')?.at(-1)?.cost).toBe(2);
  const groundBefore=movement(tank),airBefore=movement(air);
  tank.equipment=['P18','P19'];
  air.equipment=['P21'];
  expect(movement(tank)).toBe(groundBefore+1);
  expect(movement(air)).toBe(airBefore+2);
  expect(paths(b,tank).get('5,4:0')?.at(-1)?.cost).toBe(1);
  expect(paths(b,tank).has('5,3:0')).toBe(false);
});

it('applies movement, interception and anti-air modifiers to the appropriate attack',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const attacker=unit({id:'aa',model:'aa',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'flyer',model:'K04',at:[5,3],facing:0},'enemy',1,100);
  b.units=[attacker,target];
  const aim={at:target.at,layer:'air'} as const;
  const damage=(reaction=false)=>planAttack(b,attacker,'aa',aim,{reaction})!.hits[0]!.damage;
  const normal=damage(),intercept=damage(true);
  attacker.equipment=['P29'];
  expect(damage()).toBe(normal);
  expect(damage(true)).toBeGreaterThan(intercept);
  attacker.equipment=['P31'];
  attacker.moved=2;
  expect(damage()).toBe(normal);
  attacker.moved=3;
  expect(damage()).toBeGreaterThan(normal);
  expect(damage(true)).toBe(intercept);
  attacker.equipment=['P34'];
  expect(damage()).toBeGreaterThan(normal);
});

it('applies the weakened-target bonus once and consumes movement only when static fire actually resolves',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const shooter=unit({id:'shooter',model:'tank',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'target',model:'K06',at:[5,3],facing:2},'enemy',1,100);
  b.units=[shooter,target];
  const aim={at:target.at,layer:'ground'} as const;
  const plan=(reaction=false)=>planAttack(b,shooter,'tank',aim,{reaction})!;
  const damage=plan().hits[0]!.damage;
  const reaction=plan(true).hits[0]!.damage;
  shooter.equipment=['P32'];
  expect(plan().hits[0]!.damage).toBeGreaterThan(damage);
  expect(plan(true).hits[0]!.damage).toBe(reaction);
  shooter.usedMovement=true;
  expect(plan().hits[0]!.damage).toBeLessThanOrEqual(damage);
  shooter.usedMovement=false;
  expect(shooter.move).toBe(true);
  resolveAttack(b,shooter,'tank',plan());
  expect(shooter.move).toBe(false);
  shooter.equipment=['P33'];
  target.chill={source:shooter.id,through:b.round};
  const weakened=plan().hits[0]!.damage;
  expect(weakened).toBeGreaterThan(damage);
  target.burn={source:shooter.id,remaining:2};
  expect(plan().hits[0]!.damage).toBe(weakened);
});

it('checks final affinity for P07 and finite ammunition for P08',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const shooter=unit({id:'shooter',model:'infantry',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'target',model:'K01',at:[5,3],facing:0},'enemy',1,100);
  shooter.weapons.push('W01');
  b.units=[shooter,target];
  const aim={at:target.at,layer:'ground'} as const;
  const damage=(id:string)=>planAttack(b,shooter,id,aim)!.hits[0]!.damage;
  const rifle=damage('rifle'),finite=damage('W01');
  expect(effectiveAffinity(b,target,'gun')).toBe(125);
  shooter.equipment=['P07'];
  expect(damage('rifle')).toBeGreaterThan(rifle);
  shooter.equipment=['P08'];
  expect(damage('rifle')).toBe(rifle);
  expect(damage('W01')).toBeGreaterThan(finite);
});
it('keeps bombing ammunition and finite support charges in their own capacity pools',()=>{
  const c=freshCampaign('official');
  c.roster=[
    {model:'lightBomber',weapons:['W22'],equipment:['P25']},
    {model:'supply',weapons:[],equipment:['P27']},
  ];
  const bomber=unit({id:'bomber',model:'lightBomber',at:[5,5],facing:0},'player',1,100,c,0);
  const supply=unit({id:'supply',model:'supply',at:[5,4],facing:0},'player',1,100,c,1);
  expect(bomber.capacity).toEqual({lightBomberBomb:6,W22:5});
  expect(supply.capacity.supply).toBe(weapons.supply!.uses!+2);
  expect(bomber.ammo).toEqual(bomber.capacity);
  expect(supply.ammo).toEqual(supply.capacity);
});

it('lists only affordable resupply actions and spends a charge only on legal resupply',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'supply',model:'supply',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'missile',model:'superMissileCar',at:[5,4],facing:0},'player',1,100);
  b.units.push(source,target);
  target.ammo.superMissile=0;
  const aim={at:target.at,layer:'ground',ammo:'superMissile'} as const;
  const action={type:'attack',id:source.id,weapon:'supply',target:aim} as const;
  const charges=source.ammo.supply!;
  expect(legalTargets(b,source,'supply').some(({target})=>target.ammo==='superMissile')).toBe(false);
  expect(act(b,command(b,action))).toBeNull();
  expect(source.ammo.supply).toBe(charges);
  source.equipment=['P36'];
  expect(legalTargets(b,source,'supply').find(({target})=>target.ammo==='superMissile')?.plan.support?.amount).toBe(1);
  const next=act(b,command(b,action))!;
  expect(next.units.find(u=>u.id===source.id)?.ammo.supply).toBe(charges-1);
  expect(next.units.find(u=>u.id===target.id)?.ammo.superMissile).toBe(1);
});

it('requires a legal P24 designation and adds two rounds only to that weapon',()=>{
  const c=freshCampaign('official');
  const entry={model:'tank',weapons:['W09','W11'],equipment:['P24']};
  expect(needsAmmoBayTarget(entry)).toBe(true);
  expect(needsAmmoBayTarget({...entry,equipmentTargets:{P24:'tank'}})).toBe(true);
  c.roster=[{...entry,equipmentTargets:{P24:'W09'}}];
  expect(needsAmmoBayTarget(c.roster[0]!)).toBe(false);
  const tank=unit({id:'tank',model:'tank',at:[5,5],facing:0},'player',1,100,c,0);
  expect(tank.ammo.W09).toBe(weapons.W09!.uses!+2);
  expect(tank.ammo.W11).toBe(weapons.W11!.uses);
  expect(tank.equipmentTargets?.P24).toBe('W09');
});

it('extends only the weapon designated for P28 by one cell',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const shooter=unit({id:'shooter',model:'infantry',at:[5,6],facing:0},'player',1,100);
  const target=unit({id:'target',model:'K01',at:[5,1],facing:0},'enemy',1,100);
  shooter.weapons.push('W01');
  b.units=[shooter,target];
  const aim={at:target.at,layer:'ground'} as const;
  expect(planAttack(b,shooter,'W01',aim)).toBeNull();
  shooter.equipment=['P28'];
  shooter.equipmentTargets={P28:'W01'};
  expect(planAttack(b,shooter,'W01',aim)?.weapon.range).toEqual([1,5]);
  expect(planAttack(b,shooter,'rifle',aim)).toBeNull();
  expect(legalTargets(b,shooter,'W01').some(({target})=>target.at[1]===1)).toBe(true);
});

it('restricts P26 to a designated finite selection weapon and enforces ammunition bay exclusivity',()=>{
  const c=freshCampaign('official');
  c.open.push('P26','P24','W11');
  const entry={model:'tank',weapons:['W09','W11'],equipment:['P26']};
  expect(designationTargets('P26','tank',['W09','W47'])).toEqual(['W09']);
  expect(rosterEntryReady(entry)).toBe(false);
  expect(rosterEntryReady({...entry,equipmentTargets:{P26:'tank'}})).toBe(false);
  c.roster=[{...entry,equipmentTargets:{P26:'W09'}}];
  const designated=c.roster[0]!;
  expect(validEntry(c,designated)).toBe(true);
  expect(validEntry(c,{...designated,equipment:['P26','P24']})).toBe(false);
  expect(rosterEntryReady(designated)).toBe(true);
  const tank=unit({id:'tank',model:'tank',at:[5,5],facing:0},'player',1,100,c,0);
  expect(tank.ammo.W09).toBe(weapons.W09!.uses!+3);
  expect(tank.ammo.W11).toBe(weapons.W11!.uses);
  expect(tank.equipmentTargets?.P26).toBe('W09');
});

it('extends the designated support range and requires a valid P37 target',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'repair',model:'repair',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'tank',model:'tank',at:[5,2],facing:0},'player',1,100);
  target.hp=1;
  b.units=[source,target];
  const aim={at:target.at,layer:'ground'} as const;
  expect(planAttack(b,source,'repair',aim)).toBeNull();
  const entry={model:'repair',weapons:[],equipment:['P37']};
  expect(designationTargets('P37','repair',['W01'])).toEqual(['repair']);
  expect(rosterEntryReady(entry)).toBe(false);
  expect(rosterEntryReady({...entry,equipmentTargets:{P37:'repair'}})).toBe(true);
  source.equipment=['P37'];
  source.equipmentTargets={P37:'repair'};
  expect(planAttack(b,source,'repair',aim)?.weapon.range).toEqual([1,3]);
  expect(legalTargets(b,source,'repair').some(({plan})=>plan.support?.id==='tank')).toBe(true);
});

it('adds one turn only to the selected status weapon with P30',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'infantry',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'target',model:'K06',at:[5,4],facing:0},'enemy',1,100);
  source.weapons.push('W26','W30');
  source.equipment=['P30'];
  source.equipmentTargets={P30:'W26'};
  b.units=[source,target];
  const aim={at:target.at,layer:'ground'} as const;
  resolveAttack(b,source,'W26',planAttack(b,source,'W26',aim)!);
  expect(target.burn?.remaining).toBe(4);
  resolveAttack(b,source,'W30',planAttack(b,source,'W30',aim)!);
  expect(target.chill?.through).toBe(b.round+1);
});

it('applies only one nearby tactical communication bonus across layers',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'infantry',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'target',model:'K06',at:[5,4],facing:0},'enemy',1,100);
  const first=unit({id:'first',model:'helicopter',at:[5,6],facing:0},'player',1,100);
  const second=unit({id:'second',model:'infantry',at:[6,5],facing:0},'player',1,100);
  b.units=[source,target,first,second];
  source.atk=200;
  const damage=()=>planAttack(b,source,'rifle',{at:target.at,layer:'ground'})!.hits[0]!.damage;
  source.equipment=['P38'];
  const base=damage();
  first.equipment=['P38'];
  const buff=damage();
  expect(buff).toBeGreaterThan(base);
  second.equipment=['P38'];
  expect(damage()).toBe(buff);
  first.hp=second.hp=0;
  expect(damage()).toBe(base);
});

it('can release a prepared warning after reserving its last round',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  b.round=4;
  const boss=unit({id:'boss',model:'K21',at:[5,5],facing:0},'enemy',1,100);
  const target=unit({id:'target',model:'helicopter',at:[6,2],facing:0},'player',1,100);
  b.units=[boss,target];
  const aim={at:target.at,layer:'air'} as const;
  boss.ammo.warningRay=0;
  b.warning={source:'boss',weapon:'warningRay',target:aim,cells:[target.at],due:4,delays:0};
  expect(planAttack(b,boss,'warningRay',aim,{prepare:true})).toBeNull();
  const plan=planAttack(b,boss,'warningRay',aim,{fixed:b.warning.cells});
  expect(plan?.hits[0]?.id).toBe('target');
  resolveAttack(b,boss,'warningRay',plan!,false);
  expect(boss.ammo.warningRay).toBe(0);
});

it('uses a live barrier and expires it when its source side starts',()=>{
  let b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'apc',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'target',model:'tank',at:[5,4],facing:0},'player',1,100);
  const enemy=unit({id:'enemy',model:'K06',at:[5,3],facing:2},'enemy',1,100);
  source.weapons.push('W49');
  source.ammo.W49=source.capacity.W49=4;
  source.equipment=['P39'];
  b.units=[source,target,enemy];
  const aim={at:target.at,layer:'ground'} as const;
  const damage=()=>planAttack(b,enemy,'gClaw',aim)!.hits[0]!.damage;
  const baseline=damage();
  const pending=weapons.W49!.corePending!;
  try{
    delete weapons.W49!.corePending;
    const plan=planAttack(b,source,'W49',aim)!;
    expect(plan.tactic).toEqual({id:'target',kind:'barrier',bonus:30});
    resolveAttack(b,source,'W49',plan);
    expect(damage()).toBeLessThan(baseline);
    expect(source.ammo.W49).toBe(3);
    resolveAttack(b,enemy,'gClaw',planAttack(b,enemy,'gClaw',aim)!);
    expect(b.stats.apc?.barrierReduction).toBe(baseline-damage());
    expect(b.stats.apc?.effectiveBarrier).toBe(1);
    const restored=decode(JSON.parse(JSON.stringify(encode({campaign:{...freshCampaign(),nextBattle:2},battle:b},'barrier')))).payload.battle!;
    const attacker=restored.units.find(u=>u.id==='enemy')!;
    resolveAttack(restored,attacker,'gClaw',planAttack(restored,attacker,'gClaw',aim)!);
    expect(restored.stats.apc?.effectiveBarrier).toBe(1);
    expect(restored.stats.apc?.barrierReduction).toBeGreaterThan(b.stats.apc!.barrierReduction!);
    target.hp=1;
    const overkill=planAttack(b,enemy,'gClaw',aim)!;
    expect(overkill.hits[0]?.credit?.[0]?.barrier?.reduction).toBe(0);
    target.hp=target.maxHp;
    source.hp=0;
    expect(damage()).toBe(baseline);
    source.hp=1;
    b=act(b,command(b,{type:'end'}))!;
    expect(b.units.find(u=>u.id==='target')?.barriers?.source).toBe(30);
    b=act(b,command(b,{type:'end'}))!;
    expect(b.units.find(u=>u.id==='target')?.barriers?.source).toBeUndefined();
  }finally{
    weapons.W49!.corePending=pending;
  }
});

it('limits part analysis amplification to the designated live part',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'sniper',at:[5,5],facing:0},'player',1,100);
  const target=unit({id:'target',model:'K15',at:[5,2],facing:0},'enemy',1,100);
  source.weapons.push('W48');
  source.equipment=['P40'];
  b.units=[source,target];
  const aim={at:target.at,layer:'ground'} as const;
  const baseline=planAttack(b,source,'sniper',aim)!.hits[0]!;
  const pending=weapons.W48!.corePending!;
  try{
    delete weapons.W48!.corePending;
    expect(legalTargets(b,source,'W48').filter(a=>String(a.target.at)===String(aim.at)).map(a=>a.target.part))
      .toEqual([undefined,'wingL']);
    const plan=planAttack(b,source,'W48',{...aim,part:'wingL'})!;
    expect(plan.tactic?.bonus).toBe(30);
    resolveAttack(b,source,'W48',plan);
    const analysed=planAttack(b,source,'sniper',aim)!.hits[0]!;
    expect(analysed.damage).toBe(baseline.damage);
    expect(analysed.parts.wingL).toBeGreaterThan(baseline.parts.wingL!);
    expect(planAttack(b,source,'W48',{...aim,part:'wingR'})).toBeNull();
    const scored=structuredClone(b);
    resolveAttack(scored,scored.units[0]!,'sniper',planAttack(scored,scored.units[0]!,'sniper',aim)!);
    expect(scored.stats.sniper?.analysisBonus).toBe(analysed.parts.wingL!-baseline.parts.wingL!);
    expect(scored.stats.sniper?.analysedDamage).toBe(analysed.parts.wingL);
    expect(scored.stats.sniper?.analysisCount).toBe(1);
    resolveAttack(scored,scored.units[0]!,'sniper',planAttack(scored,scored.units[0]!,'sniper',aim)!);
    expect(scored.stats.sniper?.analysisCount).toBe(1);
    target.parts.wingL=0;
    expect(legalTargets(b,source,'W48').some(a=>a.target.part==='wingL')).toBe(false);
  }finally{
    weapons.W48!.corePending=pending;
  }
});

it('cancels only the stopped source’s support and restores actions after the missed turn',()=>{
  let b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'apc',at:[5,4],facing:0},'player',1,100);
  const ally=unit({id:'ally',model:'infantry',at:[4,4],facing:0},'player',1,100);
  const enemy=unit({id:'enemy',model:'R06',at:[5,2],facing:2},'enemy',1,100);
  b.units=[source,ally,enemy];
  b=act(b,command(b,{type:'end'}))!;
  b.units[1]!.barriers={source:20,ally:15};
  b.units[2]!.analysis={source:{bonus:20},ally:{bonus:15}};
  const pending=weapons.pulsarEmp!.corePending!;
  try{
    delete weapons.pulsarEmp!.corePending;
    b=act(b,command(b,{type:'attack',id:'enemy',weapon:'pulsarEmp',target:{at:source.at,layer:'ground'}}))!;
    expect(b.units[1]!.barriers).toEqual({ally:15});
    expect(b.units[2]!.analysis).toEqual({ally:{bonus:15}});
    b=act(b,command(b,{type:'end'}))!;
    expect(b.units[0]).toMatchObject({move:false,main:false,electronicStop:{through:2,immuneThrough:3}});
    b=act(b,command(b,{type:'end'}))!;
    b=act(b,command(b,{type:'end'}))!;
    expect(b.units[0]).toMatchObject({move:true,main:true});
  }finally{
    weapons.pulsarEmp!.corePending=pending;
  }
});

it('mitigates electronic stop and disruption with P12 while preserving issued support',()=>{
  let b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'apc',at:[5,4],facing:0},'player',1,100);
  const enemy=unit({id:'enemy',model:'R06',at:[5,2],facing:2},'enemy',1,100);
  b.units=[source,enemy];
  const baseMove=movement(source,b.round);
  const affinity=effectiveAffinity(b,source,'electric');
  source.equipment.push('P12');
  enemy.analysis={source:{bonus:20}};
  expect(effectiveAffinity(b,source,'electric')).toBe(affinity-20);
  expect(applyElectronicStop(b,source)).toBe(true);
  expect(applyElectronicStop(b,source)).toBe(false);
  expect(enemy.analysis.source).toEqual({bonus:20});
  expect(source.main).toBe(true);
  expect(movement(source,b.round)).toBe(baseMove-1);
  expect(effectiveAttack(b,source)).toBe(source.atk*0.8);
  b=act(b,command(b,{type:'end'}))!;
  const pending=weapons.pulsarRadiator!.corePending!;
  try{
    delete weapons.pulsarRadiator!.corePending;
    b=act(b,command(b,{type:'attack',id:enemy.id,weapon:'pulsarRadiator',target:{at:source.at,layer:'ground'}}))!;
    const impaired=b.units[0]!;
    expect(impaired.disruptionThrough).toBe(3);
    expect(effectiveAttack(b,impaired)).toBeCloseTo(source.atk*0.72);
    b=act(b,command(b,{type:'end'}))!;
    const recovered=b.units[0]!;
    expect(recovered.main).toBe(true);
    expect(movement(recovered,b.round)).toBe(baseMove);
    expect(effectiveAttack(b,recovered)).toBe(source.atk*0.9);
  }finally{
    weapons.pulsarRadiator!.corePending=pending;
  }
});

it.each([
  ['R06',0.8,1],
  ['R17',0.9,0],
] as const)('preserves %s electronic-stop resistance and issued support after save recovery',(model,attackFactor,movePenalty)=>{
  const campaign={...freshCampaign(),nextBattle:2};
  const b=createBattle(freshCampaign(),'MVP01','normal');
  const robot=unit({id:'robot',model,at:[1,1],facing:0},'enemy',1,100);
  const target=unit({id:'target',model:'R01',at:[7,7],facing:0},'enemy',1,100);
  b.units=[robot,target];
  target.barriers={robot:20};
  const baseMove=movement(robot,b.round);
  expect(applyElectronicStop(b,robot)).toBe(true);
  const restored=decode(JSON.parse(JSON.stringify(encode({campaign,battle:b},'electronic-stop')))).payload.battle!;
  const [source,protectedUnit]=restored.units;
  expect(protectedUnit!.barriers).toEqual({robot:20});
  expect(movement(source!,restored.round)).toBe(baseMove-movePenalty);
  expect(effectiveAttack(restored,source!)).toBeCloseTo(robot.atk*attackFactor);
  expect(applyElectronicStop(restored,source!)).toBe(false);
  source!.disruptionThrough=restored.round+1;
  expect(effectiveAttack(restored,source!)).toBeCloseTo(robot.atk*(model==='R17'?0.7:0.64));
});

it('blocks ordinary fusion units’ mechanical attacks under EMP and preserves biological damage',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const raider=unit({id:'raider',model:'B01',at:[5,4],facing:0},'enemy',1,100);
  const target=unit({id:'target',model:'apc',at:[5,3],facing:0},'player',1,100);
  b.units=[raider,target];
  const aim={at:target.at,layer:'ground'} as const;
  const ids=['B01Gun','B01Claw','B01Fusion'];
  const pending=ids.map(id=>weapons[id]!.corePending!);
  try{
    ids.forEach(id=>delete weapons[id]!.corePending);
    const biological=planAttack(b,raider,'B01Claw',aim)!.hits[0]!.damage;
    const fusion=planAttack(b,raider,'B01Fusion',aim)!.hits[0]!.damage;
    expect(planAttack(b,raider,'B01Gun',aim)).not.toBeNull();
    expect(applyElectronicStop(b,raider)).toBe(true);
    raider.disruptionThrough=b.round+1;
    expect(planAttack(b,raider,'B01Gun',aim)).toBeNull();
    expect(planAttack(b,raider,'B01Claw',aim)!.hits[0]!.damage).toBe(biological);
    expect(planAttack(b,raider,'B01Fusion',aim)!.hits[0]!.damage).toBeLessThan(fusion);
  }finally{
    ids.forEach((id,index)=>{weapons[id]!.corePending=pending[index]!;});
  }
});

it('disables Nexabeast’s intrinsic barrier and reduces its next regeneration under EMP',()=>{
  let b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'tank',at:[5,7],facing:0},'player',1,100);
  const boss=unit({id:'boss',model:'B03',at:[5,3],facing:0},'enemy',1,100);
  boss.hp-=500;
  b.units=[source,boss];
  const aim={at:[5,5],layer:'ground'} as const;
  const shielded=planAttack(b,source,'tank',aim)!.hits[0]!.damage;
  expect(applyElectronicStop(b,boss)).toBe(true);
  expect(planAttack(b,source,'tank',aim)!.hits[0]!.damage).toBeGreaterThan(shielded);
  b=act(b,command(b,{type:'end'}))!;
  expect(b.units[1]!.hp-boss.hp).toBe(Math.floor(boss.maxHp*0.03));
});

it('applies Genesion’s threshold branch after a hit and keeps that form after later core destruction',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'tank',at:[5,8],facing:0},'player',1,100);
  const boss=unit({id:'boss',model:'B04',at:[5,3],facing:0},'enemy',1,100);
  b.units=[source,boss];
  boss.hp=Math.floor(boss.maxHp*0.35)+1;
  boss.parts.adaptationCore=0;
  const aim={at:[5,6],layer:'ground'} as const;
  resolveAttack(b,source,'tank',planAttack(b,source,'tank',aim)!);
  expect(boss.genesionForm).toBe('bio-rampage');
  expect(effectiveAttack(b,boss)).toBe(boss.atk*1.25);
  expect(movement(boss,b.round)).toBe(5);
  expect(effectiveAffinity(b,boss,'electric')).toBe(50);
  boss.parts.evolutionCore=0;
  resolveAttack(b,source,'tank',planAttack(b,source,'tank',aim)!);
  expect(boss.genesionForm).toBe('bio-rampage');
});

it('turns off Genesion’s reactor barrier with EMP and preserves regeneration',()=>{
  let b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'tank',at:[5,8],facing:0},'player',1,100);
  const boss=unit({id:'boss',model:'B04',at:[5,3],facing:0},'enemy',1,100);
  boss.hp-=600;
  b.units=[source,boss];
  const aim={at:[5,6],layer:'ground'} as const;
  const shielded=planAttack(b,source,'tank',aim)!.hits[0]!.damage;
  expect(applyElectronicStop(b,boss)).toBe(true);
  expect(planAttack(b,source,'tank',aim)!.hits[0]!.damage).toBeGreaterThan(shielded);
  b=act(b,command(b,{type:'end'}))!;
  expect(b.units[1]!.hp-boss.hp).toBe(Math.floor(boss.maxHp*0.04));
  expect(b.units[1]!.main).toBe(true);
});

it('updates Genesion’s body adaptation after damage and clears it on electronic stop after save recovery',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'tank',at:[5,8],facing:0},'player',1,100);
  const boss=unit({id:'boss',model:'B04',at:[5,3],facing:0},'enemy',1,100);
  b.units=[source,boss];
  const aim={at:[5,6],layer:'ground'} as const;
  const initial=planAttack(b,source,'tank',aim)!;
  expect(boss.genesionAdaptation).toBeUndefined();
  resolveAttack(b,source,'tank',initial);
  const campaign={...freshCampaign(),nextBattle:2};
  const restored=decode(JSON.parse(JSON.stringify(encode({campaign,battle:b},'adaptation')))).payload.battle!;
  const [attacker,adapted]=restored.units;
  const next=planAttack(restored,attacker!,'tank',aim)!;
  expect(next.hits[0]!.damage).toBeLessThan(initial.hits[0]!.damage);
  expect(next.hits[0]!.parts).toEqual(initial.hits[0]!.parts);
  expect(applyElectronicStop(restored,adapted!)).toBe(true);
  expect(adapted!.genesionAdaptation).toBeUndefined();
});

it('activates Genesion’s evolution at the enemy turn and clears it after a turn without qualifying damage',()=>{
  let b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'tank',at:[5,8],facing:0},'player',1,100);
  const boss=unit({id:'boss',model:'B04',at:[5,3],facing:0},'enemy',1,100);
  b.units=[source,boss];
  const aim={at:[5,6],layer:'ground'} as const;
  resolveAttack(b,source,'tank',planAttack(b,source,'tank',aim)!);
  expect(boss.genesionEvolution).toBeUndefined();
  b=act(b,command(b,{type:'end'}))!;
  expect(b.units[1]!.genesionEvolution).toBe('armor');
  expect(effectiveDefense(b.units[1]!)).toBe(65);
  b=act(b,command(b,{type:'end'}))!;
  b=act(b,command(b,{type:'end'}))!;
  expect(b.units[1]!.genesionEvolution).toBeUndefined();
});

it('reserves Nova once and restores the fixed warning and organ use through a save',()=>{
  let b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'tank',at:[5,8],facing:0},'player',1,100);
  source.hp=source.maxHp=5000;
  const boss=unit({id:'boss',model:'B04',at:[5,3],facing:0},'enemy',1,100);
  boss.genesionForm='complete-fusion';
  b.units=[source,boss];
  b.round=3;
  b=act(b,command(b,{type:'end'}))!;
  const aim={at:source.at,layer:'ground'} as const;
  const nova={type:'attack',id:boss.id,weapon:'genesionNova',target:aim} as const;
  expect(act(b,command(b,nova))).toBeNull();
  b.units[1]!.attacksLeft=1;
  b=act(b,command(b,nova))!;
  expect(b.warning?.due).toBe(5);
  expect(b.units[1]!.ammo.genesionNova).toBe(0);
  const campaign={...freshCampaign(),nextBattle:2};
  b=decode(JSON.parse(JSON.stringify(encode({campaign,battle:b},'nova')))).payload.battle!;
  expect(b.units[1]!.usedOrgans).toEqual(['chest']);
  expect(b.warning?.cells).toContainEqual(source.at);
  for(let i=0;i<4;i++)b=act(b,command(b,{type:'end'}))!;
  expect(b.round).toBe(5);
  b.units[1]!.attacksLeft=1;
  b=act(b,command(b,nova))!;
  expect(b.warning).toBeUndefined();
  expect(b.units[0]!.hp).toBeLessThan(source.hp);
  expect(b.units[1]!.ammo.genesionNova).toBe(0);
});

it('uses Bastion’s adopted front, side, rear and guard multipliers',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'tank',at:[5,8],facing:0},'player',1,100);
  const target=unit({id:'target',model:'R04',at:[5,5],facing:2},'enemy',1,100);
  b.units=[source,target];
  const aim={at:target.at,layer:'ground'} as const;
  const damage=()=>planAttack(b,source,'tank',aim)!.hits[0]!.damage;
  const front=damage();
  target.facing=1;
  const side=damage();
  target.facing=0;
  const rear=damage();
  expect(front).toBe(Math.floor(side*.75));
  expect(rear).toBe(Math.floor(side*1.25));
  target.facing=1;
  target.guarding=true;
  expect(damage()).toBe(65);
});

it('applies armor break through Bio Raider heat rays with a three-turn lifetime',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  b.side='enemy';
  const raider=unit({id:'raider',model:'B01',at:[4,4],facing:0},'enemy',1,100);
  const tank=unit({id:'tank',model:'tank',at:[4,6],facing:0},'player',1,100);
  tank.hp=tank.maxHp=1000;
  raider.main=true;
  b.units=[raider,tank];
  const next=act(b,command(b,{type:'attack',id:raider.id,weapon:'B01Ray',target:{at:tank.at,layer:'ground'}}))!;
  const defender=next.units[1]!;
  expect(defender.armorBreak).toBe(3);
  expect(effectiveDefense(defender)).toBe(effectiveDefense(tank)*.75);
  for(const attribute of ['gun','blast'] as const)
    expect(effectiveAffinity(next,defender,attribute)).toBe(effectiveAffinity(b,tank,attribute)+25);
  expect(effectiveAffinity(next,defender,'heat')).toBe(effectiveAffinity(b,tank,'heat'));
  expect(next.events).toContainEqual(expect.objectContaining({kind:'status',status:'armorBreak'}));
});

it.each([[false,false,80],[false,true,20],[true,false,40],[true,true,10]] as const)(
  'combines Bio Raider EMP=%s and suppression=%s regeneration before flooring',(emp,suppression,amount)=>{
    const b=createBattle(freshCampaign(),'MVP01','normal');
    const tank=unit({id:'tank',model:'tank',at:[4,6],facing:0},'player',1,100);
    const raider=unit({id:'raider',model:'B01',at:[4,4],facing:0},'enemy',1,100);
    raider.hp=500;raider.maxHp=1000;
    b.units=[tank,raider];
    if(emp)expect(applyElectronicStop(b,raider)).toBe(true);
    if(suppression){
      tank.weapons.push('W29');tank.capacity.W29=tank.ammo.W29=4;
      const aim={at:raider.at,layer:'ground'} as const;
      resolveAttack(b,tank,'W29',planAttack(b,tank,'W29',aim)!);
      expect(raider.regenerationSuppressed).toBe(3);
      raider.hp=500;
    }
    const next=act(b,command(b,{type:'end'}))!;
    expect(next.units.find(u=>u.id===raider.id)?.hp).toBe(500+amount);
  },
);

it('aims Genesion heat from its front-facing airborne head and consumes the organ action',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');b.side='enemy';
  const boss=unit({id:'boss',model:'B04',at:[6,8],facing:0},'enemy',1,100);
  const tank=unit({id:'tank',model:'tank',at:[7,5],facing:0},'player',1,100);
  tank.hp=tank.maxHp=2000;
  boss.main=true;boss.attacksLeft=2;b.units=[boss,tank];
  const aim={at:tank.at,layer:'ground'} as const;
  expect(planAttack(b,boss,'genesionHeat',aim)).toMatchObject({origin:[7,8],sourceLayer:'air'});
  expect(planAttack(b,boss,'genesionHeat',{at:[7,13],layer:'ground'})).toBeNull();
  const next=act(b,command(b,{type:'attack',id:boss.id,weapon:'genesionHeat',target:aim}))!;
  expect(next.units[0]?.usedOrgans).toContain('bioHead');
  expect(next.units[1]?.burn?.source).toBe(boss.id);
});

it('uses the full footprint for the Genesion wing wave and responds to wing destruction',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');b.side='enemy';
  const boss=unit({id:'boss',model:'B04',at:[6,8],facing:0},'enemy',1,100);
  const tank=unit({id:'tank',model:'tank',at:[6,6],facing:0},'player',1,100);
  const heli=unit({id:'heli',model:'helicopter',at:tank.at,facing:0},'player',1,100);
  b.units=[boss,tank,heli];boss.main=true;
  const aim={at:tank.at,layer:'ground'} as const;
  const first=planAttack(b,boss,'genesionWing',aim)!;
  expect(first.area).toContainEqual([11,11]);
  expect(first.hits.map(hit=>hit.id)).toEqual(['tank','heli']);
  boss.parts.wingL=0;
  expect(planAttack(b,boss,'genesionWing',aim)!.hits[0]!.damage).toBeLessThan(first.hits[0]!.damage);
  boss.parts.wingR=0;
  expect(planAttack(b,boss,'genesionWing',aim)).toBeNull();
  expect(effectiveAffinity(b,boss,'heat','bioArm')).toBe(effectiveAffinity(b,boss,'heat')+25);
  expect(effectiveAffinity(b,boss,'electric','reactor')).toBe(effectiveAffinity(b,boss,'electric')+25);
  expect(effectiveAffinity(b,boss,'beam','chest')).toBe(effectiveAffinity(b,boss,'beam')+25);
});

it('binds a ground unit for its next turn and then grants one turn of immunity',()=>{
  let b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');b.side='enemy';
  const boss=unit({id:'boss',model:'B04',at:[6,8],facing:0},'enemy',1,100);
  const tank=unit({id:'tank',model:'tank',at:[5,11],facing:0},'player',1,100);
  boss.main=true;tank.hp=tank.maxHp=5000;b.units=[boss,tank];
  const aim={at:tank.at,layer:'ground'} as const;
  resolveAttack(b,boss,'genesionBind',planAttack(b,boss,'genesionBind',aim)!);
  b=act(b,command(b,{type:'end'}))!;
  expect(paths(b,b.units[1]!).size).toBe(0);
  b=act(b,command(b,{type:'end'}))!;
  const [enemy,ally]=b.units;
  enemy!.cooldown.genesionBind=0;
  resolveAttack(b,enemy!,'genesionBind',planAttack(b,enemy!,'genesionBind',aim)!);
  expect(ally!.bound?.through).toBeLessThan(ally!.bound!.immuneThrough);
  b=act(b,command(b,{type:'end'}))!;
  expect(paths(b,b.units[1]!).size).toBeGreaterThan(0);
});

it('adopts the Genesion railgun right-front arc and shuts down with the mechanical arm',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const boss=unit({id:'boss',model:'B04',at:[6,8],facing:0},'enemy',1,100);
  const tank=unit({id:'tank',model:'tank',at:[10,4],facing:0},'player',1,100);
  b.units=[boss,tank];
  const aim={at:tank.at,layer:'ground'} as const;
  expect(planAttack(b,boss,'genesionRail',aim)?.origin).toEqual([9,8]);
  expect(planAttack(b,boss,'genesionRail',{at:[8,4],layer:'ground'})).toBeNull();
  boss.parts.mechArm=0;
  expect(planAttack(b,boss,'genesionRail',aim)).toBeNull();
});

it('adapts Adaptotron to the last direct attack and clears adaptation only when EMP succeeds',()=>{
  const b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'tank',at:[4,6],facing:0},'player',1,100);
  const robot=unit({id:'robot',model:'R16',at:[4,3],facing:0},'enemy',1,100);
  robot.hp=robot.maxHp=1000;
  b.units=[source,robot];
  const aim={at:robot.at,layer:'ground'} as const;
  resolveAttack(b,source,'tank',planAttack(b,source,'tank',aim)!);
  expect(robot.robotAdaptation).toEqual({attribute:'shell',until:3});
  expect(effectiveAffinity(b,robot,'shell')).toBe(75);
  expect(effectiveAffinity(b,robot,'gun')).toBe(100);
  expect(applyElectronicStop(b,robot)).toBe(true);
  expect(robot.robotAdaptation).toBeUndefined();
  expect(effectiveAffinity(b,robot,'shell')).toBe(100);
  expect(movement(robot,b.round)).toBe(4);
});

it('switches Chimeragear after two enemy turns and regenerates only in biological mode',()=>{
  let b=createBattle(freshCampaign(),'MVP01','normal');
  b.terrain.fill('plain');
  const source=unit({id:'source',model:'tank',at:[6,10],facing:0},'player',1,100);
  const chimera=unit({id:'chimera',model:'B02',at:[6,4],facing:0},'enemy',1,100);
  chimera.hp=500;chimera.maxHp=1000;
  b.units=[source,chimera];
  for(let i=0;i<4;i++)b=act(b,command(b,{type:'end'}))!;
  expect(b.units[1]!.chimeraMode).toBeUndefined();
  expect(effectiveDefense(b.units[1]!)).toBe(50);
  expect(b.units[1]!.hp).toBe(500);
  b=act(b,command(b,{type:'end'}))!;
  expect(b.units[1]!.chimeraMode).toEqual({biological:true,since:3});
  expect(effectiveDefense(b.units[1]!)).toBe(30);
  expect(b.units[1]!.hp).toBe(550);
});
