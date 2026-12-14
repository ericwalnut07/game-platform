import { expect, it } from 'vitest';
import { allocate, available, award, campaignMaxLevel, directCampaign, freshCampaign, level, levelUp, levelUpCost, totalXp } from '../../src/games/monster-wars/campaign';
import { battleEnemyGrowth, createBattle, playerUnits } from '../../src/games/monster-wars/battle-state';
import { decode, encode } from '../../src/games/monster-wars/save';
import { officialCost, officialEnemyLevel, officialEnemyScale, officialExp, officialRecommended, threeDifficulties } from '../../src/games/monster-wars/three-difficulty';
import { missionFortyStage } from '../../src/games/monster-wars/mission-forty';
import { missionsView, trainingView } from '../../apps/monster-wars/command-view';

it('keeps Normal and enemy progression fixed while applying the entire adopted EXP and COST schedule',()=>{
  const first={normal:[750,1550,2450,3500,4050],hard:[3600,4320,5130,6120,8280],inferno:[12150,14400,16830,19800,23670]};
  for(const [i,d] of threeDifficulties.entries())for(let n=1;n<=40;n++){
    const lv=1+i*20+Math.floor((i===0?20:19)*(n-1)/39);
    const xp=first[d][Math.floor((n-1)/8)]!;
    expect(officialRecommended(n,d)).toBe(lv);
    expect(officialCost(n,d)).toBe(100+3*lv);
    expect(officialExp(n,d,true)).toBe(xp);
    expect(officialExp(n,d,false)).toBe(Math.floor(xp*[30,40,60][i]!/100));
    expect(officialEnemyLevel(n,d)).toBe(1+i*5+5*Number(d==='inferno')+Math.floor(9*(n-1)/39));
    expect(officialEnemyScale(d)).toBe([80,100,110][i]);
  }
  expect(threeDifficulties.map(d=>Array.from({length:40},(_,i)=>officialExp(i+1,d,true)).reduce((a,b)=>a+b,0)))
    .toEqual([98400,219600,694800]);
  expect(battleEnemyGrowth(missionFortyStage('inferno',2),'inferno')).toEqual([25,110]);
});

it('continues official Lv50 saves, trains to Lv60 without draining excess XP, and reopens the resulting save',()=>{
  const previous=encode({campaign:{...freshCampaign('official'),xp:70000,levels:{'一般歩兵':98000}}},'existing-v2');
  const loaded=decode(JSON.parse(JSON.stringify(previous)),'official').payload.campaign;
  expect(campaignMaxLevel(loaded)).toBe(60);
  expect(level(loaded.levels['一般歩兵']!)).toBe(50);
  expect(trainingView(loaded,'一般歩兵')).toContain('Lv50 → Lv51');
  expect(levelUpCost(loaded,'一般歩兵')).toBe(5600);
  const next=levelUp(loaded,'一般歩兵');
  expect(next.levels['一般歩兵']).toBe(103600);
  expect(level(next.levels['一般歩兵']!)).toBe(51);
  const capped=allocate(next,'一般歩兵',next.xp);
  expect(capped.levels['一般歩兵']).toBe(164020);
  expect(capped.xp).toBe(3980);
  expect(levelUpCost(capped,'一般歩兵')).toBeUndefined();
  expect(levelUp(capped,'一般歩兵')).toBe(capped);
  expect(trainingView(capped,'一般歩兵')).toContain('最大レベル（Lv60）');

  const battle=createBattle(capped,'M01','normal');
  expect(playerUnits(battle).find(u=>u.model==='infantry')).toMatchObject({maxHp:543,atk:133});
  const saved=encode({campaign:{...capped,nextBattle:2},battle},'existing-v2',previous);
  expect(decode(JSON.parse(JSON.stringify(saved)),'official')).toEqual(saved);
  expect(()=>decode(encode({campaign:{...capped,levels:{'一般歩兵':164021}}},'over-cap'),'official')).toThrow();
});

it('uses the recommended Lv60 for new direct sorties while leaving existing battle HP and ATK as saved',()=>{
  const spec={mission:'M40',difficulty:'inferno',stage:2} as const;
  const c=directCampaign(spec.mission,spec.difficulty);
  expect(c.levels['一般歩兵']).toBe(totalXp(60));
  const generate=(lv:number)=>{
    const player={...c,nextBattle:2,levels:{...c.levels,'一般歩兵':totalXp(lv)},roster:[{model:'infantry',weapons:[],equipment:[]}]};
    return {campaign:player,battle:createBattle({...player,nextBattle:1},spec.mission,spec.difficulty,true,spec.stage)};
  };
  const before=generate(50), now=generate(60);
  const resumed=decode(encode(before,'existing-trial',undefined,spec),'official',spec).payload.battle!;
  expect(playerUnits(resumed)[0]).toMatchObject({maxHp:458,atk:112});
  expect(playerUnits(now.battle)[0]).toMatchObject({maxHp:543,atk:133});
  expect(resumed.units.find(u=>u.model==='B04')).toEqual(now.battle.units.find(u=>u.model==='B04'));
});

it('awards new EXP once per battle, retains immediate Hard access, and grants nothing for M40 phase one',()=>{
  const initial=freshCampaign('official');
  const normal=award(initial,'M01','normal',1,{});
  expect(normal.xp).toBe(750);
  expect(available(normal,'M01','hard')).toBe(true);
  expect(available(normal,'M02','normal')).toBe(true);
  expect(available(normal,'M02','hard')).toBe(false);
  expect(missionsView(normal,'M01','hard')).toContain('初回 3600 EXP ／ 再挑戦 1440 EXP');
  const hard=award(normal,'M01','hard',2,{});
  expect(hard.xp-normal.xp).toBe(3600);
  expect(award(hard,'M01','hard',2,{})).toBe(hard);
  expect(award(hard,'M01','hard',3,{}).xp-hard.xp).toBe(1440);

  const wins=Object.fromEntries(Array.from({length:40},(_,i)=>['normal:M'+String(i+1).padStart(2,'0'),1]));
  const inferno={...hard,wins};
  expect(award(inferno,'M40','inferno',4,{},1)).toBe(inferno);
  const first=award(inferno,'M40','inferno',4,{},2);
  expect(first.xp-inferno.xp).toBe(23670);
  expect(award(first,'M40','inferno',5,{},2).xp-first.xp).toBe(14202);
});

it('loads previously credited Hard EXP unchanged and uses the new amount for the next clear only',()=>{
  const initial=freshCampaign('official');
  const previous={...initial,xp:4750,wins:{'normal:M01':1,'hard:M01':1},receipts:{1:750,2:4000},nextBattle:3};
  const saved=encode({campaign:previous},'pre-exp-adjustment');
  const loaded=decode(JSON.parse(JSON.stringify(saved)),'official').payload.campaign;
  expect(loaded).toEqual(previous);
  expect(award(loaded,'M01','hard',2,{})).toBe(loaded);
  expect(award(loaded,'M01','hard',3,{})).toMatchObject({xp:6190,receipts:{1:750,2:4000,3:1440}});
});
