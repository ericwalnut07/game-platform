import { getRobotExpansionStagePlan } from "./expansionStageCatalog";
import { ROBOT_M30_GIANT_ID } from "./m30Giant";
import { getRobotStagePlan } from "./stageCatalog";
import { getRobotM30EliminationPlan } from "./m30Elimination";
import { getRobotPlaytestReinforcement } from "./playtestReinforcements";
import type { RobotBattleCoreState, RobotBattleUnit } from "./battleState";

/** Mine power is 25 + the DEFENDER's adopted encounter core level.
 * Restore old checkpoints from their actual roster source, including event additions.
 * Expansion general enemies already persist their adopted growth reference level. */
export function findRobotEnemyCoreLevel(s: RobotBattleCoreState, u: RobotBattleUnit): number | null {
  if (u.coreLevel !== undefined) return u.coreLevel;
  const stage = s.objective.kind === "m30-elimination" || s.objective.kind === "m30-giant" ? getRobotM30EliminationPlan(s.key) : getRobotStagePlan(s.key);
  if (u.id === ROBOT_M30_GIANT_ID && s.objective.kind === "m30-giant") return stage.referenceEnemyCoreLevel;
  if (s.expansionDifficulty) {
    const expansion = getRobotExpansionStagePlan({ missionNumber: s.key.missionNumber, difficulty: s.expansionDifficulty });
    const entry = [...expansion.initialEnemies, ...expansion.reinforcements.flatMap(w => w.members)].find(e => e.id === (u.squadId ?? u.id));
    if (!entry) return null;
    // General expansion enemies grow from the adopted Hard M29 chassis source.
    return entry.kind === "boss" ? entry.enemyCoreLevel : getRobotStagePlan({ difficulty: "hard", missionNumber: 29 }).referenceEnemyCoreLevel;
  }
  const addition = !s.expansionDifficulty && getRobotPlaytestReinforcement(stage);
  const roster = [...stage.initialEnemies, ...stage.reinforcements.map(w => w.squad), ...(addition ? [addition.unit] : [])];
  const level = roster.find(e => e.id === (u.squadId ?? u.id))?.enemyCoreLevel;
  return level ?? null;
}

export function getRobotEnemyCoreLevel(s: RobotBattleCoreState, u: RobotBattleUnit): number {
  const level = findRobotEnemyCoreLevel(s, u);
  if (level === null) throw new Error("Adopted enemy core level required for mine damage: " + u.id);
  return level;
}
