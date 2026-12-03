import { getRobotFrameStatPlan } from "../../src/games/robot-tactics/growth";
import { getRobotWeaponDamageEstimate } from "../../src/games/robot-tactics/combatMath";
import { expect, it } from "vitest";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState } from "../../src/games/robot-tactics/stageDeployment";
import { commitRobotBattleDefend, decodeRobotBattleCore, getRobotBattleActor, getRobotBattleFacilities, getRobotBattleResult, getRobotBattleUnit, robotBattleIsAlly, robotBattleTurnId } from "../../src/games/robot-tactics/battleState";
import { commitRobotNpcTurn } from "../../src/games/robot-tactics/battleNpc";
import { scheduleRobotFormalBattle, robotFormalRuntime } from "../../src/games/robot-tactics/formalRuntime";
import { getRobotBattleNormalFacilityTargets, getRobotBattleNormalFacilityPacket } from "../../src/games/robot-tactics/battleFacilityActions";
import { resolveRobotFacilityDamage } from "../../src/games/robot-tactics/facilityDefense";

const start = (number: number, difficulty?: "hardest" | "inferno", recommendedParty = false) => {
  const departure = {
    battleId: `balance-${number}-${difficulty ?? "hard"}`, key: { missionNumber: number, difficulty: "hard" as const },
    ...(difficulty ? { expansionDifficulty: difficulty } : {}),
    party: createRobotOfflineProgress().party.map(core => !recommendedParty || !difficulty ? core : ({ ...core,
      coreLevel: difficulty === "hardest" ? 42 : 62,
      basic: Object.fromEntries(Object.entries(core.basic).map(([slot, part]) => [slot, { ...part, level: difficulty === "hardest" ? 9 : 14 }])) as typeof core.basic
    }))
  };
  const state = createRobotFormalBattleState(departure, false, difficulty);
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(state)), departure);
  return { departure, state };
};

it.each(["hardest", "inferno"] as const)("M01 %s keeps first hostile action survivable and preserves canonical saved durability", difficulty => {
  const { departure, state } = start(1, difficulty);
  const initial = getRobotBattleFacilities(state)[0]!;
  const expected = difficulty === "hardest" ? { hp: 380, def: 24 } : { hp: 460, def: 28 };
  expect(initial).toMatchObject({ hp: expected.hp, maxHp: expected.hp, def: expected.def });
  expect(state.expansionObjectiveBalanceVersion).toBe(3);
  const restored = decodeRobotBattleCore(JSON.parse(JSON.stringify(state)));
  expect(getRobotBattleFacilities(restored)).toEqual(getRobotBattleFacilities(state));
  let scene = scheduleRobotFormalBattle(restored), damage = 0, hostileActs = 0;
  for (let i = 0; i < 20 && scene.allied.round === 1 && getRobotBattleResult(scene).result === "ongoing"; i++) {
    const actor = getRobotBattleActor(scene);
    const source = getRobotBattleUnit(scene, actor.unitIds[0]!);
    const before = getRobotBattleFacilities(scene)[0]!.hp;
    const next = source.kind === "controlled"
      ? commitRobotBattleDefend(scene, { actionId: "balance:" + i, turnId: robotBattleTurnId(scene) })
      : commitRobotNpcTurn(scene, { actionId: "balance:" + i, turnId: robotBattleTurnId(scene) });
    if (!robotBattleIsAlly(source)) { hostileActs++; damage += before - getRobotBattleFacilities(next)[0]!.hp; }
    scene = getRobotBattleResult(next).result === "ongoing" ? scheduleRobotFormalBattle(next) : next;
    if (hostileActs === 1) break;
  }
  expect(hostileActs).toBe(1);
  expect(getRobotBattleFacilities(scene)[0]!.hp).toBeGreaterThan(0);
  expect(getRobotBattleResult(scene).result).toBe("ongoing");
  console.log(`BALANCE M01 ${difficulty}: first enemy action facility damage=${damage} HP=${getRobotBattleFacilities(scene)[0]!.hp}/${initial.maxHp}`);
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(scene)), departure);
});

it.each(["hardest", "inferno"] as const)("M04 %s has separate 2-depot HP pools and a retained finish/reload ledger", difficulty => {
  const { departure, state } = start(4, difficulty);
  const expected = difficulty === "hardest" ? { hp: 320, def: 55 } : { hp: 450, def: 60 };
  const depots = getRobotBattleFacilities(state);
  expect(depots).toHaveLength(2);
  for (const depot of depots) expect(depot).toMatchObject({ hp: expected.hp, maxHp: expected.hp, def: expected.def });
  expect(state.expansionObjectiveBalanceVersion).toBe(3);
  const restored = decodeRobotBattleCore(JSON.parse(JSON.stringify(state)));
  expect(getRobotBattleFacilities(restored)).toEqual(depots);
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(restored)), departure);
});

it("preserves old Hard and version-one expansion checkpoint durability without a migration", () => {
  const hardStart=start(1), hard=hardStart.state;
  const latestHard = getRobotBattleFacilities(hard)[0]!;
  expect(latestHard).toMatchObject({ hp: 300, maxHp: 300, def: 20 });
  expect(hard.m01HardDurabilityVersion).toBe(2);
  if (hard.objective.kind !== "m01") throw Error("Expected M01");
  const legacyHard = { ...hard, m01HardDurabilityVersion: undefined,
    objective: { ...hard.objective, state: { ...hard.objective.state, objects: {
      ...hard.objective.state.objects, objects: hard.objective.state.objects.objects.map(o =>
        ({ ...o, hp: 160, maxHp: 160, def: 18 })) } } } };
  expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(legacyHard))))[0])
    .toMatchObject({ hp: 160, maxHp: 160, def: 18 });
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(legacyHard)),hardStart.departure);

  for (const difficulty of ["hardest", "inferno"] as const) {
    const expandedStart = start(1, difficulty), expanded = expandedStart.state;
    if (expanded.objective.kind !== "m01") throw Error("Expected expansion M01");
    const prior = difficulty === "hardest" ? { hp: 640, def: 98 } : { hp: 670, def: 95 };
    const versionOne = { ...expanded, expansionObjectiveBalanceVersion: 1,
      objective: { ...expanded.objective, state: { ...expanded.objective.state, objects: {
        ...expanded.objective.state.objects, objects: expanded.objective.state.objects.objects.map(o =>
          ({ ...o, hp: prior.hp, maxHp: prior.hp, def: prior.def })) } } } };
    expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(versionOne))))[0])
      .toMatchObject({ hp: prior.hp, maxHp: prior.hp, def: prior.def });
    robotFormalRuntime.validate(JSON.parse(JSON.stringify(versionOne)),expandedStart.departure);
    const versionZero = { ...expanded, expansionObjectiveBalanceVersion: undefined,
      objective: legacyHard.objective };
    expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(versionZero))))[0])
      .toMatchObject({ hp: 160, maxHp: 160, def: 18 });
  }
  const previousHard = { ...hard, m01HardDurabilityVersion: 1, objective: { ...hard.objective, state: { ...hard.objective.state, objects: { ...hard.objective.state.objects, objects: hard.objective.state.objects.objects.map(o=>({...o,hp:190,maxHp:190,def:20})) } } } };
  expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(previousHard))))[0]).toMatchObject({hp:190,maxHp:190,def:20});
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(previousHard)),hardStart.departure);
  const hardM04 = start(4).state;
  expect(getRobotBattleFacilities(hardM04)[0]).toMatchObject({ hp: 190, def: 50 });
});

it("rejects forged objective durability on a versioned expansion checkpoint", () => {
  const { state } = start(4, "hardest");
  const changed = {
    ...state, objective: state.objective.kind === "early" ? {
      kind: "early" as const, state: { ...state.objective.state, objects: {
        ...state.objective.state.objects, objects: state.objective.state.objects.objects.map(o => ({ ...o, maxHp: 1 }))
      } }
    } : state.objective
  };
  expect(() => decodeRobotBattleCore(JSON.parse(JSON.stringify(changed)))).toThrow(/object differs|mission object|checkpoint/i);
});

it.each(["hardest", "inferno"] as const)("M04 %s diagnostic uses the official weapon damage estimator", difficulty => {
  const coreLevel = difficulty === "hardest" ? 42 : 62;
  const weaponLevel = difficulty === "hardest" ? 9 : 14;
  const targetDef = difficulty === "hardest" ? 55 : 60;
  const frames = ["attack-1", "reactor-1"] as const;
  const weapons = difficulty === "hardest"
    ? ["phase-lance", "pulse-assault", "linear-sniper", "plasma-blade"]
    : ["fortress-mace", "pulse-assault", "aether-rail-cannon", "phase-lance"];
  const values: Record<string, number> = {};
  for (const frameId of frames) {
    const base = getRobotFrameStatPlan(frameId, coreLevel).stats;
    for (const weaponId of weapons) {
      const estimate = getRobotWeaponDamageEstimate({ weaponId, weaponLevel,
        attackStats: { melee: base.melee!, ranged: base.ranged! }, targetDef, mode: "normal" });
      values[frameId + "/" + weaponId] = estimate.baseDamage;
    }
  }
  console.log("BALANCE M04 " + difficulty + " per-hit damage without additional equipment bonuses:", JSON.stringify(values));
  expect(Object.values(values).every(x => x >= 1)).toBe(true);
  const maxHit = Math.max(...Object.values(values));
  const hp = difficulty === "hardest" ? 320 : 450;
  expect(Math.ceil(hp / maxHit)).toBeGreaterThanOrEqual(3);
  expect(Math.ceil(hp / maxHit)).toBeLessThanOrEqual(7);
});

it.each(["hardest", "inferno"] as const)("M01 %s observes complete first rounds with friendly auto and stationary controlled defenders", difficulty => {
  const { departure, state } = start(1, difficulty, true);
  let scene = scheduleRobotFormalBattle(state);
  const data: { round: number; hp: number; result: string }[] = [];
  let lastRound = scene.allied.round;
  for (let i = 0; i < 125 && getRobotBattleResult(scene).result === "ongoing"; i++) {
    const actor = getRobotBattleActor(scene);
    const source = getRobotBattleUnit(scene, actor.unitIds[0]!);
    const next = source.kind === "controlled"
      ? commitRobotBattleDefend(scene, { actionId: "full-round:" + i, turnId: robotBattleTurnId(scene) })
      : commitRobotNpcTurn(scene, { actionId: "full-round:" + i, turnId: robotBattleTurnId(scene) });
    const after = getRobotBattleResult(next);
    if (after.result !== "ongoing") {
      scene = next;
      break;
    }
    scene = scheduleRobotFormalBattle(next);
    if (scene.allied.round !== lastRound) {
      data.push({ round: lastRound, hp: getRobotBattleFacilities(scene)[0]!.hp, result: getRobotBattleResult(scene).result });
      lastRound = scene.allied.round;
    }
  }
  const end = getRobotBattleResult(scene);
  console.log(`BALANCE M01 ${difficulty} unattended player-only defense: ` +
    JSON.stringify({ data, finalHp: getRobotBattleFacilities(scene)[0]!.hp, finalRound: scene.allied.round, result: end.result }));
  expect(getRobotBattleFacilities(scene)[0]!.hp).toBeLessThanOrEqual(getRobotBattleFacilities(state)[0]!.hp);
  expect(end.result).toBe("lost"); // With no meaningful player intervention, the facility is not automatically safe.
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(scene)), departure);
});

it.each(["hardest","inferno"] as const)("M01 %s additional medium starts at M1 while keeping all other enemies", difficulty => {
  const { state } = start(1,difficulty);
  const extra = getRobotBattleUnit(state,"expansion-medium-mobile");
  expect(extra.position).toEqual({ x: 12, y: 0 });
  expect(state.units.filter(u=>!robotBattleIsAlly(u))).toHaveLength(7); // 6 light members + one medium
  expect(["frontline-1:1","frontline-1:2","frontline-1:3"].map(id=>getRobotBattleUnit(state,id).position))
    .toEqual([{x:1,y:0},{x:2,y:0},{x:3,y:0}]);
  expect(["assault-1:1","assault-1:2","assault-1:3"].map(id=>getRobotBattleUnit(state,id).position))
    .toEqual([{x:9,y:0},{x:10,y:0},{x:11,y:0}]);
});
