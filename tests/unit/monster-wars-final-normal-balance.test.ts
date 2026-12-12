import {describe,expect,it} from 'vitest';
import {effectiveDefense} from '../../src/games/monster-wars/attack';
import {act,command} from '../../src/games/monster-wars/battle';
import {advanceGenesionForm,advanceMissionForty,battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {campaignBalanceVersionFor,campaignEnemyStats} from '../../src/games/monster-wars/campaign-balance';
import {decode,encode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

describe('revision 14: M39 and M40 Normal',()=>{
  it('applies M39 tuning to the initial boss and both reinforcement bosses without changing layout or timing',()=>{
    const mission='M39',difficulty='normal';
    const c=directCampaign(mission,difficulty);
    let b=createBattle(c,mission,difficulty,true);
    const m=threeMission(mission,difficulty,2);
    expect(battleMission(b)).toEqual(m);
    expect(b.campaignBalance).toBe(14);
    expect(m.limit).toBe(40);
    const [lv,scale]=battleEnemyGrowth(m,difficulty);
    let old={...structuredClone(b),campaignBalance:2 as const};
    for(const [i,hpFactor,atkFactor] of [[1,0.6,0.5],[2,0.55,0.6],[3,0.6,0.6]] as const){
      const id='M39-N-E0'+i;
      const p=[...m.enemies,...m.waves].find(u=>u.id===id)!;
      if(i>1){
        const wave=m.waves.find(w=>w.id===id)!;
        const round=wave.trigger?.latest??wave.round;
        b=act({...b,round,side:'enemy'},command(b,{type:'end'}))!;
        old={...act({...old,round,side:'enemy'},command(old,{type:'end'}))!,campaignBalance:2};
        expect(b.spawned).toContain(id);
        expect(old.spawned).toContain(id);
      }
      const base=unit(p,'enemy',lv,scale);
      const boss=b.units.find(u=>u.id===id)!;
      expect(boss.maxHp).toBe(Math.floor(base.maxHp*hpFactor));
      expect(boss.atk).toBe(Math.floor(base.atk*atkFactor));
      expect(boss.partMax).toEqual(base.partMax);
      expect(effectiveDefense(boss,b)).toBe(Math.max(0,effectiveDefense(boss)-10));
      if(i>1)expect(old.units.find(u=>u.id===id)?.maxHp).toBe(base.maxHp);
      expect(campaignEnemyStats(boss,difficulty,2)).toBeUndefined();
    }
    for(const difficulty of ['hard','inferno'])for(const mission of ['M39','M40'])
      expect(campaignBalanceVersionFor(mission,difficulty)).not.toBe(14);
  });

  it('keeps M40 stage 1, core HP, and prior saves intact; restores complete-fusion stats only on entry',()=>{
    const scenario={mission:'M40',difficulty:'normal'} as const;
    const c=directCampaign(scenario.mission,scenario.difficulty);
    const b=createBattle(c,scenario.mission,scenario.difficulty,true);
    const old={...structuredClone(b),campaignBalance:2 as const};
    expect(battleMission(b)).toEqual(battleMission(old));
    expect(old.units).toEqual(b.units);
    for(const battle of [b,old]){
      battle.result='win';
      advanceMissionForty(battle);
      expect(battle.stage).toBe(2);
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle},'m40-normal',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored).toEqual(battle);
    }
    const base=old.units.find(u=>u.model==='B04')!;
    const boss=b.units.find(u=>u.model==='B04')!;
    expect(boss.maxHp).toBe(Math.round(base.maxHp*0.8));
    expect(boss.atk).toBe(Math.round(base.atk*0.55));
    expect(boss.partMax).toEqual(base.partMax);
    expect(boss.partMax.evolutionCore).toBe(1401);
    expect(effectiveDefense(boss,b)).toBe(effectiveDefense(boss)-15);
    const collapse=structuredClone(boss);
    collapse.hp=1000;collapse.parts.evolutionCore=0;collapse.parts.adaptationCore=0;
    advanceGenesionForm(collapse,b);
    expect(collapse.genesionForm).toBe('fusion-collapse');
    expect(collapse.maxHp).toBe(boss.maxHp);
    expect(collapse.atk).toBe(boss.atk);
    const share=1000/boss.maxHp;
    boss.hp=1000;
    advanceGenesionForm(boss,b);
    expect(boss.genesionForm).toBe('complete-fusion');
    expect(boss.maxHp).toBe(base.maxHp);
    expect(boss.hp).toBe(Math.ceil(base.maxHp*share));
    expect(boss.atk).toBe(base.atk);
    expect(effectiveDefense(boss,b)).toBe(effectiveDefense(boss));
  });
});
