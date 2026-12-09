import {expect,it} from 'vitest';
import {effectiveDefense} from '../../src/games/monster-wars/attack';
import {advanceGenesionForm,advanceMissionForty,battleMission,createBattle} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {decode,encode} from '../../src/games/monster-wars/save';

it('tunes M40 Hard stage 2 only for new official sorties; legacy battles and Complete Fusion remain intact',()=>{
  const scenario={mission:'M40',difficulty:'hard'} as const;
  const c=directCampaign(scenario.mission,scenario.difficulty);
  const fresh=createBattle(c,scenario.mission,scenario.difficulty,true);
  const old={...structuredClone(fresh),campaignBalance:2 as const};
  expect(fresh.campaignBalance).toBe(15);
  expect(fresh.units).toEqual(old.units);
  expect(battleMission(fresh)).toEqual(battleMission(old));
  for(const battle of [old,fresh]){
    battle.result='win';
    advanceMissionForty(battle);
    const saved=encode({campaign:{...c,nextBattle:2},battle},'m40-hard-balance',undefined,scenario);
    expect(decode(saved,'official',scenario).payload.battle).toEqual(battle);
  }
  expect(battleMission(fresh)).toEqual(battleMission(old));
  const boss=fresh.units.find(u=>u.model==='B04')!;
  const stock=old.units.find(u=>u.model==='B04')!;
  expect(boss.maxHp).toBe(Math.round(stock.maxHp*0.9));
  expect(boss.atk).toBe(Math.round(stock.atk*0.65));
  expect(boss.partMax).toEqual(stock.partMax);
  expect(boss.partMax.adaptationCore).toBe(1793);
  expect(effectiveDefense(boss,fresh)).toBe(effectiveDefense(boss)-10);
  boss.hp=100;
  advanceGenesionForm(boss,fresh);
  expect(boss.genesionForm).toBe('complete-fusion');
  expect(boss.atk).toBe(stock.atk);
  expect(boss.maxHp).toBe(stock.maxHp);
  expect(effectiveDefense(boss,fresh)).toBe(effectiveDefense(boss));
});
