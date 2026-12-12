import { describe, expect, it } from 'vitest';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { createBattle, playerUnits, unit, type Battle } from '../../src/games/monster-wars/battle-state';
import { freshCampaign, rosterEntryReady, sortieError } from '../../src/games/monster-wars/campaign';
import { models } from '../../src/games/monster-wars/catalog';
import { campaignMissionIds } from '../../src/games/monster-wars/official-campaign';
import { unlockedOfficialContent } from '../../src/games/monster-wars/official-unlocks';
import { timeline } from '../../apps/monster-wars/vfx/timeline';
import { trial, trials } from '../../apps/monster-wars/vfx/trial';
import { weaponEffects } from '../../apps/monster-wars/vfx/weapons';

const connected = [
  'heavyInfantry','armoredCar','rocketArt','longRangeAA','heavyHeli','interceptor','multirole','heavyBomber',
  'mobileSniper','specialSniper','combinedAA','attackDrone','heavyBeamCar','superHeavyArt','mortar','heavyFighter',
  'specialEngineer','combatEngineer','combinedSupport','reconDrone','jamDrone','emJamCar','emCannonCar','lightBomber','precisionBomber','supportDrone',
];

describe('new player model connections', () => {
  it.each(connected)('%s deploys after its legitimate unlock and resolves every fixed weapon with VFX', model => {
    const wins=Object.fromEntries(['normal','hard'].flatMap(d=>
      campaignMissionIds.map(m=>[d+':'+m,1])));
    const open=unlockedOfficialContent(wins);
    expect(open).toContain(model);
    const entry={model,weapons:[],equipment:[]};
    expect(rosterEntryReady(entry)).toBe(true);
    const campaign={...freshCampaign('official'),wins,open,roster:[entry]};
    expect(sortieError(campaign,'M01','normal')).toBe('');
    const battle=createBattle(campaign,'M01','normal');
    expect(playerUnits(battle)[0]?.weapons).toEqual(models[model]!.weapons);
    for(const weapon of models[model]!.weapons){
      expect(weaponEffects[weapon]).toBeDefined();
      const spec=trials.find(t=>t.model===model&&t.weapon===weapon)!;
      expect(spec).toBeDefined();
      const { before, after }=trial(spec);
      const target=after?.units.find(u=>u.id==='demo-target');
      if(weapon==='reconAnalysis')expect(target?.analysis?.['demo-source']).toEqual({bonus:15});
      else expect(after?.events?.some(e=>['damage','heal','supply'].includes(e.kind))).toBe(true);
      if(weapon==='suppressionRound')expect(target?.regenerationSuppressed).toBe(3);
      if(weapon==='droneJam'||weapon==='focusedEmp')expect(target?.electronicStop?.through).toBe(4);
      if(weapon==='wideEmJam')expect(target?.disruptionThrough).toBe(5);
      if(['droneJam','focusedEmp','wideEmJam'].includes(weapon))expect(after?.stats[model]?.effectiveDisruption).toBe(1);
      expect(timeline(before,after!,'normal').effects.length).toBeGreaterThan(0);
    }
  });

  it('earns actual damage taken and applies ranked mitigation from either direction',()=>{
    const shooter=unit({id:'a',model:'K01',at:[3,4],facing:0},'enemy',1,100);
    const target=unit({id:'b',model:'heavyInfantry',at:[3,3],facing:0},'player',1,100);
    const b:Battle={id:1,mission:'MVP01',difficulty:'normal',rules:3,size:9,terrain:Array(81).fill('plain'),
      units:[shooter,target],round:4,side:'enemy',revision:0,spawned:[],stats:{},log:[]};
    const aim={at:target.at,layer:'ground'} as const;
    const raw=planAttack(b,shooter,'claw',aim)!.hits[0]!.damage;
    target.ranks=[0,0,5];
    const reduced=planAttack(b,shooter,'claw',aim)!;
    expect(reduced.hits[0]!.damage).toBeLessThan(raw);
    resolveAttack(b,shooter,'claw',reduced);
    expect(b.stats.heavyInfantry?.damageTaken).toBe(target.maxHp-target.hp);
  });

  it('tracks long-range anti-air damage only from distance six and enforces stationary fire',()=>{
    const source=unit({id:'a',model:'longRangeAA',at:[3,8],facing:0},'player',1,100);
    const target=unit({id:'b',model:'K04',at:[3,1],facing:0},'enemy',1,100);
    target.hp=target.maxHp=2000;
    const b:Battle={id:1,mission:'MVP01',difficulty:'normal',rules:3,size:10,terrain:Array(100).fill('plain'),
      units:[source,target],round:4,side:'player',revision:0,spawned:[],stats:{},log:[]};
    const aim={at:target.at,layer:'air'} as const;
    const raw=planAttack(b,source,'longRangeAAMissile',aim)!;
    source.ranks=[0,0,1];
    const ranked=planAttack(b,source,'longRangeAAMissile',aim)!;
    expect(ranked.hits[0]!.damage).toBeGreaterThan(raw.hits[0]!.damage);
    resolveAttack(b,source,'longRangeAAMissile',ranked);
    expect(b.stats.longRangeAA?.longRangeAir).toBe(2000-target.hp);
    expect(source.move).toBe(false);
    source.usedMovement=true;
    expect(planAttack(b,source,'longRangeAAMissile',aim)).toBeNull();
  });

  it('spends the actual spendable air-supply points for a designated attack and never refills support stock',()=>{
    const drone=unit({id:'a',model:'supportDrone',at:[3,4],facing:0},'player',1,100);
    const fighter=unit({id:'b',model:'interceptor',at:[3,3],facing:0},'player',1,100);
    const allyDrone=unit({id:'s',model:'supportDrone',at:[4,4],facing:0},'player',1,100);
    fighter.weapons.push('W32');
    fighter.capacity.W32=3;
    fighter.ammo.W32=0;
    allyDrone.ammo.droneSupply=0;
    const b:Battle={id:1,mission:'MVP01',difficulty:'normal',rules:3,size:9,terrain:Array(81).fill('plain'),
      units:[drone,fighter,allyDrone],round:4,side:'player',revision:0,spawned:[],stats:{},log:[]};
    const aim={at:fighter.at,layer:'air',ammo:'W32'} as const;
    expect(planAttack(b,drone,'droneSupply',{at:allyDrone.at,layer:'air',ammo:'droneSupply'})).toBeNull();
    const first=planAttack(b,drone,'droneSupply',aim)!;
    expect(first.support?.amount).toBe(1);
    resolveAttack(b,drone,'droneSupply',first);
    expect([drone.ammo.droneSupply,fighter.ammo.W32]).toEqual([3,1]);
    const second=planAttack(b,drone,'droneSupply',aim)!;
    resolveAttack(b,drone,'droneSupply',second);
    expect([drone.ammo.droneSupply,fighter.ammo.W32]).toEqual([1,2]);
    expect(b.stats.supportDrone?.effectiveSupport).toBe(2);
    expect(planAttack(b,drone,'droneSupply',aim)).toBeNull();
  });

  it('keeps unregistered loadout data blocked at sortie',()=>{
    expect(rosterEntryReady({model:'missing-model',weapons:[],equipment:[]})).toBe(false);
    expect(rosterEntryReady({model:'infantry',weapons:['missing-weapon'],equipment:[]})).toBe(false);
  });
});
