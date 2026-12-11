import {expect,it} from 'vitest';
import {fusionBodyDamageFactor} from '../../src/games/monster-wars/boss-balance';
import {effectiveDefense} from '../../src/games/monster-wars/attack';
import {campaignBalanceVersionFor,campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {advanceGenesionForm,advanceMissionForty,battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {decode,encode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

it('applies the Inferno tuning only to the three M39 boss slots in a new sortie',()=>{
  const scenario={mission:'M39',difficulty:'inferno'} as const;
  const {mission,difficulty}=scenario;
  const c=directCampaign(mission,difficulty),b=createBattle(c,mission,difficulty,true);
  const layout=threeMission(mission,difficulty,2);
  expect(b.campaignBalance).toBe(16);
  expect(battleMission(b)).toEqual(layout);
  const [lv,scale]=battleEnemyGrowth(layout,difficulty);
  const base=layout.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true)));
  const factors=new Map([
    ['M39-I-E01',[0.6,1-58/100,12]],['M39-I-E02',[0.5,1-70/100,15]],['M39-I-E03',[1-48/100,0.4,14]],
  ]);
  expect(base.filter(u=>factors.has(u.id))).toHaveLength(3);
  const old={...b,campaignBalance:2 as const,units:[...base,...b.units.filter(u=>u.side==='player')]};
  for(const u of base){
    const tuned=b.units.find(v=>v.id===u.id)!;
    const conf=factors.get(u.id);
    if(!conf){expect(tuned).toEqual(u);continue;}
    const hp=Math.floor(u.maxHp*conf[0]!);
    expect(tuned).toEqual({...u,hp,maxHp:hp,atk:Math.floor(u.atk*conf[1]!)});
    expect(effectiveDefense(tuned,b)).toBe(Math.max(0,effectiveDefense(u)-conf[2]!));
    expect(effectiveDefense(tuned,old)).toBe(effectiveDefense(u));
  }
  for(const battle of [b,old])
    expect(decode(encode({campaign:{...c,nextBattle:2},battle},'m39-inferno',undefined,scenario),'official',scenario).payload.battle).toEqual(battle);
  expect(campaignBalanceVersionFor(mission,'normal')).toBe(14);
  expect(campaignBalanceVersionFor(mission,'hard')).toBe(15);
  expect(campaignBalanceVersionFor('M38',difficulty)).not.toBe(16);
});

it('inherits M40 Inferno stage 2 tuning only on a new sortie and restores Complete Fusion',()=>{
  const scenario={mission:'M40',difficulty:'inferno'} as const;
  const c=directCampaign(scenario.mission,scenario.difficulty),b=createBattle(c,scenario.mission,scenario.difficulty,true);
  const old={...structuredClone(b),campaignBalance:2 as const};
  const previous={...structuredClone(b),campaignBalance:16 as const};
  expect(b.campaignBalance).toBe(54);
  expect(b.units).toEqual(old.units);
  expect(battleMission(b)).toEqual(battleMission(old));
  for(const battle of [b,old,previous]){
    battle.result='win';advanceMissionForty(battle);
    expect(decode(encode({campaign:{...c,nextBattle:2},battle},'m40-inferno',undefined,scenario),'official',scenario).payload.battle).toEqual(battle);
  }
  expect(battleMission(b)).toEqual(battleMission(old));
  const boss=b.units.find(u=>u.model==='B04')!,base=old.units.find(u=>u.model==='B04')!;
  expect(boss.maxHp).toBe(Math.round(base.maxHp*0.9));
  expect(boss.atk).toBe(Math.round(base.atk*0.36));
  expect(boss.partMax).toEqual(base.partMax);
  expect(boss.partMax.evolutionCore).toBe(2526);
  expect(effectiveDefense(boss,b)).toBe(effectiveDefense(boss)-10);
  const weakened=structuredClone(boss);
  weakened.hp=100;weakened.parts.evolutionCore=0;weakened.parts.adaptationCore=0;
  advanceGenesionForm(weakened,b);
  expect(weakened.genesionForm).toBe('fusion-collapse');
  expect(weakened.atk).toBe(boss.atk);
  boss.hp=100;advanceGenesionForm(boss,b);
  expect(boss.genesionForm).toBe('complete-fusion');
  expect(boss.maxHp).toBe(base.maxHp);
  expect(boss.hp).toBe(Math.ceil(boss.maxHp*.55));
  const previousBoss=previous.units.find(u=>u.model==='B04')!;
  previousBoss.hp=100;advanceGenesionForm(previousBoss,previous);
  expect(previousBoss.hp).toBe(Math.ceil(100*previousBoss.maxHp/(Math.round(base.maxHp*.9))));
  expect(fusionBodyDamageFactor(b,boss)).toBe(.55);
  expect(fusionBodyDamageFactor(b,boss,'adaptationCore')).toBe(1);
  expect(fusionBodyDamageFactor(b,weakened)).toBe(1);
  expect(fusionBodyDamageFactor(previous,previousBoss)).toBe(1);
  for(const difficulty of ['normal','hard'] as const)
    expect(fusionBodyDamageFactor({...b,difficulty},boss)).toBe(1);
  for(const core of ['evolutionCore','adaptationCore']){
    const partial={...structuredClone(weakened),genesionForm:'bio-dominant' as const};
    partial.parts[core]=1;partial.hp=100;advanceGenesionForm(partial,b);
    expect(partial.genesionForm).toBe(core==='evolutionCore'?'bio-rampage':'mechanical-rampage');
    expect(partial.hp).toBe(100);
    expect(fusionBodyDamageFactor(b,partial)).toBe(1);
  }
  expect(boss.atk).toBe(base.atk);
  expect(effectiveDefense(boss,b)).toBe(effectiveDefense(boss));
});
