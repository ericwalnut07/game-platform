import bossSupportReview from '../../docs/monster-wars/campaign-balance-v53-inferno.json';
import lateDefendersReview from '../../docs/monster-wars/campaign-balance-v52-inferno.json';
import lateRecoveryReview from '../../docs/monster-wars/campaign-balance-v51-inferno.json';
import endgameReview from '../../docs/monster-wars/campaign-balance-v50-inferno.json';
import defenseBossReview from '../../docs/monster-wars/campaign-balance-v49-inferno.json';
import midLateReview from '../../docs/monster-wars/campaign-balance-v48-inferno.json';
import groupedLateReview from '../../docs/monster-wars/campaign-balance-v47-inferno.json';
import advancedReview from '../../docs/monster-wars/campaign-balance-v46-inferno.json';
import lateChapterReview from '../../docs/monster-wars/campaign-balance-v45-inferno.json';
import midChapterReview from '../../docs/monster-wars/campaign-balance-v44-m28-inferno.json';
import m22m23Review from '../../docs/monster-wars/campaign-balance-v43-m22-m23-inferno.json';
import m24Review from '../../docs/monster-wars/campaign-balance-v42-m24-inferno.json';
import m17M19Review from '../../docs/monster-wars/campaign-balance-v41-m17-m19-inferno.json';
import m20Review from '../../docs/monster-wars/campaign-balance-v40-m20-inferno.json';
import m18Review from '../../docs/monster-wars/campaign-balance-v39-m18-inferno.json';
import m16Review from '../../docs/monster-wars/campaign-balance-v38-m16-inferno.json';
import reviewData from '../../docs/monster-wars/campaign-balance-v37-m13-m14-inferno.json';
import m15InfernoLineup from '../../docs/monster-wars/campaign-balance-v36-m15-inferno.json';
import m09M12Lineups from '../../docs/monster-wars/campaign-balance-v35-m09-m12.json';
import m05M08Lineups from '../../docs/monster-wars/campaign-balance-v34-m05-m08.json';
import m04Lineups from '../../docs/monster-wars/campaign-balance-v33-m04.json';
import infernoEscorts from '../../docs/monster-wars/campaign-balance-v32-inferno-escorts.json';
import infernoLineups from '../../docs/monster-wars/campaign-balance-v31-inferno-lineups.json';
import earlyReinforcements from '../../docs/monster-wars/campaign-balance-v29-early-reinforcements.json';
import infernoM21 from '../../docs/monster-wars/campaign-balance-v28.json';
import regroupedM14M20 from '../../docs/monster-wars/campaign-balance-v27.json';
import normalM12M16 from '../../docs/monster-wars/campaign-balance-v26.json';
import regroupedM14Inferno from '../../docs/monster-wars/campaign-balance-v25.json';
import regroupedM18M26M27 from '../../docs/monster-wars/campaign-balance-v24.json';
import regroupedM28Inferno from '../../docs/monster-wars/campaign-balance-v23.json';
import regroupedM30Inferno from '../../docs/monster-wars/campaign-balance-v22.json';
import regroupedM31M32 from '../../docs/monster-wars/campaign-balance-v21.json';
import regroupedM33 from '../../docs/monster-wars/campaign-balance-v20.json';
import regroupedM34 from '../../docs/monster-wars/campaign-balance-v19.json';
import {describe,expect,it} from 'vitest';
import regroupedM36 from '../../docs/monster-wars/campaign-balance-v18.json';
import regroupedM38 from '../../docs/monster-wars/campaign-balance-v17.json';
import confirmedM25 from '../../docs/monster-wars/campaign-balance-v12.json';
import regroupedM30M34 from '../../docs/monster-wars/campaign-balance-v11.json';
import regroupedM18 from '../../docs/monster-wars/campaign-balance-v10.json';
import regroupedLateNormal from '../../docs/monster-wars/campaign-balance-v9.json';
import regroupedM28 from '../../docs/monster-wars/campaign-balance-v8.json';
import regroupedM27 from '../../docs/monster-wars/campaign-balance-v7.json';
import manifest from '../../docs/monster-wars/campaign-balance-v1.json';
import regroupedM21 from '../../docs/monster-wars/campaign-balance-v5.json';
import regrouped from '../../docs/monster-wars/campaign-balance-v4.json';
import grouped from '../../docs/monster-wars/campaign-balance-v3.json';
import finalized from '../../docs/monster-wars/campaign-balance-v2.json';
import {campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {advanceMissionForty,battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {encode,decode} from '../../src/games/monster-wars/save';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';
import {cellsOf,placement} from '../../src/games/monster-wars/grid';
import {missionTerrain} from '../../src/games/monster-wars/missions';

describe('mission-specific campaign balance',()=>{
  it('applies revision 50 only to new M35 Inferno sorties',()=>{
    const [mission,base,initial,waves,limit,counts]=['M35', 2, 11, 8, 26, [8]] as const;
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([50,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(50);
  });
  it('applies revision 53 only to new M32 Inferno sorties',()=>{
    const [mission,base,initial,waves,limit,counts]=['M32', 21, 5, 12, 28, [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]] as const;
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([53,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(53);
  });
  it('applies revision 52 only to new M36 Inferno sorties',()=>{
    const [mission,base,initial,waves,limit,counts]=['M36', 18, 15, 23, 24, [2, 1, 1, 1, 1, 1, 2, 1, 1, 1, 3, 1, 7]] as const;
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([52,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(52);
  });
  it('applies revision 55 to new M37 Inferno sorties only',()=>{
    const scenario={mission:'M37',difficulty:'inferno'} as const;
    const c=directCampaign(scenario.mission,scenario.difficulty);
    const fresh=createBattle(c,scenario.mission,scenario.difficulty,true);
    const past=threeMission(scenario.mission,scenario.difficulty,32), current=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(55);
    expect(current).toEqual({...past,enemies:current.enemies,waves:current.waves});
    expect(current.enemies).toHaveLength(past.enemies.length);
    expect(current.waves).toHaveLength(past.waves.length+2);
    const [lv,scale]=battleEnemyGrowth(past,scenario.difficulty);
    const oldUnits=past.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,scenario.difficulty,scale,true)));
    const old={...fresh,campaignBalance:32 as const,units:[...fresh.units.filter(u=>u.side==='player'),...oldUnits]};
    const prev=oldUnits.find(u=>u.id===past.defenseLine!.target)!;
    const boss=fresh.units.find(u=>u.id===prev.id)!;
    expect(boss).toEqual({...prev,hp:Math.floor(prev.hp*1.2),maxHp:Math.floor(prev.maxHp*1.2)});
    for(const battle of [fresh,old]){
      const data=encode({campaign:{...c,nextBattle:2},battle},'m37-check',undefined,scenario);
      expect(decode(data,'official',scenario).payload.battle).toEqual(battle);
    }
    for(const d of ['normal','hard'] as const)
      expect(createBattle(directCampaign('M37',d),'M37',d,true).campaignBalance).not.toBe(55);
  });

  it('applies revision 51 only to new M38 Inferno sorties',()=>{
    const [mission,base,initial,waves,limit,counts]=['M38', 17, 3, 23, 28, [1, 1, 1, 7, 1, 1, 1, 1, 1, 1, 1, 1, 5]] as const;
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([51,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(51);
  });
  it('applies revision 49 only to new M33 Inferno sorties',()=>{
    const [mission,base,initial,waves,limit,counts]=['M33', 20, 6, 25, 24, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]] as const;
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([49,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(49);
  });
  it('applies revision 49 only to new M31 Inferno sorties',()=>{
    const [mission,base,initial,waves,limit,counts]=['M31', 21, 3, 27, 18, [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]] as const;
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([49,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(49);
  });
  it('applies revision 48 only to new M30 Inferno sorties',()=>{
    const [mission,base,initial,waves,limit,counts]=['M30', 22, 6, 26, 22, [1, 1, 1, 1, 4, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]] as const;
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([48,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(48);
  });
  it('applies revision 47 only to new M27 Inferno sorties',()=>{
    const [mission,base,initial,waves,limit,counts]=['M27', 24, 5, 26, 20, [5, 1, 1, 1, 1, 5, 1, 1, 1, 1, 4, 1, 1, 1, 1]] as const;
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([47,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(47);
  });
  it.each([
    ['M25',2,17,18,20,[9, 9]],
    ['M29',2,19,16,20,[5, 6, 5]]
  ] as const)('preserves the objective and legacy saves for %s Inferno', (mission,base,initial,waves,limit,counts)=>{
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([46,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(46);
  });
  it.each([
    ['M26',24,3,15,26,[1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1]]
  ] as const)('preserves the objective and legacy saves for %s Inferno', (mission,base,initial,waves,limit,counts)=>{
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([45,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(45);
  });
  it.each([
    ['M28',23,7,12,24,[3, 1, 1, 1, 1, 1, 1, 1, 1, 1]]
  ] as const)('preserves the objective and legacy saves for %s Inferno', (mission,base,initial,waves,limit,counts)=>{
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([44,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(44);
  });
  it.each([
    ['M22',2,19,14,18,[6, 4, 4]],
    ['M23',2,17,16,20,[7, 5, 4]]
  ] as const)('preserves the objective and legacy saves for %s Inferno', (mission,base,initial,waves,limit,counts)=>{
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([43,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(43);
  });
  it.each([
    ['M24',2,14,11,22,[7, 4]]
  ] as const)('preserves the objective and legacy saves for %s Inferno', (mission,base,initial,waves,limit,counts)=>{
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([42,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(42);
  });
  it('keeps the M19 Inferno east-side Balest fallback usable if its primary position is occupied',()=>{
    const mission=threeMission('M19','inferno'), wave=mission.waves.find(w=>w.id==='M19-I-W05')!;
    const used=new Set(cellsOf({...wave,hp:1}).map(c=>c.layer+':'+c.at));
    const board={size:mission.size,terrain:missionTerrain(mission),units:[]};
    expect(wave.model).toBe('R05');
    expect(wave.at).toEqual([20,16]);
    expect(placement(board,wave.model,wave,used)).toBe(false);
    expect(wave.alternatives).toHaveLength(3);
    expect(placement(board,wave.model,{...wave,at:wave.alternatives[0]!},used)).toBe(true);
    for(const at of wave.alternatives)expect(placement(board,wave.model,{...wave,at},new Set()),String(at)).toBe(true);
  });
  it.each([
    ['M17',31,20,17,16,[7, 10]],
    ['M19',2,18,20,18,[5, 6, 9]]
  ] as const)('preserves the objective and legacy saves for %s Inferno', (mission,base,initial,waves,limit,counts)=>{
    const difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const old=threeMission(mission,difficulty,base), now=battleMission(fresh);
    expect([fresh.campaignBalance,now.enemies.length,now.waves.length,now.limit]).toEqual([41,initial,waves,limit]);
    expect(now).toEqual({...old,enemies:now.enemies,waves:now.waves});
    const grouped=new Map<string,number>();
    for(const w of now.waves){
      expect(w.trigger?.slots).toContain(w.id);
      const key=w.trigger!.id;grouped.set(key,(grouped.get(key)??0)+1);
    }
    expect([...grouped.values()]).toEqual([...counts]);
    const [lv,scale]=battleEnemyGrowth(old,difficulty);
    const existing={...fresh,campaignBalance:base,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...old.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true))),
    ]};
    for(const b of [fresh,existing]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'inferno-review',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?now:old);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(41);
  });
  it('regroups M18 Inferno with four required reinforcements and preserves existing sorties',()=>{
    const mission='M18',difficulty='inferno',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty), fresh=createBattle(c,mission,difficulty,true);
    const baseline=threeMission(mission,difficulty,24), updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(39);
    expect(updated.enemies).toEqual(baseline.enemies);
    expect([updated.goal,updated.limit,updated.waves.length]).toEqual(['clear',18,31]);
    expect(updated.waves.filter(slot=>slot.id.includes('-extra')).map(slot=>slot.round)).toEqual([2,2,4,4]);
    expect(updated.waves.filter(slot=>slot.id.includes('-extra')).every(slot=>slot.required&&slot.trigger?.slots.includes(slot.id))).toBe(true);
    expect(updated.waves.filter(slot=>/E0[123]$/.test(slot.id)).map(slot=>slot.round)).toEqual([7,7,7]);
    const legacy={...fresh,campaignBalance:24 as const};
    for(const b of [fresh,legacy]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:b},'m18-inferno',undefined,scenario);
      expect(battleMission(decode(saved,'official',scenario).payload.battle!)).toEqual(b===fresh?updated:baseline);
    }
    for(const d of ['normal','hard'] as const)expect(createBattle(directCampaign(mission,d),mission,d,true).campaignBalance).not.toBe(39);
  });
  it('stages newly opened M21 Inferno in groups and retains active save layouts',()=>{
    const scenario={mission:'M21',difficulty:'inferno'} as const;
    const c=directCampaign(scenario.mission,scenario.difficulty);
    const fresh=createBattle(c,scenario.mission,scenario.difficulty,true);
    const original=threeMission('M21','inferno',27),updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(28);
    expect([original.enemies.length+original.waves.length,updated.enemies.length+updated.waves.length]).toEqual([36,32]);
    expect([updated.goal,updated.limit,updated.deployment]).toEqual([original.goal,original.limit,original.deployment]);
    expect(updated.waves.every(w=>w.required)).toBe(true);
    expect(updated.waves.reduce<Record<number,number>>((total,w)=>{
      total[w.round]=(total[w.round]??0)+1;
      return total;
    },{})).toEqual({"2": 2, "3": 8, "4": 3, "5": 3, "6": 4, "9": 5});
    const [lv,scale]=battleEnemyGrowth(original,'inferno');
    const previous={...fresh,campaignBalance:27 as const,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...original.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,'inferno',scale,true))),
    ]};
    for(const state of [previous,fresh]){
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m21-inferno-group',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored.campaignBalance).toBe(state.campaignBalance);
      expect(battleMission(restored)).toEqual(battleMission(state));
    }
  });
  it('preserves the M20 Inferno escort route, force size, and old save layouts',()=>{
    const scenario={mission:'M20',difficulty:'inferno'} as const;
    const c=directCampaign(scenario.mission,scenario.difficulty);
    const fresh=createBattle(c,scenario.mission,scenario.difficulty,true);
    const original=threeMission('M20','inferno',2), updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(40);
    const old27={...fresh,campaignBalance:27 as const};
    expect(battleMission(old27)).toEqual(threeMission('M20','inferno',27));
    expect(updated.waves.find(w=>w.id==='M20-I-W16')?.model).toBe('R05');
    expect(updated.waves.find(w=>w.id==='M20-I-W10')?.priorityFacility).toBe('transport');
    expect([original.enemies.length,original.waves.length,updated.enemies.length,updated.waves.length]).toEqual([15,17,10,22]);
    expect([updated.goal,updated.limit,updated.escort,updated.deployment]).toEqual([original.goal,original.limit,original.escort,original.deployment]);
    expect(updated.waves.reduce<Record<number,number>>((total,w)=>{
      total[w.round]=(total[w.round]??0)+1;
      return total;
    },{})).toEqual({3:4,4:2,5:2,6:5,7:1,9:4,10:4});
    const [lv,scale]=battleEnemyGrowth(original,'inferno');
    const previous={...fresh,campaignBalance:2 as const,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...original.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,'inferno',scale,true))),
    ]};
    for(const state of [previous,old27,fresh]){
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m20-inferno-group',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored.campaignBalance).toBe(state.campaignBalance);
      expect(battleMission(restored)).toEqual(battleMission(state));
    }
  });
  it('groups M14 Hard reinforcements without removing units or changing existing saves',()=>{
    const scenario={mission:'M14',difficulty:'hard'} as const;
    const c=directCampaign(scenario.mission,scenario.difficulty);
    const fresh=createBattle(c,scenario.mission,scenario.difficulty,true);
    const original=threeMission('M14','hard',2), updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(27);
    expect([original.enemies.length,updated.enemies.length,updated.limit]).toEqual([12,5,16]);
    expect(updated.waves.reduce<Record<number,number>>((total,w)=>{
      total[w.round]=(total[w.round]??0)+1;
      return total;
    },{})).toEqual({2:4,3:3,4:3,5:4,6:2});
    expect(updated.waves.every(w=>w.required)).toBe(true);
    const [lv,scale]=battleEnemyGrowth(original,'hard');
    const previous={...fresh,campaignBalance:2 as const,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...original.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,'hard',scale,true))),
    ]};
    for(const state of [previous,fresh]) {
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m14-hard-group',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored.campaignBalance).toBe(state.campaignBalance);
      expect(battleMission(restored)).toEqual(battleMission(state));
    }
  });
  it('moves only the M16 Normal boss toward the main engagement',()=>{
    const original=threeMission('M16','normal',2),updated=threeMission('M16','normal');
    const id='M16-N-E01';
    expect(original.enemies.find(e=>e.id===id)?.at).toEqual([8,4]);
    expect(updated.enemies.find(e=>e.id===id)?.at).toEqual([9,10]);
    expect(updated.enemies.filter(e=>e.id!==id)).toEqual(original.enemies.filter(e=>e.id!==id));
    expect(updated.waves).toEqual(original.waves);
    expect([updated.goal,updated.limit,updated.defeatTargets]).toEqual([original.goal,original.limit,original.defeatTargets]);
    expect(directCampaign('M16','normal').edition).toBe('official');
  });
  it('gives M12 Normal more time to defend the same enemy roster without changing existing saves',()=>{
    const scenario={mission:'M12',difficulty:'normal'} as const;
    const c=directCampaign(scenario.mission,scenario.difficulty);
    const fresh=createBattle(c,scenario.mission,scenario.difficulty,true);
    const original=threeMission('M12','normal',2), updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(26);
    expect([original.enemies.length+original.waves.length,updated.enemies.length+updated.waves.length]).toEqual([18,18]);
    expect([updated.goal,updated.limit,updated.facilities]).toEqual([original.goal,original.limit,original.facilities]);
    expect(updated.waves.reduce<Record<number,number>>((total,w)=>{
      total[w.round]=(total[w.round]??0)+1;
      return total;
    },{})).toEqual({2:2,4:3,5:1,8:6});
    for(const state of [{...fresh,campaignBalance:2 as const},fresh]) {
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m12-defense-group',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored.campaignBalance).toBe(state.campaignBalance);
      expect(battleMission(restored)).toEqual(battleMission(state));
    }
  });
  it('stages M14 Inferno in groups without removing enemies or altering old battle saves',()=>{
    const scenario={mission:'M14',difficulty:'inferno'} as const;
    const c=directCampaign(scenario.mission,scenario.difficulty);
    const fresh=createBattle(c,scenario.mission,scenario.difficulty,true);
    const original=threeMission('M14','inferno',24);
    const rev25={...fresh,campaignBalance:25 as const}, updated=battleMission(rev25);
    expect(fresh.campaignBalance).toBe(37);
    expect([original.enemies.length,updated.enemies.length,updated.limit]).toEqual([11,4,18]);
    expect(updated.waves.reduce<Record<number,number>>((total,w)=>{
      total[w.round]=(total[w.round]??0)+1;
      return total;
    },{})).toEqual({3:3,4:4,7:4,8:4,10:3});
    expect(updated.waves.every(w=>w.required)).toBe(true);
    const [lv,scale]=battleEnemyGrowth(original,'inferno');
    const previous={...fresh,campaignBalance:24 as const,units:[
      ...fresh.units.filter(u=>u.side==='player'),
      ...original.enemies.map(slot=>unit(slot,'enemy',lv,campaignBossScale(slot,'inferno',scale,true))),
    ]};
    for(const state of [previous,rev25,fresh]) {
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m14-inferno-group',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored.campaignBalance).toBe(state.campaignBalance);
      expect(battleMission(restored)).toEqual(battleMission(state));
    }
  });
  it('keeps the M25 Hard final reinforcement grouped and resumes the original layout for active saves',()=>{
    const scenario={mission:'M25',difficulty:'hard'} as const;
    const c=directCampaign(scenario.mission,scenario.difficulty);
    const fresh=createBattle(c,scenario.mission,scenario.difficulty,true);
    const prior={...fresh,campaignBalance:2 as const};
    const original=battleMission(prior),updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(12);
    expect([original.enemies.length+original.waves.length,updated.enemies.length+updated.waves.length]).toEqual([27,26]);
    expect(updated.goal).toBe('clear');
    expect(updated.limit).toBe(18);
    expect(updated.waves.filter(w=>w.round===8).map(w=>w.id)).toEqual(['M25-H-W05','M25-H-W07','M25-H-W08']);
    const finalWave=updated.waves.find(w=>w.id==='M25-H-W05')?.trigger;
    expect(finalWave?.slots).toEqual(['M25-H-W05','M25-H-W07','M25-H-W08']);
    for(const state of [prior,fresh]){
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m25-hard-group',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored.campaignBalance).toBe(state.campaignBalance);
      expect(battleMission(restored)).toEqual(battleMission(state));
    }
  });
  it('keeps goal, deadline, target IDs and all unchanged slots intact in every map',()=>{
    for(const d of ['normal','hard','inferno'] as const){
      for(const id of [...Array.from({length:39},(_,i)=>'M'+String(i+1).padStart(2,'0')),'M40-1','M40-2']){
        const a=threeMission(id,d,false),b=threeMission(id,d);
        const p=({...manifest,...finalized,...grouped,...regrouped,...regroupedM21,...regroupedM27,...regroupedM28,...regroupedLateNormal,...regroupedM18,...regroupedM30M34,...confirmedM25,...regroupedM38,...regroupedM36,...regroupedM34,...regroupedM33,...regroupedM31M32,...regroupedM30Inferno,...regroupedM28Inferno,...regroupedM18M26M27,...regroupedM14Inferno,...normalM12M16,...regroupedM14M20,...infernoM21} as Record<string,{remove:string[];delay:Record<string,number>;retime:Record<string,number>;repose:Record<string,number[]>}>)[d+'/'+id];
        expect([b.goal,b.limit,b.defeatTargets,b.deployment,b.terrain,b.escort,b.facilities]).toEqual([a.goal,a.limit,a.defeatTargets,a.deployment,a.terrain,a.escort,a.facilities]);
        const escorts=d==='inferno'?(id==='M16'?infernoEscorts.initialM16:id==='M37'?[...infernoEscorts.m37.waves.filter(w=>w.id.includes('-extra')),{id:'M37-I-extra11'},{id:'M37-I-extra12'}]:[]):[];
        const next=(m09M12Lineups as Record<string,{additions:{id:string}[];initialAdditions?:{id:string}[];fixedWaveRounds?:Record<string,number>}>)[d+'/'+id]??(d==='inferno'&&id==='M15'?m15InfernoLineup as {additions:{id:string}[];initialAdditions?:{id:string}[];fixedWaveRounds?:Record<string,number>}:undefined);
        const m16=d==='inferno'&&id==='M16'?m16Review:undefined;
        const m18=d==='inferno'&&id==='M18'?m18Review:undefined;
        const m20=d==='inferno'&&id==='M20'?m20Review:undefined;
        const m17m19=d==='inferno'?(m17M19Review as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const m24=d==='inferno'?(m24Review as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const m22m23=d==='inferno'?(m22m23Review as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const midChapter=d==='inferno'?(midChapterReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const lateChapter=d==='inferno'?(lateChapterReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const advanced=d==='inferno'?(advancedReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const groupedLate=d==='inferno'?(groupedLateReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const midLate=d==='inferno'?(midLateReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const defenseBoss=d==='inferno'?(defenseBossReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const lateRecovery=d==='inferno'?(lateRecoveryReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const lateDefenders=d==='inferno'?(lateDefendersReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const bossSupport=d==='inferno'?(bossSupportReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const endgame=d==='inferno'?(endgameReview as Record<string,{additions:{id:string}[];initialAdditions:{id:string}[];placements:Record<string,{at?:number[]}>;windows:Record<string,{round:number}>}>)[id]:undefined;
        const added=[...(bossSupport?.additions??[]),...(bossSupport?.initialAdditions??[]),...(lateDefenders?.additions??[]),...(lateDefenders?.initialAdditions??[]),...(lateRecovery?.additions??[]),...(lateRecovery?.initialAdditions??[]),...(endgame?.additions??[]),...(endgame?.initialAdditions??[]),...(defenseBoss?.additions??[]),...(defenseBoss?.initialAdditions??[]),...(midLate?.additions??[]),...(midLate?.initialAdditions??[]),...(groupedLate?.additions??[]),...(groupedLate?.initialAdditions??[]),...(advanced?.additions??[]),...(advanced?.initialAdditions??[]),...(lateChapter?.additions??[]),...(lateChapter?.initialAdditions??[]),...(lateChapter?.initialAdditions??[]),...(midChapter?.additions??[]),...(midChapter?.initialAdditions??[]),...(m22m23?.additions??[]),...(m22m23?.initialAdditions??[]),...(m24?.additions??[]),...(m24?.initialAdditions??[]),...(m17m19?.additions??[]),...(m17m19?.initialAdditions??[]),...(m18?.additions??[]),...(m16?.additions??[]),...(next?.additions??[]),...(next?.initialAdditions??[]),...((earlyReinforcements as Record<string,{id:string}[]>)[d+'/'+id]??[]),...((m04Lineups as Record<string,{additions:{id:string}[]}>)[d+'/'+id]?.additions??[]),...((m05M08Lineups as Record<string,{additions:{id:string}[]}>)[d+'/'+id]?.additions??[])];
        expect([...b.enemies,...b.waves].map(v=>v.id).sort()).toEqual([...a.enemies,...a.waves,...added,...escorts,...((infernoLineups as Record<string,{additions:{id:string}[]}>)[d+'/'+id]?.additions??[])].map(v=>v.id).filter(id=>!p?.remove.includes(id)).sort());
        for(const w of b.waves){
          expect(w.trigger?.slots).toContain(w.id);
          expect(w.trigger?.latest??Infinity).toBeLessThanOrEqual(b.limit);
        }
        const review=d==='inferno'?(reviewData as Record<string,{windows:Record<string,{round:number}>;placements:Record<string,{at?:number[]}>}>)[id]:undefined;
        for(const [slot,round] of Object.entries({...p?.delay,...p?.retime})){
          const w=b.waves.find(w=>w.id===slot), wave=w?.trigger?.id??'';
          expect(w?.round, d+'/'+id+' '+slot).toBe(bossSupport?.windows[wave]?.round??lateDefenders?.windows[wave]?.round??lateRecovery?.windows[wave]?.round??endgame?.windows[wave]?.round??defenseBoss?.windows[wave]?.round??midLate?.windows[wave]?.round??groupedLate?.windows[wave]?.round??advanced?.windows[wave]?.round??lateChapter?.windows[wave]?.round??midChapter?.windows[wave]?.round??m22m23?.windows[wave]?.round??m24?.windows[wave]?.round??m17m19?.windows[wave]?.round??(m18?.windows as Record<string,{round:number}>|undefined)?.[wave]?.round??(m20?.windows as Record<string,{round:number}>|undefined)?.[wave]?.round??review?.windows[wave]?.round??next?.fixedWaveRounds?.[wave]??round);
        }
        for(const [slot,at] of Object.entries(p?.repose??{}))expect([...b.enemies,...b.waves].find(w=>w.id===slot)?.at).toEqual(bossSupport?.placements[slot]?.at??lateDefenders?.placements[slot]?.at??lateRecovery?.placements[slot]?.at??endgame?.placements[slot]?.at??defenseBoss?.placements[slot]?.at??midLate?.placements[slot]?.at??groupedLate?.placements[slot]?.at??advanced?.placements[slot]?.at??lateChapter?.placements[slot]?.at??midChapter?.placements[slot]?.at??m22m23?.placements[slot]?.at??m24?.placements[slot]?.at??m17m19?.placements[slot]?.at??(m20?.placements as Record<string,{at?:number[]}>|undefined)?.[slot]?.at??review?.placements[slot]?.at??at);

        for(const id of b.defeatTargets??[])expect([...b.enemies,...b.waves].some(u=>u.id===id)).toBe(true);
      }
    }
  });
  it.each([
    ['M14',7,12,{'3':4,'5':4,'8':1}],
    ['M23',11,17,{'2':1,'3':3,'4':2,'5':3,'6':1,'7':4}],
  ] as const)('groups reinforcements on new %s Normal battles only',(id,oldCount,newCount,groupCounts)=>{
    const scenario={mission:id,difficulty:'normal'} as const;
    const c=directCampaign(id,'normal');
    const b=createBattle(c,id,'normal',true);
    expect(b.campaignBalance).toBe(3);
    const count=(m:ReturnType<typeof threeMission>)=>m.enemies.length+m.waves.length;
    const rounds=(m:ReturnType<typeof threeMission>)=>m.waves.reduce<Record<number,number>>((n,w)=>{
      n[w.round]=(n[w.round]??0)+1;
      return n;
    },{});
    const legacy=threeMission(id,'normal',2);
    const fresh=battleMission(b);
    expect(count(legacy)).toBe(oldCount);
    expect(count(fresh)).toBe(newCount);
    expect(rounds(fresh)).toEqual(groupCounts);
    const [lv,s]=battleEnemyGrowth(legacy,'normal');
    const earlier={...b,campaignBalance:2 as const,units:[...b.units.filter(u=>u.side==='player'),...legacy.enemies.map(slot=>
      unit(slot,'enemy',lv,campaignBossScale(slot,'normal',s,true)))]};
    for(const [state,layout] of [[earlier,legacy],[b,fresh]] as const){
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'group-combat',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored).toEqual(state);
      expect(battleMission(restored)).toEqual(layout);
    }
    expect(threeMission(id,'hard',3)).toEqual(threeMission(id,'hard',2));
    expect(threeMission(id,'inferno',3)).toEqual(threeMission(id,'inferno',2));
  });
  it('keeps new Normal M21 at 17 slots but resumes previously started 18-slot battles',()=>{
    const mission='M21',difficulty='normal',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const earlier={...fresh,campaignBalance:2 as const};
    const prior=threeMission(mission,difficulty,2), grouped=battleMission(fresh);
    const v6Save={...fresh,campaignBalance:6 as const},updated=battleMission(v6Save);
    expect(fresh.campaignBalance).toBe(5);
    expect(threeMission(mission,difficulty)).toEqual(grouped);
    expect(updated.enemies).toEqual(prior.enemies);
    expect(prior.enemies.length+prior.waves.length).toBe(16);
    expect(grouped.enemies.length+grouped.waves.length).toBe(17);
    expect(updated.enemies.length+updated.waves.length).toBe(18);
    expect(grouped.waves.some(w=>w.id==='M21-N-E08')).toBe(false);
    expect(updated.waves.find(w=>w.id==='M21-N-E08')).toMatchObject({round:9,at:[3, 4],required:true});
    expect(prior.waves.some(w=>w.id==='M21-N-W06')).toBe(false);
    expect(grouped.waves.filter(w=>w.round===9).map(w=>w.id).sort()).toEqual(['M21-N-E18','M21-N-W01']);
    expect(updated.waves.filter(w=>w.round===11).map(w=>w.id).sort()).toEqual(['M21-N-W03','M21-N-W06']);
    expect(updated.waves.find(w=>w.id==='M21-N-W01')?.at).toEqual([4,4]);
    expect(updated.waves.find(w=>w.id==='M21-N-W06')).toMatchObject({at:[21,5],required:true});
    for(const [state,layout] of [[earlier,prior],[fresh,grouped],[v6Save,updated]] as const){
      const saved=encode({campaign:{...c,nextBattle:2},battle:state},'m21-regroup',undefined,scenario);
      const restored=decode(saved,'official',scenario).payload.battle!;
      expect(restored).toEqual(state);
      expect(battleMission(restored)).toEqual(layout);
    }
    expect(threeMission(mission,'hard')).toEqual(threeMission(mission,'hard',2));
    expect(threeMission(mission,'inferno',27)).toEqual(threeMission(mission,'inferno',2));
  });
  it('uses the 18-slot Normal M27 only on new sorties and preserves earlier saves',()=>{
    const mission='M27',difficulty='normal',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const prior=threeMission(mission,difficulty,2),updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(7);
    expect(threeMission(mission,difficulty)).toEqual(updated);
    expect(prior.enemies.length+prior.waves.length).toBe(13);
    expect(updated.enemies.length).toBe(3);
    expect(updated.waves.length).toBe(15);
    expect(updated.waves.find(w=>w.id==='M27-N-W06')).toMatchObject({round:11,at:[20,14],required:true});
    expect(prior.waves.some(w=>w.id==='M27-N-W01')).toBe(true);
    expect(updated.waves.some(w=>w.id==='M27-N-W01')).toBe(false);
    expect([3,5,7,9,11].map(r=>updated.waves.filter(w=>w.round===r).length)).toEqual([1,3,3,5,3]);
    const [lv,s]=battleEnemyGrowth(prior,difficulty);
    const older={...fresh,campaignBalance:2 as const,units:[...fresh.units.filter(u=>u.side==='player'),...prior.enemies.map(slot=>
      unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,s,true)))]};
    for(const [state,layout] of [[older,prior],[fresh,updated]] as const){
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m27-regroup',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored).toEqual(state);
      expect(battleMission(restored)).toEqual(layout);
    }
    for(const diff of ['hard','inferno'] as const)expect(threeMission(mission,diff,7)).toEqual(threeMission(mission,diff,2));
  });
  it('uses the 16-slot Normal M28 only on new sorties and preserves earlier saves',()=>{
    const mission='M28',difficulty='normal',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const prior=threeMission(mission,difficulty,2),updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(8);
    expect(threeMission(mission,difficulty)).toEqual(updated);
    expect(prior.enemies.length+prior.waves.length).toBe(11);
    expect(updated.enemies.length).toBe(3);
    expect(updated.waves.length).toBe(13);
    expect(updated.waves.find(w=>w.id==='M28-N-E17')).toMatchObject({round:7,at:[21,11],required:true});
    expect(prior.waves.some(w=>w.id==='M28-N-E17')).toBe(false);
    expect([2,4,5,6,7].map(r=>updated.waves.filter(w=>w.round===r).length)).toEqual([2,1,1,6,3]);
    const [lv,s]=battleEnemyGrowth(prior,difficulty);
    const older={...fresh,campaignBalance:2 as const,units:[...fresh.units.filter(u=>u.side==='player'),...prior.enemies.map(slot=>
      unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,s,true)))]};
    for(const [state,layout] of [[older,prior],[fresh,updated]] as const){
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m28-regroup',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored).toEqual(state);
      expect(battleMission(restored)).toEqual(layout);
    }
    expect(threeMission(mission,'hard')).toEqual(threeMission(mission,'hard',2));
    expect(threeMission(mission,'inferno',22)).toEqual(threeMission(mission,'inferno',2));
  });
  it.each([
    {mission:'M31',oldCount:19,newCount:21,round:9,group:4,restored:['E03','E04']},
    {mission:'M33',oldCount:22,newCount:26,round:6,group:6,restored:['E05','E06','E10','E12']},
    {mission:'M36',oldCount:12,newCount:14,round:4,group:3,restored:['E11','E17']}
  ])('updates new Normal $mission sorties without changing in-progress saves',({mission,oldCount,newCount,round,group,restored})=>{
    const difficulty='normal',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const prior=threeMission(mission,difficulty,2),updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(9);
    expect(threeMission(mission,difficulty)).toEqual(updated);
    expect(prior.enemies.length+prior.waves.length).toBe(oldCount);
    expect(updated.enemies.length+updated.waves.length).toBe(newCount);
    expect(updated.enemies).toEqual(prior.enemies);
    expect(updated.facilities).toEqual(prior.facilities);
    expect(updated.waves.filter(w=>w.round===round)).toHaveLength(group);
    for(const slot of restored){
      const id=mission+'-N-'+slot;
      expect(prior.waves.some(w=>w.id===id)).toBe(false);
      expect(updated.waves.find(w=>w.id===id)).toMatchObject({required:mission!=='M31',...(mission==='M31'?{requiredForEarlyWin:true}:{})});
    }
    const legacy={...fresh,campaignBalance:2 as const};
    for(const [state,layout] of [[legacy,prior],[fresh,updated]] as const){
      const decoded=decode(encode({campaign:{...c,nextBattle:2},battle:state},'late-normal-regroup',undefined,scenario),'official',scenario).payload.battle!;
      expect(decoded).toEqual(state);
      expect(battleMission(decoded)).toEqual(layout);
    }
    for(const diff of ['hard','inferno'] as const){
      // M36 has its own new difficulty-specific revision; the Normal patch did not alter revision 9.
      expect(threeMission(mission,diff,9)).toEqual(threeMission(mission,diff,2));
    }
  });
  it('uses the 13-slot M18 only for fresh Normal battles and leaves M22 unchanged',()=>{
    const mission='M18',difficulty='normal',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const prior=threeMission(mission,difficulty,2),updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(10);
    expect(threeMission(mission,difficulty)).toEqual(updated);
    expect(prior.enemies.length+prior.waves.length).toBe(12);
    expect(updated.enemies.length+updated.waves.length).toBe(13);
    expect(updated.enemies).toEqual(prior.enemies);
    expect(updated.waves.filter(w=>w.round===2).map(w=>w.id).sort()).toEqual(['M18-N-E09','M18-N-W01']);
    expect(prior.waves.some(w=>w.id==='M18-N-E09')).toBe(false);
    const legacy={...fresh,campaignBalance:2 as const};
    for(const [state,layout] of [[legacy,prior],[fresh,updated]] as const){
      const decoded=decode(encode({campaign:{...c,nextBattle:2},battle:state},'normal-m18-regroup',undefined,scenario),'official',scenario).payload.battle!;
      expect(decoded).toEqual(state);
      expect(battleMission(decoded)).toEqual(layout);
    }
    for(const diff of ['hard','inferno'] as const)expect(threeMission(mission,diff,10)).toEqual(threeMission(mission,diff,2));
    const unchanged=threeMission('M22',difficulty);
    expect(unchanged.enemies.length+unchanged.waves.length).toBe(19);
    expect(unchanged).toEqual(threeMission('M22',difficulty,2));
  });
  it.each([
    {mission:'M30',before:18,after:20,waves:{E11:5,W02:9}},
    {mission:'M34',before:16,after:16,waves:{W03:13}}
  ])('uses the new Normal $mission waves only for new sorties',({mission,before,after,waves})=>{
    const difficulty='normal',scenario={mission,difficulty} as const;
    const c=directCampaign(mission,difficulty),fresh=createBattle(c,mission,difficulty,true);
    const prior=threeMission(mission,difficulty,2),updated=battleMission(fresh);
    expect(fresh.campaignBalance).toBe(11);
    expect(threeMission(mission,difficulty)).toEqual(updated);
    expect(prior.enemies.length+prior.waves.length).toBe(before);
    expect(updated.enemies.length+updated.waves.length).toBe(after);
    expect(updated.enemies).toEqual(prior.enemies);
    for(const [id,round] of Object.entries(waves)){
      const k=mission+'-N-'+id;
      expect(prior.waves.find(w=>w.id===k)?.round).not.toBe(round);
      expect(updated.waves.find(w=>w.id===k)).toMatchObject({round});
      expect(updated.waves.filter(w=>w.round===round)).toHaveLength(3);
    }
    const legacy={...fresh,campaignBalance:2 as const};
    for(const [state,layout] of [[legacy,prior],[fresh,updated]] as const){
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:state},'m30-m34-regroup',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored).toEqual(state);
      expect(battleMission(restored)).toEqual(layout);
    }
    for(const diff of ['hard','inferno'] as const)expect(threeMission(mission,diff,11)).toEqual(threeMission(mission,diff,2));
    expect(threeMission('M38',difficulty)).toEqual(threeMission('M38',difficulty,2));
  });
  it('uses the encounter slot rather than applying one multiplier to all copies of a boss',()=>{
    const slot=(id:string,model:string)=>({id,model,at:[0,0] as [number,number],facing:0 as const});
    expect(campaignBossScale(slot('M37-I-E01','K26'),'inferno',110,true)).toBe(110);
    expect(campaignBossScale(slot('M39-I-E01','K26'),'inferno',110,true)).toBe(100);
    expect(campaignBossScale(slot('M39-H-E01','K26'),'hard',100,true)).toBe(90);
    expect(campaignBossScale(slot('M39-H-E01','K26'),'hard',100,false)).toBe(100);
    expect(campaignBossScale(slot('M39-I-E04','crystalga'),'inferno',110,true)).toBe(110);
  });
  it.each(['normal','hard','inferno'] as const)('preserves the approved core HP and stage 2 setup (%s)',d=>{
    const c=directCampaign('M40',d);
    const direct=createBattle(c,'M40',d,true,2);
    const [slot]=battleMission(direct).enemies;
    if(!slot)throw Error('missing M40 phase 2 boss');
    const [lv,scale]=battleEnemyGrowth(battleMission(direct),d);
    const baseline=unit(slot,'enemy',lv,campaignBossScale(slot,d,scale,true));
    const coreHp=unit(slot,'enemy',lv,campaignBossScale(slot,d,scale,true),undefined,undefined,3,'B',{evolutionCore:1360}).partMax.evolutionCore;
    const expected={...baseline.partMax,evolutionCore:coreHp,adaptationCore:coreHp};
    expect(coreHp).toBeLessThan(baseline.partMax.evolutionCore!);
    expect(coreHp).toBe({normal:1401,hard:1793,inferno:2526}[d]);
    const first=createBattle(c,'M40',d,true);
    first.result='win';
    advanceMissionForty(first);
    for(const b of [direct,first]){
      const boss=b.units.find(u=>u.model==='B04');
      expect(boss?.parts).toEqual(expected);
      expect(boss?.partMax).toEqual(expected);
      const maxHp=Math.round(baseline.maxHp*(d==='normal'?0.8:0.9));
      const atk=Math.round(baseline.atk*({normal:0.55,hard:0.65,inferno:0.36}[d]));
      expect(boss).toMatchObject({maxHp,hp:maxHp,atk,at:baseline.at,capacity:baseline.capacity});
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
  it.each([['M26','hard',[12,8]],['M32','normal',[7,15]]] as const)(
    'selects the final %s %s layout only for new official battles',(mission,difficulty,expectedAt)=>{
      const scenario={mission,difficulty};
      const campaign=directCampaign(mission,difficulty);
      const fresh=createBattle(campaign,mission,difficulty,true);
      const legacy=threeMission(mission,difficulty,1);
      const older={...fresh,campaignBalance:1 as const};
      const [lv,scale]=battleEnemyGrowth(legacy,difficulty);
      older.units=[...fresh.units.filter(u=>u.side==='player'),...legacy.enemies.map(slot=>
        unit(slot,'enemy',lv,campaignBossScale(slot,difficulty,scale,true)))];
      for(const b of [fresh,older]){
        const saved=encode({campaign:{...campaign,nextBattle:2},battle:b},'encounter-revision',undefined,scenario);
        const restored=decode(saved,'official',scenario).payload.battle!;
        expect(restored).toEqual(b);
        const layout=battleMission(restored);
        expect(layout.enemies.length+layout.waves.length).toBe(mission==='M26'?19:14);
        if(b===older)expect(layout).toEqual(legacy);
        else {
          expect(layout).not.toEqual(legacy);
          if(expectedAt)expect(layout.enemies[0]?.at).toEqual(expectedAt);
        }
      }
    },
  );
  it.each(['normal','hard','inferno'] as const)('keeps revision 1 M40 stage transition core HP (%s)',d=>{
    const started=createBattle(directCampaign('M40',d),'M40',d,true);
    started.campaignBalance=1;
    started.result='win';
    advanceMissionForty(started);
    const map=battleMission(started),slot=map.enemies[0]!;
    const [lv,scale]=battleEnemyGrowth(map,d);
    const old=unit(slot,'enemy',lv,campaignBossScale(slot,d,scale,true));
    expect(started.units.find(u=>u.model==='B04')?.parts.evolutionCore).toBe(d==='hard'?1793:old.parts.evolutionCore);
  });
  it('gives only new sorties the adjusted layout and retains the old layout for in-progress saves',()=>{
    const c=directCampaign('M10','normal');
    const b=createBattle(c,'M10','normal',true);
    const number=(m:ReturnType<typeof battleMission>)=>m.enemies.length+m.waves.length;
    const updated=battleMission(b);
    expect(number(updated)).toBe(12);
    expect(b.campaignBalance).toBe(4);
    expect(updated.enemies.map(e=>e.id)).toContain('M10-N-E10');
    expect(updated.waves.reduce<Record<number,number>>((rounds,w)=>{
      rounds[w.round]=(rounds[w.round]??0)+1;
      return rounds;
    },{})).toEqual({2:2,4:3,7:3});
    const oldMap=threeMission('M10','normal',false);
    const revisedMap=threeMission('M10','normal',2);
    const allies=b.units.filter(u=>u.side==='player');
    const load=(m:typeof updated,adjusted:boolean)=>{
      const [lv,s]=battleEnemyGrowth(m,'normal');
      return [...allies,...m.enemies.map(e=>unit(e,'enemy',lv,campaignBossScale(e,'normal',s,adjusted)))];
    };
    const old={...b,units:load(oldMap,false)};delete old.campaignBalance;
    const revised={...b,campaignBalance:2 as const,units:load(revisedMap,true)};
    expect(number(battleMission(old))).toBe(16);
    expect(number(battleMission(revised))).toBe(11);
    expect(threeMission('M10','hard')).toEqual(threeMission('M10','hard',2));
    expect(threeMission('M10','inferno')).toEqual(threeMission('M10','inferno',2));
    const direct={mission:'M10',difficulty:'normal'} as const;
    for(const candidate of [old,revised,b]){
      const saved=encode({campaign:{...c,nextBattle:2},battle:candidate},'campaign-balance-fixture',undefined,direct);
      const restored=decode(saved,'official',direct).payload.battle!;
      expect(restored.campaignBalance).toBe(candidate.campaignBalance);
      expect(battleMission(restored)).toEqual(candidate===old?oldMap:candidate===revised?revisedMap:updated);
    }
  });
});
