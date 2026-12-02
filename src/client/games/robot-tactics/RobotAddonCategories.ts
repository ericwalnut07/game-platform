/** Presentation-only groups: no changes to addon effects, unlocks or equipment rules. */
export const ROBOT_ADDON_CATEGORIES = [
  { id: "all", label: "すべて" },
  { id: "equipped", label: "装備中" },
  { id: "attack", label: "攻撃・武器" },
  { id: "defense", label: "防御・耐久" },
  { id: "energy", label: "EN・回復" },
  { id: "movement", label: "移動・位置" },
  { id: "support", label: "支援・連携" },
  { id: "utility", label: "妨害・特殊" }
] as const;
export type RobotAddonCategory = (typeof ROBOT_ADDON_CATEGORIES)[number]["id"];
export type RobotAddonSort = "catalog" | "name" | "cap-low" | "cap-high";

const groups: Readonly<Record<Exclude<RobotAddonCategory, "all" | "equipped">, readonly string[]>> = {
  attack: [
    "normal-attack-assist-small", "super-charge-thruster", "extend-lance", "burning-round",
    "melee-counter-drive", "overwatch-amplifier", "sweep-target-expander", "normal-attack-assist-medium",
    "lance-pull-strike", "tactical-marking-attack", "weakness-finisher", "wall-collision-breaker",
    "sniper-penetration", "chain-slash-reactor", "thrust-linear-pierce", "close-range-sniper",
    "delayed-fuse", "epicenter-echo", "thrust-interception", "extreme-lance-extension",
    "blade-vault", "blast-target-expander", "crush-immobilizer", "anti-materiel-focus",
    "persistent-blast-fire", "double-detonation-control", "precision-weakness-finisher",
    "rapid-retargeting-unit", "defensive-counter-assist", "assault-posture-control",
    "weakness-analysis-unit", "inertial-impact-unit", "spirit-amplification-unit",
    "damage-storage-reactor", "full-core-release-unit", "pursuit-control-unit"
  ],
  defense: [
    "shield-amplifier", "stationary-defense", "projected-defense", "heavy-stationary-defense",
    "unyielding-armor", "reactive-armor", "shared-protection-device", "high-speed-evasion-thrusters"
  ],
  energy: [
    "fast-charge", "combat-recovery-circuit", "emergency-capacitor", "opening-capacitor",
    "self-repair-unit", "en-supply-round", "circular-controller", "status-repair",
    "shared-victory-recovery-circuit", "resupply-field", "efficient-combat-recovery",
    "emergency-repair-unit", "overcharge-capacitor"
  ],
  movement: [
    "movement-type-replace", "slash-followthrough", "overload-propulsion",
    "melee-slash-through", "movement-type-add", "tactical-teleport-beacon"
  ],
  support: [
    "hp-healing-round", "formation-amplifier-light", "friendly-ai-boost",
    "friendly-ai-formation-enabler", "formation-amplifier-medium", "formation-extension-unlock",
    "tactical-adaptation-unit", "tactical-command-module"
  ],
  utility: [
    "indirect-fire-control", "weakpoint-targeting", "assault-debuff-extension",
    "empty-tile-targeting", "proximity-mine", "tactical-decoy",
    "movement-interference-field", "function-lock-round", "debuff-transfer-round"
  ]
};
const groupById = new Map<string, Exclude<RobotAddonCategory, "all" | "equipped">>(
  Object.entries(groups).flatMap(([group, ids]) => ids.map(id => [id, group as Exclude<RobotAddonCategory, "all" | "equipped">]))
);
export function getRobotAddonCategory(id: string): Exclude<RobotAddonCategory, "all" | "equipped"> {
  return groupById.get(id) ?? "utility";
}
export function filterAndSortRobotAddons<T extends { id: string; name: string; cap: number }>(
  rows: readonly T[], category: RobotAddonCategory, sort: RobotAddonSort, equippedIds: ReadonlySet<string>
): T[] {
  const selected = rows.filter(p => category === "all" || category === "equipped" && equippedIds.has(p.id)
    || category !== "equipped" && getRobotAddonCategory(p.id) === category);
  if (sort === "name") return selected.sort((a, b) => a.name.localeCompare(b.name, "ja") || a.id.localeCompare(b.id));
  if (sort === "cap-low" || sort === "cap-high") {
    const sign = sort === "cap-low" ? 1 : -1;
    return selected.sort((a, b) => sign * (a.cap - b.cap) || a.name.localeCompare(b.name, "ja"));
  }
  return selected;
}
