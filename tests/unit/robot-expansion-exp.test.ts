import { expect, it } from "vitest";
import rules from "../../docs/design/robot-tactics/rules.json";
import gear from "../../docs/design/robot-tactics/hardest-first-clear-equipment.json";
import parts from "../../docs/design/robot-tactics/basic-parts.json";
import addons from "../../docs/design/robot-tactics/addons.json";
import { getRobotExpansionExpRewards, getRobotExpansionFirstClearEquipment } from "../../src/games/robot-tactics/expansionRewards";
import { applyRobotExpansionOutcome, applyRobotOfflineOutcome, applyRobotSharedPartLevels, createRobotOfflineProgress, validateRobotOfflineProgress, type RobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { getRobotCoreUpgradeExp, getRobotPartUpgradeExp, ROBOT_PRICED_CORE_LEVEL_MAX, ROBOT_PRICED_PART_LEVEL_MAX } from "../../src/games/robot-tactics/growth";
import { applyRobotCustomization, previewRobotCustomization } from "../../src/games/robot-tactics/customization";
import { createRobotOfflineSave, decodeRobotOfflineSave, RobotOfflineSession, type RobotOfflineStorage } from "../../src/games/robot-tactics/offlineSession";
import { offlineExpansionFixtureProgress, offlineExpansionFixtureRuntime } from "../robot-tactics/offlineExpansionFixture";
import { robotResultRewardBreakdown } from "../../src/client/games/robot-tactics/RobotResultRewards";
const won = { result: "won", endedRound: 3, subobjectiveAchieved: false } as const;
const lost = { result: "lost", endedRound: 3, subobjectiveAchieved: false } as const;
class Storage implements RobotOfflineStorage {
  raw: string | null = null; fail = false;
  async read() { return this.raw; }
  async replace(expected: string | null, next: string) { if (this.fail) throw new Error("disk-full"); if (expected !== this.raw) throw new Error("stale"); this.raw = next; }
}

it.each(["hardest", "inferno"] as const)("all 30 %s first/repeat awards, totals, gear and no subobjective/difficulty stacking", difficulty => {
  let progress = offlineExpansionFixtureProgress(); const initialExp = progress.exp; let total = 0;
  for(let missionNumber = 1; missionNumber <= 30; missionNumber++) {
    const key = { difficulty, missionNumber }, exp = getRobotExpansionExpRewards(key);
    const first = difficulty === "hardest" ? Math.round(1625 + 62.5 * (missionNumber - 1)) : 2600 + 85 * (missionNumber - 1);
    const repeat = difficulty === "hardest" ? 350 + 15 * (missionNumber - 1) : 750 + 25 * (missionNumber - 1);
    expect(exp).toEqual({firstClearExp:first,repeatClearExp:repeat}); total += first;
    const before = JSON.stringify(progress), failed = applyRobotExpansionOutcome(progress,key,lost);
    expect(failed.progress).toBe(progress); expect(failed.expGained).toBe(0);
    const result = applyRobotExpansionOutcome(progress,key,won);
    expect(result.expGained).toBe(first); expect(result.progress.exp).toBe(progress.exp + first);
    expect(JSON.stringify(progress)).toBe(before); expect(result.progress.cleared).toEqual(progress.cleared);
    expect(result.progress.subobjectives).toEqual(progress.subobjectives);
    expect(result.equipmentUnlocked).toEqual(getRobotExpansionFirstClearEquipment(key));
    const again = applyRobotExpansionOutcome(result.progress,key,won);
    expect(again.expGained).toBe(repeat); expect(again.equipmentUnlocked).toEqual([]);
    expect(again.progress.expansionCleared).toEqual(result.progress.expansionCleared);
    expect(()=>applyRobotExpansionOutcome(result.progress,key,{...won,subobjectiveAchieved:true})).toThrow();
    progress=result.progress;
  }
  expect(total).toBe(difficulty === "hardest" ? 75945 : 114975);
  expect(progress.exp).toBe(initialExp + total);
});

it("matches the named reward checkpoints including positive .5 rounding",()=>{
  const rows=[[1,1625,350,2600,750],[5,1875,410,2940,850],[10,2188,485,3365,975],[15,2500,560,3790,1100],[20,2813,635,4215,1225],[25,3125,710,4640,1350],[30,3438,785,5065,1475]];
  for(const [missionNumber,hf,hr,inf,inr] of rows) {
    expect(getRobotExpansionExpRewards({missionNumber:missionNumber!,difficulty:"hardest"})).toEqual({firstClearExp:hf,repeatClearExp:hr});
    expect(getRobotExpansionExpRewards({missionNumber:missionNumber!,difficulty:"inferno"})).toEqual({firstClearExp:inf,repeatClearExp:inr});
  }
  for(const missionNumber of [0,31,1.5,NaN,Infinity]) expect(()=>getRobotExpansionExpRewards({missionNumber,difficulty:"hardest"})).toThrow();
});

it("retains exactly the adopted 42 Hardest equipment rewards and no Inferno equipment rewards",()=>{
  const ids=Object.values(gear).flat(); expect(new Set(ids).size).toBe(42);
  expect(ids.filter(id=>parts.parts.some(p=>p.id===id&&p.slot==="weapon"))).toHaveLength(12);
  expect(ids.filter(id=>parts.parts.some(p=>p.id===id&&p.slot!=="weapon"))).toHaveLength(10);
  expect(ids.filter(id=>addons.parts.some(p=>p.id===id))).toHaveLength(20);
  for(let m=1;m<=30;m++) {
    const expected=Object.values(gear)[m-1]!;
    expect(expected.length).toBeLessThanOrEqual(2);
    expect(getRobotExpansionFirstClearEquipment({missionNumber:m,difficulty:"hardest"})).toEqual(expected);
    expect(getRobotExpansionFirstClearEquipment({missionNumber:m,difficulty:"inferno"})).toEqual([]);
  }
});

it("prices every new upgrade step, sums intervals and preserves both original ranges",()=>{
  expect([ROBOT_PRICED_CORE_LEVEL_MAX,ROBOT_PRICED_PART_LEVEL_MAX]).toEqual([100,20]);
  for(let n=41;n<100;n++) expect(getRobotCoreUpgradeExp(n,n+1)).toBe(360+5*(n-40));
  for(let n=10;n<20;n++) expect(getRobotPartUpgradeExp(n,n+1)).toBe(520+55*(n-10));
  expect(getRobotCoreUpgradeExp(1,100)).toBe(rules.progression.cores.totalExpPerCore); expect(getRobotPartUpgradeExp(1,20)).toBe(rules.progression.equipment.basicLevels.totalExp);
  expect(getRobotCoreUpgradeExp(41,100)).toBe(30090); expect(getRobotPartUpgradeExp(10,20)).toBe(7675);
  expect(getRobotCoreUpgradeExp(1,41)).toBe(10135); expect(getRobotPartUpgradeExp(1,10)).toBe(2450);
  expect(getRobotCoreUpgradeExp(40,43)).toBe(rules.progression.cores.upgradeExpByLevel[39]!+365+370);
  expect(getRobotPartUpgradeExp(9,12)).toBe(rules.progression.equipment.basicLevels.expCosts[8]!+520+575);
  expect(getRobotCoreUpgradeExp(100,100)).toBe(0); expect(getRobotPartUpgradeExp(20,20)).toBe(0);
  for(const [from,to] of [[0,1],[41,101],[50,49],[41.5,42],[41,Infinity]]) expect(()=>getRobotCoreUpgradeExp(from!,to!)).toThrow();
  for(const [from,to] of [[0,1],[10,21],[15,14],[10.5,11]]) expect(()=>getRobotPartUpgradeExp(from!,to!)).toThrow();
});

it("sequential core upgrades consume exactly 30090, restrict insufficient EXP and stop at Lv100",()=>{
  const p=createRobotOfflineProgress();let progress: RobotOfflineProgress={...p,exp:30090,party:p.party.map(c=>({...c,coreLevel:41}))};
  const change={kind:"core-upgrade",coreId:"core-a"} as const;
  const short={...progress,exp:364};expect(previewRobotCustomization(short,change)).toMatchObject({expCost:365,canApply:false});expect(()=>applyRobotCustomization(short,change)).toThrow("EXP");expect(short.exp).toBe(364);
  for(let n=41;n<100;n++)progress=applyRobotCustomization(progress,change);
  expect(progress.exp).toBe(0);expect(progress.party.map(c=>c.coreLevel)).toEqual([100,41,41]);
  expect(previewRobotCustomization(progress,change)).toMatchObject({expCost:0,canApply:false,reasons:["最大Lvです。"]});
  expect(()=>applyRobotCustomization(progress,change)).toThrow("最大Lv");
});

it.each(["light-blade","standard-engine","standard-armor","standard-control","general-support"])("shared weapon/basic %s upgrades consume exactly 7675 and stop at Lv20",partId=>{
  const p=createRobotOfflineProgress(), partLevels={...p.partLevels,[partId]:10};
  let progress=validateRobotOfflineProgress({...p,exp:7675,partLevels,party:applyRobotSharedPartLevels(p.party.map(c=>({...c,coreLevel:41})),partLevels)});
  const change={kind:"part-upgrade",coreId:"core-a",partId} as const;
  expect(previewRobotCustomization({...progress,exp:519},change)).toMatchObject({expCost:520,canApply:false});
  expect(()=>applyRobotCustomization({...progress,exp:519},change)).toThrow("EXP");
  for(let n=10;n<20;n++)progress=applyRobotCustomization(progress,change);
  expect(progress.exp).toBe(0);expect(progress.partLevels[partId]).toBe(20);
  expect(progress.party.flatMap(c=>Object.values(c.basic).filter(p=>p.partId===partId).map(p=>p.level))).toEqual([20,20,20]);
  expect(previewRobotCustomization(progress,change)).toMatchObject({canApply:false,reasons:["最大Lvです。"]});
  expect(()=>applyRobotCustomization(progress,change)).toThrow("最大Lv");
  expect(()=>applyRobotCustomization(progress,{...change,partId:"friendly-ai-boost"})).toThrow();
});

it("a legacy zero-EXP clear receipt loads unchanged and receives only repeat EXP on the next clear",async()=>{
  const key={missionNumber:1,difficulty:"hardest"} as const;
  const earned=applyRobotExpansionOutcome(offlineExpansionFixtureProgress(),key,won).progress;
  const progress={...earned,exp:4321};
  const departure={battleId:"legacy-clear",key:{missionNumber:1,difficulty:"hard" as const},expansionDifficulty:"hardest" as const,party:progress.party};
  const legacy={...createRobotOfflineSave(),progress,settledBattleIds:[departure.battleId],result:{...won,departure,expGained:0,unlocked:[],equipmentUnlocked:getRobotExpansionFirstClearEquipment(key)}};
  const raw=JSON.stringify(legacy), decoded=decodeRobotOfflineSave(raw,offlineExpansionFixtureRuntime);
  expect(decoded.progress).toEqual(progress);expect(decoded.result!.expGained).toBe(0);
  expect(robotResultRewardBreakdown(decoded.result!,progress)).toMatchObject({totalExp:0,mainExp:0,firstClear:null,condition:null});
  const store=new Storage();store.raw=raw;let id=0;
  const session=new RobotOfflineSession(store,offlineExpansionFixtureRuntime,()=>"new-"+ ++id);
  await session.load();await session.start(departure.key,"hardest");const b=session.state.battle!;
  await session.act({battleId:b.departure.battleId,expectedSequence:0,actionId:"repeat",action:{finish:true}});
  expect(session.state.progress.exp).toBe(4671);expect(session.state.result).toMatchObject({expansionRewardVersion:1,expGained:350,equipmentUnlocked:[]});
  expect(decodeRobotOfflineSave(session.exportBackup(),offlineExpansionFixtureRuntime).progress).toEqual(session.state.progress);
});

it.each(["hardest","inferno"] as const)("%s result writes are atomic and duplicate deliveries never duplicate EXP",async difficulty=>{
  const store=new Storage(), progress=offlineExpansionFixtureProgress();store.raw=JSON.stringify({...createRobotOfflineSave(),progress});let id=0;
  const session=new RobotOfflineSession(store,offlineExpansionFixtureRuntime,()=>"atomic-"+ ++id);await session.load();
  await session.start({missionNumber:10,difficulty:"hard"},difficulty);const b=session.state.battle!;
  const input={battleId:b.departure.battleId,expectedSequence:0,actionId:"finish",action:{finish:true}};
  store.fail=true;await expect(session.act(input)).rejects.toThrow("disk-full");expect(session.state.progress).toEqual(progress);
  store.fail=false;await session.act(input);const saved=store.raw!;await session.act(input);expect(store.raw).toBe(saved);
  const fresh=new RobotOfflineSession(store,offlineExpansionFixtureRuntime,()=>"after-reload");await fresh.load();await fresh.act(input);expect(store.raw).toBe(saved);
  const reward=getRobotExpansionExpRewards({missionNumber:10,difficulty});
  expect(fresh.state.progress.exp).toBe(progress.exp+reward.firstClearExp);
  expect(robotResultRewardBreakdown(fresh.state.result!,fresh.state.progress)).toMatchObject({mainExp:reward.firstClearExp,subobjectiveExp:0,firstClear:true,condition:null});
  const raw=JSON.parse(saved);raw.result.expGained=0;expect(()=>decodeRobotOfflineSave(JSON.stringify(raw),offlineExpansionFixtureRuntime)).toThrow("reward receipt");
  raw.result.expGained=reward.firstClearExp;raw.result.expansionRewardVersion=2;expect(()=>decodeRobotOfflineSave(JSON.stringify(raw),offlineExpansionFixtureRuntime)).toThrow("version");
});

it("base campaign subobjectives still add their existing EXP independently",()=>{
  const p=createRobotOfflineProgress(),key={missionNumber:1,difficulty:"easy" as const};
  const first=applyRobotOfflineOutcome(p,key,{...won,subobjectiveAchieved:true});expect(first.expGained).toBe(110);
  const repeat=applyRobotOfflineOutcome(first.progress,key,{...won,subobjectiveAchieved:true});expect(repeat.expGained).toBe(31);
});

