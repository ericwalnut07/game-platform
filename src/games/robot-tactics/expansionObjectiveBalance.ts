import type { RobotObjectiveObjectsState } from "./objectiveObjects";
import type { RobotExpansionEnemyKey } from "./expansionEnemyPresets";

/** V1 reflects already-produced expansion checkpoints; never silently rewrite them. */
const V1 = {
  hardest: { 1: { hp: 640, def: 98 }, 4: { hp: 320, def: 60 } },
  inferno: { 1: { hp: 670, def: 95 }, 4: { hp: 450, def: 70 } },
} as const;

/** M01 candidate v2: lower HP, repositioned bonus enemy, with the adopted lower facility DEF values.
 * M04 preserves its existing v1 profile.
 */
const V2 = {
  hardest: { 1: { hp: 230, def: 24 }, 4: { hp: 320, def: 60 } },
  inferno: { 1: { hp: 260, def: 28 }, 4: { hp: 450, def: 70 } },
} as const;

export type RobotExpansionObjectiveBalanceVersion = 1 | 2;
export function getRobotExpansionObjectiveBalanceVersion(
  missionNumber: number, difficulty?: RobotExpansionEnemyKey["difficulty"]
): RobotExpansionObjectiveBalanceVersion | undefined {
  return hasRobotExpansionObjectiveBalance(missionNumber, difficulty) ? missionNumber === 1 ? 2 : 1 : undefined;
}
export function hasRobotExpansionObjectiveBalance(missionNumber: number, difficulty?: RobotExpansionEnemyKey["difficulty"]): boolean {
  return !!difficulty && (missionNumber === 1 || missionNumber === 4);
}
export function applyRobotExpansionObjectiveBalance(
  objects: RobotObjectiveObjectsState, missionNumber: number, difficulty?: RobotExpansionEnemyKey["difficulty"],
  version: RobotExpansionObjectiveBalanceVersion = 1
): RobotObjectiveObjectsState {
  if (!hasRobotExpansionObjectiveBalance(missionNumber, difficulty)) return objects;
  if (version === 2 && missionNumber !== 1) throw new Error("M04 cannot use M01 balance v2");
  const profile = (version === 1 ? V1 : V2)[difficulty!][missionNumber as 1 | 4];
  const kind = missionNumber === 1 ? "facility" : "depot";
  if (objects.objects.length !== (missionNumber === 1 ? 1 : 2) || objects.objects.some(o => o.kind !== kind))
    throw new Error("Unexpected expansion objective balance target");
  return { ...objects, objects: objects.objects.map(o => ({ ...o, hp: profile.hp, maxHp: profile.hp, def: profile.def })) };
}
