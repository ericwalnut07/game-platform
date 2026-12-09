import { expect, it } from 'vitest';
import { advanceMissionForty, battleMission, createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { directCampaign, totalXp } from '../../src/games/monster-wars/campaign';
import { decode, encode } from '../../src/games/monster-wars/save';
import { act, command } from '../../src/games/monster-wars/battle';
import { modelFor } from '../../src/games/monster-wars/catalog';
import { formationView } from '../../apps/monster-wars/command-view';

const pose={id:'fighter',model:'heavyFighter',at:[0,0] as [number,number],facing:0 as const};
const stats=(u:ReturnType<typeof unit>)=>[u.maxHp,u.atk];

it('uses the adopted non-linear HP and ATK curve for ordinary player models',()=>{
  expect([1,2,21,31,50].map(l=>stats(unit(pose,'player',l,100)))).toEqual([
    [230,130],[236,133],[389,207],[487,255],[703,365],
  ]);
  const c=directCampaign('M40','inferno');
  const fitted={...c,roster:[{model:'heavyFighter',weapons:[],equipment:['P09']}],merits:{heavyFighter:{kills:5,damage:1920}}};
  expect(stats(unit(pose,'player',50,100,fitted,0))).toEqual([836,375]);
});

it('matches the formation preview and spawned stats in an Inferno M40 stage-2 direct sortie',()=>{
  const trial={mission:'M40',difficulty:'inferno',stage:2} as const;
  const c=directCampaign(trial.mission,trial.difficulty);
  c.levels['戦闘機']=totalXp(50);
  c.roster=[{model:'heavyFighter',weapons:[],equipment:[]},...c.roster.slice(1,2)];
  expect(formationView(c,trial.mission,trial.difficulty,0,undefined,true,trial.stage)).toContain('HP 703 ／ ATK 365 ／ DEF 15');
  const b=createBattle(c,trial.mission,trial.difficulty,true,trial.stage);
  expect(stats(b.units.find(u=>u.model==='heavyFighter')!)).toEqual([703,365]);
  const boss=b.units.find(u=>u.model==='B04')!;
  expect(stats(boss)).toEqual([11705,131]);
  expect(boss.partMax.wingL).toBe(1858);
  expect(boss.hp).toBe(boss.maxHp);
  expect(boss.parts.wingL).toBe(boss.partMax.wingL);
  expect(decode(encode({campaign:{...c,nextBattle:2},battle:b},'growth',undefined,trial),'official',trial).payload.battle?.growthCurve).toBe('B');
});

it('does not mix curves when a saved pre-fix sortie advances to the second stage',()=>{
  const trial={mission:'M40',difficulty:'inferno'} as const;
  const c=directCampaign(trial.mission,trial.difficulty);
  c.roster[0]={model:'heavyFighter',weapons:[],equipment:[]};
  const b=createBattle(c,trial.mission,trial.difficulty,true);
  delete b.growthCurve;
  delete b.campaignBalance;
  const index=b.units.findIndex(u=>u.model==='heavyFighter');
  const active=b.units[index]!;
  b.units[index]={...unit({id:active.id,model:active.model,at:active.at,facing:active.facing},'player',50,100,undefined,undefined,3,'legacy'),hp:270};
  const resumed=decode(encode({campaign:{...c,nextBattle:2},battle:b},'legacy',undefined,trial),'official',trial).payload.battle!;
  expect(stats(resumed.units.find(u=>u.id===active.id)!)).toEqual([568,289]);
  resumed.units=resumed.units.filter(u=>u.id===active.id);
  resumed.result='win';
  advanceMissionForty(resumed);
  expect(stats(resumed.units.find(u=>u.id===active.id)!)).toEqual([568,289]);
  expect(stats(resumed.units.find(u=>u.model==='B04')!)).toEqual([13244,369]);
});

it.each([true,false])('spawns delayed reinforcements on the sortie curve (B=%s)',accelerated=>{
  const trial={mission:'M01',difficulty:'hard'} as const;
  const c=directCampaign(trial.mission,trial.difficulty);
  const b=createBattle(c,trial.mission,trial.difficulty,true);
  if(!accelerated)delete b.growthCurve;
  // Isolate growth-curve behavior from the separate Chapter 1 stat rule.
  delete b.earlyEnemyBoost;
  const wave=battleMission(b).waves[0]!;
  b.round=wave.trigger?.latest??wave.round;
  b.side='enemy';
  const next=act(b,command(b,{type:'end'}))!;
  const unit=next.units.find(u=>u.id===wave.id)!;
  const model=modelFor(wave.model);
  // Hard M01 is enemy Lv6 at 100% difficulty scaling.
  expect(stats(unit)).toEqual([
    Math.floor(model.hp*(accelerated?1155:1150)/1000),
    Math.floor(model.atk*(accelerated?1130:1125)/1000),
  ]);
});

it('applies the enemy level and scale to carrier-launched aircraft',()=>{
  const trial={mission:'M28',difficulty:'inferno'} as const;
  const b=createBattle(directCampaign(trial.mission,trial.difficulty),trial.mission,trial.difficulty,true);
  const carrier=b.units.find(u=>u.model==='R19')!;
  b.units=b.units.filter(u=>u.side==='player'||u===carrier);
  carrier.at=[7,7];
  carrier.facing=1;
  b.side='enemy';
  b.round=2;
  const next=act(b,command(b,{type:'end'}))!;
  const launched=next.units.filter(u=>u.carrierSource===carrier.id);
  expect(launched.map(u=>u.model)).toEqual(['R10','R11']);
  // Inferno M28 is enemy Lv22 at 110% difficulty scaling.
  for(const u of launched){
    const model=modelFor(u.model);
    expect(stats(u)).toEqual([Math.floor(model.hp*38170/20000),Math.floor(model.atk*35860/20000)]);
  }
});
