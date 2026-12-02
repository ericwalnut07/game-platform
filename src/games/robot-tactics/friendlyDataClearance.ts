import { robotEarlyDataTransmitCell } from "./earlyMissions";
import { ROBOT_M30_TRANSMISSION_CELL } from "./m30Mission";
import { sameRobotCoreCell, type RobotBattleCoreState, type RobotBattleUnit } from "./battleState";
import type { RobotPosition } from "./movement";

/** Current pickup (including dropped data) and the canonical transmission tile.
 * Completed objectives and the newer M30 elimination/giant phases reserve none. */
export function getRobotFriendlyDataInteractionCells(s: RobotBattleCoreState): readonly RobotPosition[] {
  if (s.objective.kind === "early") {
    const data = s.objective.state.data;
    return !data || data.sent ? [] : [...(data.cell ? [data.cell] : []), robotEarlyDataTransmitCell(s.key)];
  }
  if (s.objective.kind === "m30" && !s.objective.state.data.sent) {
    return [...(s.objective.state.data.cell ? [s.objective.state.data.cell] : []), ROBOT_M30_TRANSMISSION_CELL];
  }
  return [];
}
export function robotNpcDataClearance(s: RobotBattleCoreState, unit: RobotBattleUnit, cell: RobotPosition): number {
  return unit.kind !== "friendly-ai" ? 0 : Number(!getRobotFriendlyDataInteractionCells(s).some(p => sameRobotCoreCell(p, cell)));
}
