import { ROBOT_FORTRESS_COUNTER_EN_COST } from "./battleEffects";
import { getRobotFriendlyMissionLevels } from "./friendlyLevels";
import parts from "../../../docs/design/robot-tactics/basic-parts.json";
import { getRobotFrameName } from "./equipmentLabels";
import presets from "../../../docs/design/robot-tactics/current-group-combat.json";
import { getRobotFriendlyPresetPlan } from "./friendlyPresets";
import { getRobotStagePlan } from "./stageCatalog";
import { getRobotDepartureEquipment } from "./stageDeployment";
import { getRobotNormalActionCost } from "./combatAddons";
import { getRobotExpansionSpecialEnergyCost, isRobotExpansionSpecialWeapon } from "./battleWeaponActions";
import type { RobotBattleCoreState, RobotBattleUnit } from "./battleState";
import type { RobotOfflineDeparture } from "./offlineSession";

/** Same composed/rounded values as spawn generation. No parallel UI arithmetic. */
export function getRobotFriendlyInspection(s: RobotBattleCoreState, departure: RobotOfflineDeparture, unit: RobotBattleUnit) {
  if (unit.kind !== "friendly-ai") throw new Error("Friendly inspection required");
  const stage = getRobotStagePlan(s.key), presetId = unit.friendlyRole ?? stage.friendlyAI[(unit.number ?? 1) - 1]!.preset;
  const levels = unit.friendlyRole ? getRobotFriendlyMissionLevels(s.key, s.expansionDifficulty) : null;
  const plan = getRobotFriendlyPresetPlan({ presetId, referenceCoreLevel: unit.coreLevel ?? stage.referenceEnemyCoreLevel,
    playerParty: getRobotDepartureEquipment(departure), ...(levels ? { difficulty: levels.difficulty, equipmentLevel: levels.partLevel } : {}) });
  if (!plan.basic || !plan.stats || !plan.statsBeforeBoost) throw new Error("Unresolved friendly inspection");
  const roleName = presets.allies.threePresetsLv1.find(p => p.id === presetId)!.name;
  return {
    roleName, frameName: getRobotFrameName(plan.frameId),
    missionNumber: s.key.missionNumber, difficulty: s.expansionDifficulty ?? s.key.difficulty,
    coreLevel: plan.referenceCoreLevel!, partLevel: plan.partLevel!,
    capUsed: plan.capUsed!, capLimit: plan.capLimit!, boostCount: plan.boost.equippedCount, boostPercent: Math.round(plan.boost.bonusFraction * 100),
    stats: (["hp", "en", "melee", "ranged", "def", "mov", "spd"] as const).map(key => ({ key,
      base: plan.statsBeforeBoost![key]!, increase: plan.stats![key]! - plan.statsBeforeBoost![key]!, final: plan.stats![key]! })),
    equipment: Object.entries(plan.basic).map(([slot, part]) => {
      const selection = { partId: part.id, level: part.level };
      const enCosts = part.slot === "weapon" ? [{ label: "通常", cost: getRobotNormalActionCost(selection, unit.addons, unit.energy) },
        ...(part.id === "fortress-mace" ? [{ label: "守勢反撃", cost: ROBOT_FORTRESS_COUNTER_EN_COST }] : []),
        ...(isRobotExpansionSpecialWeapon(part.id) ? [{ label: "特殊", cost: getRobotExpansionSpecialEnergyCost(unit, part.id) },
          ...(part.id === "aether-rail-cannon" ? [{ label: "特殊・出力強化", cost: getRobotExpansionSpecialEnergyCost(unit, part.id, true) }] : [])] : [])] : [];
      return { slot, name: parts.parts.find(p => p.id === part.id)!.name, level: part.level, cap: part.cap!, power: part.weaponPower,
        range: part.range, enCosts };
    }),
  };
}
export type RobotFriendlyInspection = ReturnType<typeof getRobotFriendlyInspection>;
