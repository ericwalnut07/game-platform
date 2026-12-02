import basicParts from "../../../docs/design/robot-tactics/basic-parts.json";
import addons from "../../../docs/design/robot-tactics/addons.json";
import { getRobotFrameName } from "./equipmentLabels";
import { getRobotNormalActionCost } from "./combatAddons";
import { getRobotDepartureEquipment } from "./stageDeployment";
import type { RobotBattleCoreState, RobotBattleUnit } from "./battleState";
import type { RobotOfflineDeparture } from "./offlineSession";

/** Read-only player-unit inspection. All equipment and stats are resolved by the existing departure evaluator. */
export function getRobotControlledInspection(s: RobotBattleCoreState, departure: RobotOfflineDeparture, unit: RobotBattleUnit) {
  if (unit.kind !== "controlled") throw new Error("Controlled inspection required");
  const index = departure.party.findIndex(p => p.coreId === unit.id);
  if (index < 0) throw new Error("Missing controlled unit departure");
  const selection = departure.party[index]!;
  const plan = getRobotDepartureEquipment(departure).robots[index]!;
  const stats = plan.effectiveStats;
  const statRows = (["hp", "en", "melee", "ranged", "def", "mov", "spd"] as const).map(key => ({
    key, value: stats[key] ?? 0
  }));
  const slotNames: Record<string, string> = {
    engine: "エンジン", weapon1: "武器①", weapon2: "武器②", armor: "装甲", control: "制御", special: "特殊パーツ"
  };
  const equipment = Object.entries(plan.basic).map(([slot, part]) => ({
    slot, slotName: slotNames[slot] ?? slot,
    name: basicParts.parts.find(p => p.id === part.id)?.name ?? part.id,
    level: part.level, cap: part.cap, power: part.weaponPower, range: part.range,
    enCosts: part.slot === "weapon" ? [{ label: "通常", cost: getRobotNormalActionCost({ partId: part.id, level: part.level }, unit.addons, unit.energy) }] : []
  }));
  return {
    frameName: getRobotFrameName(selection.frameId),
    coreLevel: selection.coreLevel,
    missionNumber: s.key.missionNumber,
    difficulty: s.expansionDifficulty ?? s.key.difficulty,
    capUsed: plan.capUsed, capLimit: plan.capLimit,
    stats: statRows, equipment,
    addons: selection.addons.map(a => ({
      name: addons.parts.find(p => p.id === a.partId)?.name ?? a.partId,
      movementType: a.movementType ?? null
    }))
  };
}
export type RobotControlledInspection = ReturnType<typeof getRobotControlledInspection>;
