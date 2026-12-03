import type { RobotObjectiveObjectsState } from "./objectiveObjects";
import type { RobotExpansionEnemyKey } from "./expansionEnemyPresets";

const BALANCED_MISSIONS = [1, 4, 5, 8, 11, 12, 15, 18, 19, 22, 23, 24, 25, 26, 28, 29] as const;
type BalancedMission = typeof BALANCED_MISSIONS[number];
type Profile = { readonly hp: number; readonly def: number };
type Difficulty = RobotExpansionEnemyKey["difficulty"];
type DifficultyProfiles = Readonly<Record<Difficulty, Profile>>;

/** Historical snapshots must not be rebalanced during reload. */
const V1: Readonly<Partial<Record<BalancedMission, DifficultyProfiles>>> = {
  1: { hardest: { hp: 640, def: 98 }, inferno: { hp: 670, def: 95 } },
  4: { hardest: { hp: 320, def: 60 }, inferno: { hp: 450, def: 70 } },
};
const V2: Readonly<Partial<Record<BalancedMission, DifficultyProfiles>>> = {
  1: { hardest: { hp: 230, def: 24 }, inferno: { hp: 260, def: 28 } },
};
/** Current candidate: M01 HP increase; depot HP retained, DEF growth reduced. */
const V3: Readonly<Partial<Record<BalancedMission, DifficultyProfiles>>> = {
  1: { hardest: { hp: 380, def: 24 }, inferno: { hp: 460, def: 28 } },
  4: { hardest: { hp: 320, def: 55 }, inferno: { hp: 450, def: 60 } },
  11: { hardest: { hp: 440, def: 66 }, inferno: { hp: 620, def: 72 } },
  18: { hardest: { hp: 570, def: 79 }, inferno: { hp: 810, def: 86 } },
  23: { hardest: { hp: 640, def: 88 }, inferno: { hp: 900, def: 96 } },
  25: { hardest: { hp: 670, def: 90 }, inferno: { hp: 950, def: 98 } },
  29: { hardest: { hp: 720, def: 97 }, inferno: { hp: 1020, def: 106 } },
};
/** Growth-aware depot candidate: DEF stays at Hard; HP is calibrated against
 * five representative weapons at recommended core levels. M01 unchanged.
 */
const V4: Readonly<Partial<Record<BalancedMission, DifficultyProfiles>>> = {
  1: { hardest: { hp: 380, def: 24 }, inferno: { hp: 460, def: 28 } },
  4: { hardest: { hp: 320, def: 50 }, inferno: { hp: 450, def: 50 } },
  11: { hardest: { hp: 440, def: 60 }, inferno: { hp: 590, def: 60 } },
  18: { hardest: { hp: 540, def: 72 }, inferno: { hp: 690, def: 72 } },
  23: { hardest: { hp: 570, def: 80 }, inferno: { hp: 740, def: 80 } },
  25: { hardest: { hp: 610, def: 82 }, inferno: { hp: 790, def: 82 } },
  29: { hardest: { hp: 610, def: 88 }, inferno: { hp: 780, def: 88 } },
};
/** M05 adopted convoy values, all earlier mission profiles left unchanged. */
const V5: Readonly<Partial<Record<BalancedMission, DifficultyProfiles>>> = {
  5: { hardest: { hp: 480, def: 32 }, inferno: { hp: 550, def: 36 } },
};
/** Candidate: +2 DEF in Hardest, +4 in Inferno relative to Hard
 * for defense/escort objectives only; depot durability retains V4.
 * Previously adopted HP for M01/M05 stays unchanged.
 */
const V6: Readonly<Partial<Record<BalancedMission, DifficultyProfiles>>> = {
  1: { hardest: { hp: 380, def: 26 }, inferno: { hp: 460, def: 30 } },
  5: { hardest: { hp: 480, def: 34 }, inferno: { hp: 550, def: 38 } },
  8: { hardest: { hp: 460, def: 26 }, inferno: { hp: 460, def: 28 } },
  12: { hardest: { hp: 480, def: 34 }, inferno: { hp: 480, def: 36 } },
  15: { hardest: { hp: 550, def: 34 }, inferno: { hp: 550, def: 36 } },
  19: { hardest: { hp: 580, def: 38 }, inferno: { hp: 580, def: 40 } },
  22: { hardest: { hp: 590, def: 38 }, inferno: { hp: 590, def: 40 } },
  24: { hardest: { hp: 650, def: 42 }, inferno: { hp: 650, def: 44 } },
  26: { hardest: { hp: 700, def: 46 }, inferno: { hp: 700, def: 48 } },
  28: { hardest: { hp: 640, def: 42 }, inferno: { hp: 640, def: 44 } },
};
const PROFILES = { 1: V1, 2: V2, 3: V3, 4: V4, 5: V5, 6: V6 } as const;
export type RobotExpansionObjectiveBalanceVersion = 1 | 2 | 3 | 4 | 5 | 6;

export function hasRobotExpansionObjectiveBalance(missionNumber: number, difficulty?: Difficulty): boolean {
  return !!difficulty && BALANCED_MISSIONS.some(n => n === missionNumber);
}
export function getRobotExpansionObjectiveBalanceVersion(missionNumber: number, difficulty?: Difficulty): RobotExpansionObjectiveBalanceVersion | undefined {
  return hasRobotExpansionObjectiveBalance(missionNumber, difficulty) ? [4,11,18,23,25,29].includes(missionNumber) ? 4 : 6 : undefined;
}

export function applyRobotExpansionObjectiveBalance(
  objects: RobotObjectiveObjectsState, missionNumber: number, difficulty?: Difficulty,
  version: RobotExpansionObjectiveBalanceVersion = 1
): RobotObjectiveObjectsState {
  if (!difficulty || !hasRobotExpansionObjectiveBalance(missionNumber, difficulty)) return objects;
  const profiles: Readonly<Partial<Record<BalancedMission, DifficultyProfiles>>> = PROFILES[version];
  const profile = profiles[missionNumber as BalancedMission]?.[difficulty];
  if (!profile) throw new Error("Unsupported historical expansion objective balance profile");
  const kind = [1,8,15,22,28].includes(missionNumber) ? "facility" : [5,12,19,24,26].includes(missionNumber) ? "transport" : "depot";
  if (objects.objects.length !== (kind === "depot" ? 2 : 1) || objects.objects.some(o => o.kind !== kind))
    throw new Error("Unexpected expansion objective balance target");
  return { ...objects, objects: objects.objects.map(o => ({ ...o, hp: profile.hp, maxHp: profile.hp, def: profile.def })) };
}
