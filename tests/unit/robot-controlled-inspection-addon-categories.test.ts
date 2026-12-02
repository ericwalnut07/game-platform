import { expect, it } from "vitest";
import addons from "../../docs/design/robot-tactics/addons.json";
import { filterAndSortRobotAddons, getRobotAddonCategory } from "../../src/client/games/robot-tactics/RobotAddonCategories";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState } from "../../src/games/robot-tactics/stageDeployment";
import { getRobotControlledInspection } from "../../src/games/robot-tactics/controlledInspection";

it("assigns every official addon to exactly one functional category without changing the catalog", () => {
  for (const addon of addons.parts) expect(getRobotAddonCategory(addon.id)).toMatch(/^(attack|defense|energy|movement|support|utility)$/);
  const all = filterAndSortRobotAddons(addons.parts, "all", "catalog", new Set());
  expect(all.map(p => p.id)).toEqual(addons.parts.map(p => p.id));
  const groups = ["attack", "defense", "energy", "movement", "support", "utility"] as const;
  const ids = groups.flatMap(g => filterAndSortRobotAddons(addons.parts, g, "catalog", new Set()).map(p => p.id));
  expect(ids).toHaveLength(addons.parts.length);
  expect(new Set(ids).size).toBe(addons.parts.length);
});
it("sorts addon choices by name and CAP, and filters equipped parts without changing ownership", () => {
  const source = addons.parts.slice(0, 12);
  const equipped = new Set([source[0]!.id, source[3]!.id]);
  const chosen = filterAndSortRobotAddons(source, "equipped", "name", equipped);
  expect(new Set(chosen.map(p => p.id))).toEqual(equipped);
  const low = filterAndSortRobotAddons(source, "all", "cap-low", equipped);
  const high = filterAndSortRobotAddons(source, "all", "cap-high", equipped);
  expect(low.map(p => p.cap)).toEqual([...low.map(p => p.cap)].sort((a, b) => a - b));
  expect(high.map(p => p.cap)).toEqual([...high.map(p => p.cap)].sort((a, b) => b - a));
  expect(source.map(p => p.id)).toEqual(addons.parts.slice(0, 12).map(p => p.id));
});
it("shows real controlled-core equipment and statistics for each of the three units", () => {
  const departure = { battleId: "control-details-test", key: { difficulty: "easy" as const, missionNumber: 1 }, party: createRobotOfflineProgress().party };
  const state = createRobotFormalBattleState(departure);
  for (const selected of departure.party) {
    const unit = state.units.find(u => u.id === selected.coreId)!;
    const inspection = getRobotControlledInspection(state, departure, unit);
    expect(inspection.coreLevel).toBe(selected.coreLevel);
    expect(inspection.equipment).toHaveLength(6);
    expect(inspection.stats.find(s => s.key === "hp")!.value).toBe(unit.maxHp);
    expect(inspection.stats.find(s => s.key === "en")!.value).toBe(unit.energy.maxEn);
    expect(inspection.capUsed).toBeLessThanOrEqual(inspection.capLimit!);
    expect(inspection.equipment.find(p => p.slot === "weapon1")!.name).toBeTruthy();
  }
});
