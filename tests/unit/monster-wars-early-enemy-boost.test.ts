import {describe,expect,it} from 'vitest';
import { act, command } from '../../src/games/monster-wars/battle';
import { battleEnemyGrowth, battleMission, campaignEnemy, createBattle, type Battle } from '../../src/games/monster-wars/battle-state';
import { effectiveDefense } from '../../src/games/monster-wars/attack';
import { directCampaign } from '../../src/games/monster-wars/campaign';
import { earlyEnemyBoostFactors } from '../../src/games/monster-wars/campaign-balance';
import { decode,encode } from '../../src/games/monster-wars/save';

const firstChapter=Array.from({length:8},(_,i)=>'M0'+(i+1));
describe('the confirmed Chapter 1 enemy increase',()=>{
  for(const d of ['hard','inferno'] as const)it(d+' raises initial enemies and eligible reinforcement construction on every Chapter 1 map',()=>{
    for(const id of firstChapter){
      const b=createBattle(directCampaign(id,d),id,d,true),m=battleMission(b);
      const [level,scale]=battleEnemyGrowth(m,d,b.rules);
      expect(b.earlyEnemyBoost,id).toBe(1);
      for(const p of [...m.enemies,...m.waves]){
        const prev=campaignEnemy(p,level,d,scale,b.campaignBalance);
        const next=b.units.find(u=>u.id===p.id)??campaignEnemy(p,level,d,scale,b.campaignBalance,'B',3,b.earlyEnemyBoost);
        const boosted=!!earlyEnemyBoostFactors(p.model,1);
        expect([next.maxHp,next.hp,next.atk],p.id).toEqual(boosted?
          [Math.floor(prev.maxHp*130/100),Math.floor(prev.maxHp*130/100),Math.floor(prev.atk*115/100)]:
          [prev.maxHp,prev.hp,prev.atk]);
        expect(effectiveDefense(next,b)).toBe(effectiveDefense(prev,b));
        expect(next.partMax).toEqual(prev.partMax);
      }
    }
  });
  it('leaves Normal, Chapter 2 and boss-specific stat rules untouched',()=>{
    for(const [id,d] of [['M01','normal'],['M08','normal'],['M09','hard'],['M09','inferno'],['M15','inferno'],['M40','hard']] as const){
      const b=createBattle(directCampaign(id,d),id,d,true);
      expect(b.earlyEnemyBoost).toBeUndefined();
    }
    expect(earlyEnemyBoostFactors('K21',1)).toBeUndefined();
    expect(earlyEnemyBoostFactors('B04',1)).toBeUndefined();
  });
  for(const difficulty of ['hard','inferno'] as const)it(difficulty+' uses the saved rule for actual arrivals without retroactively buffing resumed old battles',()=>{
    const mission='M01',scenario={mission,difficulty},c=directCampaign(mission,difficulty);
    const fresh=createBattle(c,mission,difficulty,true),m=battleMission(fresh);
    const [level,scale]=battleEnemyGrowth(m,difficulty,fresh.rules);
    const old=structuredClone(fresh);
    delete old.earlyEnemyBoost;
    old.units=old.units.map(u=>u.side==='enemy'?campaignEnemy(u,level,difficulty,scale,old.campaignBalance):u);
    const arrived=(state:Battle)=>{
      const saved=encode({campaign:{...c,nextBattle:state.id+1},battle:state},'ch1',undefined,scenario);
      let b=decode(JSON.parse(JSON.stringify(saved)),'official',scenario).payload.battle!;
      for(let i=0;i<2*m.limit&&!b.result&&!b.spawned.length;i++){
        const next=act(b,command(b,{type:'end'}));
        expect(next).not.toBeNull();
        b=next!;
      }
      expect(b.spawned.length).toBeGreaterThan(0);
      return b;
    };
    const before=arrived(old),after=arrived(fresh);
    expect(before.earlyEnemyBoost).toBeUndefined();
    expect(after.earlyEnemyBoost).toBe(1);
    expect(after.spawned).toEqual(before.spawned);
    for(const id of before.spawned){
      const a=before.units.find(u=>u.id===id)!,b=after.units.find(u=>u.id===id)!;
      expect([b.at,b.maxHp,b.atk]).toEqual([a.at,Math.floor(a.maxHp*130/100),Math.floor(a.atk*115/100)]);
    }
  });
});
