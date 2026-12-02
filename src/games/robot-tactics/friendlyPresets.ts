import { roundRobotStatProduct } from "./combatMath";
import groupRules from "../../../docs/design/robot-tactics/current-group-combat.json";
import { getRobotCoreCap, getRobotEquipmentBaseStatPlan, resolveRobotBasicPart, type RobotEquipmentSlot, type RobotResolvedPart, type getRobotPartyEquipmentPlan } from "./equipment";
import { createRobotEnergyState } from "./energy";
import { getRobotEncounterPartLevel, type RobotStatValues } from "./growth";
import type { RobotMovementType } from "./movement";
import type { RobotStagePlan } from "./types";

type PlayerParty = ReturnType<typeof getRobotPartyEquipmentPlan>;
const presets = groupRules.allies.threePresetsLv1;
export { getRobotEncounterPartLevel } from "./growth";

export interface RobotFriendlyPresetPlan {
  readonly presetId: string;
  readonly frameId: string;
  readonly referenceCoreLevel: number | null;
  readonly partLevel: number | null;
  readonly basic: Readonly<Record<RobotEquipmentSlot, RobotResolvedPart>> | null;
  readonly capUsed: number | null;
  readonly capLimit: number | null;
  readonly statsBeforeBoost: RobotStatValues | null;
  /** Null only when the encounter level or base statistics are unresolved. */
  readonly stats: RobotStatValues | null;
  readonly initialEn: number | null;
  readonly movementType: RobotMovementType;
  readonly boost: { readonly equippedCount: number; readonly bonusFraction: number; readonly excludesMovement: true };
  /** Stat resolution only: never an authorization to launch a formal stage. */
  readonly readyForStatUse: boolean;
  readonly blockingIssues: readonly string[];
}

export function listRobotFriendlyPresetIds(): readonly string[] { return ROBOT_OFFICIAL_FRIENDLY_PRESETS; }

/** Fixed NPC equipment does not consume a player core ID or party frame-group slot. */
export function getRobotFriendlyPresetPlan(input: {
  readonly presetId: string;
  readonly referenceCoreLevel: number | null;
  /** A trusted equipment plan; used to count actual friendly-ai-boost parts. */
  readonly playerParty: PlayerParty;
  /** Explicit mission values; omitted only for legacy checkpoints. */
  readonly equipmentLevel?: number;
  readonly difficulty?: "easy" | "normal" | "hard" | "hardest" | "inferno";
}): RobotFriendlyPresetPlan {
  const preset = presets.find(p => p.id === input.presetId);
  if (!preset) throw new Error("Unknown friendly AI preset: " + input.presetId);
  if (!input.playerParty.canEquip || input.playerParty.robots.length !== 3) throw new Error("A valid three-robot player equipment plan is required");
  const boostRule = groupRules.allies.allyBoostAddons;
  const equippedCount = input.playerParty.robots.filter(r => r.addons.some(a => a.id === boostRule.equipmentId)).length;
  const bonusFraction = Math.min(boostRule.maxFraction, equippedCount * boostRule.bonusPerEquippedPartFraction);
  const boost = { equippedCount, bonusFraction, excludesMovement: true as const };
  const blockingIssues: string[] = [];

  const common = { presetId: preset.id, frameId: preset.frame, referenceCoreLevel: input.referenceCoreLevel, movementType: preset.movementType as RobotMovementType, boost };
  if (input.referenceCoreLevel === null) return {
    ...common, partLevel: null, basic: null, capUsed: null, capLimit: null, statsBeforeBoost: null, stats: null, initialEn: null,
    readyForStatUse: false, blockingIssues: ["Encounter reference core level is unresolved", ...blockingIssues]
  };
  const partLevel = input.equipmentLevel ?? getRobotEncounterPartLevel(input.referenceCoreLevel);
  const weaponIds = input.difficulty ? getRobotFriendlyWeaponIds(input.presetId, input.difficulty) : preset.weapons;
  const basic: Record<RobotEquipmentSlot, RobotResolvedPart> = {
    engine: resolveRobotBasicPart(preset.engine, partLevel),
    weapon1: resolveRobotBasicPart(weaponIds[0]!, partLevel),
    weapon2: resolveRobotBasicPart(weaponIds[1]!, partLevel),
    armor: resolveRobotBasicPart(preset.armor, partLevel),
    control: resolveRobotBasicPart(preset.control, partLevel),
    special: resolveRobotBasicPart(preset.special, partLevel)
  };
  if (input.difficulty) fitRobotFriendlyCap(basic, getRobotCoreCap(input.referenceCoreLevel), input.presetId);
  const parts = Object.values(basic);
  const composed = getRobotEquipmentBaseStatPlan(preset.frame, input.referenceCoreLevel, parts);
  blockingIssues.push(...composed.blockingIssues);
  const capUsed = parts.some(p => p.cap === null) ? null : parts.reduce((sum, p) => sum + p.cap!, 0);
  const capLimit = getRobotCoreCap(input.referenceCoreLevel);
  if (capUsed === null || capUsed > capLimit) blockingIssues.push("Friendly preset CAP is unresolved or exceeded");
  const stats = blockingIssues.length === 0 ? Object.fromEntries(Object.entries(composed.stats).map(([key, value]) => [key, value === null || key === "mov" ? value : roundRobotStatProduct(value, [1 + bonusFraction])])) as unknown as RobotStatValues : null;
  return {
    ...common, partLevel, basic, capUsed, capLimit, statsBeforeBoost: composed.stats, stats,
    initialEn: stats?.en == null ? null : createRobotEnergyState(stats.en).en,
    readyForStatUse: blockingIssues.length === 0, blockingIssues
  };
}

/** Stage planning adapter: missing Easy levels and candidate-stage guards remain visible. */
export function getRobotStageFriendlyPlans(stage: RobotStagePlan, playerParty: PlayerParty) {
  const friends = stage.friendlyAI.map((friend, i) => ({ ...friend, preset: ROBOT_OFFICIAL_FRIENDLY_PRESETS[i]!, plan: getRobotFriendlyPresetPlan({ presetId: ROBOT_OFFICIAL_FRIENDLY_PRESETS[i]!, difficulty: stage.key.difficulty, referenceCoreLevel: stage.referenceEnemyCoreLevel, playerParty }) }));
  return { friends, blockingIssues: [...stage.blockingIssues, ...friends.flatMap(f => f.plan.blockingIssues)], isReadyForFormalPlay: stage.isReadyForFormalPlay && friends.every(f => f.plan.readyForStatUse) };
}

/** The third legacy preset remains readable but is never selected for new official sorties. */
export const ROBOT_OFFICIAL_FRIENDLY_PRESETS = ["frontline-support", "ranged-support"] as const;
export type RobotFriendlyDifficulty = "easy" | "normal" | "hard" | "hardest" | "inferno";
export function getRobotFriendlyWeaponIds(role: string, difficulty: RobotFriendlyDifficulty): readonly [string, string] {
  const frontline = {
    easy: ["standard-sword", "light-pistol"], normal: ["lance", "corrosion-rifle"],
    hard: ["armor-pile", "emp-carbine"], hardest: ["phase-lance", "pulse-assault"], inferno: ["fortress-mace", "pulse-assault"],
  } as const;
  const ranged = {
    easy: ["standard-sword", "assault-rifle"], normal: ["lance", "precision-rifle"],
    hard: ["armor-pile", "superheavy-railgun"], hardest: ["phase-lance", "linear-sniper"], inferno: ["phase-lance", "aether-rail-cannon"],
  } as const;
  if (role !== "frontline-support" && role !== "ranged-support") throw new Error("Official friendly role required");
  return (role === "frontline-support" ? frontline : ranged)[difficulty];
}
/** Minimum total level loss. Among ties retain the role's priority part first,
 * then armor/engine/control/special in a stable order. Weapon slots never change. */
function fitRobotFriendlyCap(basic: Record<RobotEquipmentSlot, RobotResolvedPart>, limit: number, role: string) {
  const slots = (role === "frontline-support" ? ["armor", "engine", "control", "special"] : ["engine", "armor", "control", "special"]) as readonly RobotEquipmentSlot[];
  const cost = () => Object.values(basic).reduce((n, p) => n + (p.cap ?? Infinity), 0);
  if (cost() <= limit) return;
  const original = slots.map(slot => basic[slot]);
  const maximumLoss = original.reduce((n, p) => n + p.level - 1, 0);
  for (let loss = 1; loss <= maximumLoss; loss++) {
    const search = (index: number, remaining: number): boolean => {
      if (index === slots.length) return remaining === 0 && cost() <= limit;
      const part = original[index]!, slot = slots[index]!;
      for (let drop = 0; drop <= Math.min(part.level - 1, remaining); drop++) {
        basic[slot] = resolveRobotBasicPart(part.id, part.level - drop);
        if (search(index + 1, remaining - drop)) return true;
      }
      basic[slot] = part;
      return false;
    };
    if (search(0, loss)) return;
  }
}
