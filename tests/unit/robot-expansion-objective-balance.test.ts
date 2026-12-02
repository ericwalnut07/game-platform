import { expect, it } from "vitest";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState } from "../../src/games/robot-tactics/stageDeployment";
import { commitRobotBattleDefend, decodeRobotBattleCore, getRobotBattleActor, getRobotBattleFacilities, getRobotBattleResult, getRobotBattleUnit, robotBattleIsAlly, robotBattleTurnId } from "../../src/games/robot-tactics/battleState";
import { commitRobotNpcTurn } from "../../src/games/robot-tactics/battleNpc";
import { scheduleRobotFormalBattle, robotFormalRuntime } from "../../src/games/robot-tactics/formalRuntime";
import { getRobotBattleNormalFacilityTargets, getRobotBattleNormalFacilityPacket } from "../../src/games/robot-tactics/battleFacilityActions";
import { resolveRobotFacilityDamage } from "../../src/games/robot-tactics/facilityDefense";

const start = (number: number, difficulty?: "hardest" | "inferno") => {
  const departure = {
    battleId: `balance-${number}-${difficulty ?? "hard"}`, key: { missionNumber: number, difficulty: "hard" as const },
    ...(difficulty ? { expansionDifficulty: difficulty } : {}),
    party: createRobotOfflineProgress().party
  };
  const state = createRobotFormalBattleState(departure, false, difficulty);
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(state)), departure);
  return { departure, state };
};

it.each(["hardest", "inferno"] as const)("M01 %s keeps first hostile action survivable and preserves canonical saved durability", difficulty => {
  const { departure, state } = start(1, difficulty);
  const initial = getRobotBattleFacilities(state)[0]!;
  const expected = difficulty === "hardest" ? { hp: 1280, def: 98 } : { hp: 2560, def: 178 };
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
  const expected = difficulty === "hardest" ? { hp: 760, def: 130 } : { hp: 1520, def: 210 };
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
