import {describe,expect,it} from 'vitest';
import manifest from '../../docs/monster-wars/campaign-balance-v1.json';
import {campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {advanceMissionForty,battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {encode,decode} from '../../src/games/monster-wars/save';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

describe('mission-specific campaign balance',()=>{
  it('keeps goal, deadline, target IDs and all unchanged slots intact in every map',()=>{
    for(const d of ['normal','hard','inferno'] as const){
      for(const id of [...Array.from({length:39},(_,i)=>'M'+String(i+1).padStart(2,'0')),'M40-1','M40-2']){
        const a=threeMission(id,d,false),b=threeMission(id,d);
        const p=(manifest as Record<string,{remove:string[];delay:Record<string,number>;retime:Record<string,number>;repose:Record<string,number[]>}>)[d+'/'+id];
        expect([b.goal,b.limit,b.defeatTargets,b.deployment,b.terrain,b.escort,b.facilities]).toEqual([a.goal,a.limit,a.defeatTargets,a.deployment,a.terrain,a.escort,a.facilities]);
        expect([...b.enemies,...b.waves].map(v=>v.id).sort()).toEqual([...a.enemies,...a.waves].map(v=>v.id).filter(id=>!p?.remove.includes(id)).sort());
        for(const w of b.waves){
          expect(w.trigger?.slots).toContain(w.id);
          expect(w.trigger?.latest??Infinity).toBeLessThanOrEqual(b.limit);
        }
        for(const [slot,round] of Object.entries({...p?.delay,...p?.retime}))expect(b.waves.find(w=>w.id===slot)?.round, d+'/'+id+' '+slot).toBe(round);
        for(const [slot,at] of Object.entries(p?.repose??{}))expect([...b.enemies,...b.waves].find(w=>w.id===slot)?.at).toEqual(at);

        for(const id of b.defeatTargets??[])expect([...b.enemies,...b.waves].some(u=>u.id===id)).toBe(true);
      }
    }
  });
  it('uses the encounter slot rather than applying one multiplier to all copies of a boss',()=>{
    const slot=(id:string,model:string)=>({id,model,at:[0,0] as [number,number],facing:0 as const});
    expect(campaignBossScale(slot('M37-I-E01','K26'),'inferno',110,true)).toBe(110);
    expect(campaignBossScale(slot('M39-I-E01','K26'),'inferno',110,true)).toBe(100);
    expect(campaignBossScale(slot('M39-H-E01','K26'),'hard',100,true)).toBe(90);
    expect(campaignBossScale(slot('M39-H-E01','K26'),'hard',100,false)).toBe(100);
    expect(campaignBossScale(slot('M39-I-E04','crystalga'),'inferno',110,true)).toBe(110);
  });
  it.each(['normal','hard','inferno'] as const)('changes only the two eligible Hard M40 phase 2 core HP values (%s)',d=>{
    const c=directCampaign('M40',d);
    const direct=createBattle(c,'M40',d,true,2);
    const [slot]=battleMission(direct).enemies;
    if(!slot)throw Error('missing M40 phase 2 boss');
    const [lv,scale]=battleEnemyGrowth(battleMission(direct),d);
    const baseline=unit(slot,'enemy',lv,campaignBossScale(slot,d,scale,true));
    const expected=d==='hard'?{...baseline.partMax,evolutionCore:1793,adaptationCore:1793}:baseline.partMax;
    const first=createBattle(c,'M40',d,true);
    first.result='win';
    advanceMissionForty(first);
    for(const b of [direct,first]){
      const boss=b.units.find(u=>u.model==='B04');
      expect(boss?.parts).toEqual(expected);
      expect(boss?.partMax).toEqual(expected);
      expect(boss).toMatchObject({maxHp:baseline.maxHp,hp:baseline.hp,atk:baseline.atk,at:baseline.at,capacity:baseline.capacity});
    }
  });
  it('does not recalculate deployed core HP when resuming a previously saved Hard phase 2',()=>{
    const c=directCampaign('M40','hard');
    const scenario={mission:'M40',difficulty:'hard',stage:2} as const;
    const battle=createBattle(c,'M40','hard',true,2);
    const boss=battle.units.find(u=>u.model==='B04')!;
    const [lv,scale]=battleEnemyGrowth(battleMission(battle),'hard');
    const slot=battleMission(battle).enemies[0]!;
    const old=unit(slot,'enemy',lv,campaignBossScale(slot,'hard',scale,true));
    boss.partMax=old.partMax;
    boss.parts={...old.parts,evolutionCore:old.parts.evolutionCore!-100};
    const saved=encode({campaign:{...c,nextBattle:2},battle},'core-resume',undefined,scenario);
    expect(decode(saved,'official',scenario).payload.battle?.units.find(u=>u.model==='B04')).toEqual(boss);
    const first=createBattle(c,'M40','hard',true);
    delete first.campaignBalance;
    first.result='win';
    advanceMissionForty(first);
    expect(first.units.find(u=>u.model==='B04')?.parts.evolutionCore).toBe(
      unit(slot,'enemy',lv,scale).parts.evolutionCore,
    );
  });
  it('gives only new sorties the adjusted layout and retains the old layout for in-progress saves',()=>{
    const c=directCampaign('M10','normal');
    const b=createBattle(c,'M10','normal',true);
    const number=(m:ReturnType<typeof battleMission>)=>m.enemies.length+m.waves.length;
    expect(number(battleMission(b))).toBe(11);
    expect(b.campaignBalance).toBe(1);
    const old={...b};delete old.campaignBalance;
    expect(number(battleMission(old))).toBe(16);
    const direct={mission:'M10',difficulty:'normal'} as const;
    for(const candidate of [old,b]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:candidate},'campaign-balance-fixture',undefined,direct);
      const restored=decode(saved,'official',direct).payload.battle!;
      expect(restored.campaignBalance).toBe(candidate.campaignBalance);
      expect(number(battleMission(restored))).toBe(candidate===old?16:11);
    }
  });
});
