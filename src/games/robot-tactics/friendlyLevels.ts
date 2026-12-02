import { getRobotEncounterPartLevel } from "./growth";
import { getRobotStagePlan } from "./stageCatalog";
import { getRobotExpansionEnemyWeaponLevel } from "./expansionEnemyPresets";
import type { RobotStageKey } from "./types";
import type { RobotFriendlyDifficulty } from "./friendlyPresets";

/** Adopted 2026-12-02: interpolate M01..M30 inclusive, round once to nearest
 * integer. Base difficulties keep their existing mission reference levels. */
export function getRobotFriendlyMissionLevels(key: RobotStageKey, expansion?: "hardest" | "inferno") {
  if (!Number.isInteger(key.missionNumber) || key.missionNumber < 1 || key.missionNumber > 30) throw new Error("Friendly mission M01-M30 required");
  const difficulty: RobotFriendlyDifficulty = expansion ?? key.difficulty;
  if (expansion) return {
    difficulty, coreLevel: Math.round((expansion === "hardest" ? 42 : 62) + 19 * (key.missionNumber - 1) / 29),
    partLevel: getRobotExpansionEnemyWeaponLevel({ difficulty: expansion, missionNumber: key.missionNumber }),
  };
  const coreLevel = getRobotStagePlan(key).referenceEnemyCoreLevel;
  if (coreLevel === null) throw new Error("Unresolved adopted friendly core level");
  return { difficulty, coreLevel, partLevel: getRobotEncounterPartLevel(coreLevel) };
}
