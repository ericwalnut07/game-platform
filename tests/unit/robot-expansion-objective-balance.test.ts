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
  const expected = difficulty === "hardest" ? { hp: 640, def: 98 } : { hp: 670, def: 95 };
  expect(initial).toMatchObject({ hp: expected.hp, maxHp: expected.hp, def: expected.def });
  expect(state.expansionObjectiveBalanceVersion).toBe(1);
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
  const expected = difficulty === "hardest" ? { hp: 320, def: 60 } : { hp: 450, def: 70 };
  const depots = getRobotBattleFacilities(state);
  expect(depots).toHaveLength(2);
  for (const depot of depots) expect(depot).toMatchObject({ hp: expected.hp, maxHp: expected.hp, def: expected.def });
  expect(state.expansionObjectiveBalanceVersion).toBe(1);
  const restored = decodeRobotBattleCore(JSON.parse(JSON.stringify(state)));
  expect(getRobotBattleFacilities(restored)).toEqual(depots);
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(restored)), departure);
});

it("preserves old Hard objects and legacy expansion sorties without forcing a durability migration", () => {
  for (const mission of [1, 4]) {
    const hard = start(mission), facility = getRobotBattleFacilities(hard.state)[0]!;
    expect(facility.hp).toBe(mission === 1 ? 160 : 190);
    const expanded = start(mission, "hardest").state;
    const legacy = {
      ...expanded, expansionObjectiveBalanceVersion: undefined,
      objective: hard.state.objective,
    };
    expect(() => decodeRobotBattleCore(JSON.parse(JSON.stringify(legacy)))).not.toThrow();
  }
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
  const targetDef = difficulty === "hardest" ? 60 : 70;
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
