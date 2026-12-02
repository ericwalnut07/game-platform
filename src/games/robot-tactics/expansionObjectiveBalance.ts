import type { RobotObjectiveObjectsState } from "./objectiveObjects";
import type { RobotExpansionEnemyKey } from "./expansionEnemyPresets";

/** Balance trial for expansion M01/M04. Never rewrites existing Hard or old saved sorties. */
const PROFILES = {
  hardest: { 1: { hp: 1280, def: 98 }, 4: { hp: 760, def: 130 } },
  inferno: { 1: { hp: 2560, def: 178 }, 4: { hp: 1520, def: 210 } },
} as const;

export function hasRobotExpansionObjectiveBalance(missionNumber: number, difficulty?: RobotExpansionEnemyKey["difficulty"]): boolean {
  return !!difficulty && (missionNumber === 1 || missionNumber === 4);
}
export function applyRobotExpansionObjectiveBalance(
  objects: RobotObjectiveObjectsState, missionNumber: number, difficulty?: RobotExpansionEnemyKey["difficulty"]
): RobotObjectiveObjectsState {
  if (!hasRobotExpansionObjectiveBalance(missionNumber, difficulty)) return objects;
  const profile = PROFILES[difficulty!][missionNumber as 1 | 4];
  const kind = missionNumber === 1 ? "facility" : "depot";
  if (objects.objects.length !== (missionNumber === 1 ? 1 : 2) || objects.objects.some(o => o.kind !== kind))
    throw new Error("Unexpected expansion objective balance target");
  return { ...objects, objects: objects.objects.map(o => ({ ...o, hp: profile.hp, maxHp: profile.hp, def: profile.def })) };
}
