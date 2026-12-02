import { getRobotFriendlyDataInteractionCells, robotNpcDataClearance } from "./friendlyDataClearance";
import { commitRobotM30GiantTurn } from "./m30GiantAttacks";
import { getRobotBattleUnitTargetSlots, ROBOT_M30_GIANT_ID } from "./m30Giant";
import { chooseRobotFriendlyAction } from "./friendlyActionAi";
import { getRobotNpcRouteDistance } from "./npcNavigation";
import { getRobotFacilityGuards, resolveRobotFacilityDamage } from "./facilityDefense";
import { getRobotNpcDefensiveTargetBonus, getRobotNpcEnemyTargetAdjustment, ROBOT_NPC_MISSION_TARGET_BONUS } from "./npcDefensivePriority";
import { getRobotFriendlyIncoming, getRobotFormationPositionValue } from "./friendlyFormationAi";
import { getRobotEarlyNpcGoal, robotEarlyNpcCellPreference, robotEarlyNpcTargetPriority, robotM09CommanderEscapeScore, robotNpcConvoyClearance } from "./earlyTactics";
import { getRobotM09NpcDisengage } from "./m09Tactics";
import { moveRobotThroughHazards } from "./hazards";
import { getRobotM02CommandUtility, createRobotM02Forecast, getRobotM02GuardAnchor } from "./m02Tactics";
import { consumeRobotMark } from "./adoptedEffects";
import { getRobotDecoyCandidates } from "./decoys";
import { getRobotActionEnergyBlock } from "./energy";
import { getRobotNormalActionCost, getRobotCombatWeapon, robotIgnoresNormalSight } from "./combatAddons";
import type { RobotDisplacement } from "./displacement";
import { applyRobotReactions, getRobotOffensiveAddonFactors, getRobotReactiveDefense } from "./battleEffects";
import { settleRobotBattleConsequences } from "./battleSettlement";
import { getRobotBattleActor, getRobotBattleFacilities, isRobotBattleHostileObject, getRobotBattleLegalMoves, getRobotBattleUnit, getRobotBattleResult, commitRobotBattleBossCommand, finishRobotBattleTurn, recordRobotBattleAction, requireRobotBattleInput, robotBattleIsAlly, sameRobotCoreCell, type RobotBattleCoreState, type RobotBattleUnit } from "./battleState";
import { commitRobotExpansionSpecial, getRobotEnemySpecialOptions, isRobotGeneralEnemySpecialWeapon, getRobotNormalWeaponBurns, getRobotBattleMemberNormalPacket, isRobotBattleNormalWeaponConnected } from "./battleWeaponActions";
import { getRobotBattleNormalFacilityPacket, getRobotBattleNormalFacilityTargets } from "./battleFacilityActions";
import { commitRobotBattleBatch, type RobotBattleResolvedAttack } from "./battleBatch";
import { recordRobotEnergyMove } from "./energy";
import { resolveRobotBasicPart } from "./equipment";
import { checkRobotAttackRange } from "./attackRange";
import { checkRobotAttackSpatial } from "./attackResolution";
import type { RobotPosition } from "./movement";

const distance = (a: RobotPosition, b: RobotPosition) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
interface Candidate { readonly packet: RobotBattleResolvedAttack; readonly weaponId: string; readonly cost: number; readonly score: number; readonly missionTarget?: boolean; readonly displacement?: RobotDisplacement | null }
export function getRobotNpcAttackCandidates(s: RobotBattleCoreState, source: RobotBattleUnit): readonly Candidate[] {
  const result: Candidate[] = [], order = s.ai.instructions[source.id];
  for (const selection of source.parts) {
    const weapon = getRobotCombatWeapon(resolveRobotBasicPart(selection.partId, selection.level), source.addons);
    if (weapon.slot !== "weapon" || !weapon.range || !isRobotBattleNormalWeaponConnected(weapon.id) || getRobotActionEnergyBlock(source.energy, getRobotNormalActionCost(selection, source.addons, source.energy))) continue;
    for (const target of s.units.filter(u => u.hp > 0 && u.position && robotBattleIsAlly(u) !== robotBattleIsAlly(source))) for (const slot of getRobotBattleUnitTargetSlots(s, target)) {
      const check = checkRobotAttackSpatial({ kind: "normal", range: checkRobotAttackRange({ origin: source.position!, target: slot.cell, min: weapon.range.min, max: weapon.range.max }), sight: { board: s.board, origin: source.position!, target: slot.cell } });
      if (!check.canReach && !(check.reason === "line-of-sight-blocked" && robotIgnoresNormalSight(weapon, source.addons))) continue;
      const plan = getRobotBattleMemberNormalPacket(s, source.id, weapon.id, slot.id, "npc-preview");
      const damage = consumeRobotMark(s, source, target, plan.packet.targets[0]!.resolution, new Set(), target.adaptedWeaponFamilies?.includes(weapon.weaponFamily!), [...getRobotReactiveDefense(s, target).factors, ...getRobotOffensiveAddonFactors(source, weapon.weaponFamily!, target.id)]);
      const focused = order?.tacticId === "focus-attack" && target.id === order.targetUnitId;
      result.push({ packet: plan.packet, displacement: plan.displacement, weaponId: weapon.id, cost: plan.energyCost, missionTarget:robotEarlyNpcTargetPriority(s,source,target.id), score: (focused ? 10000 : 0) + (damage >= target.hp ? (robotBattleIsAlly(source) ? 1000 : 300) : 0) + Math.min(target.hp, damage) + (!robotBattleIsAlly(source) && robotEarlyNpcTargetPriority(s,source,target.id) ? ROBOT_NPC_MISSION_TARGET_BONUS : 0) + getRobotNpcDefensiveTargetBonus(s,source,target) + getRobotNpcEnemyTargetAdjustment(source, target) });
    }
    result.push(...getRobotDecoyCandidates(s,source.id,weapon.id,"npc-preview"));
    if (getRobotBattleFacilities(s).some(o => isRobotBattleHostileObject(s, source.id, o.id))) for (const target of getRobotBattleNormalFacilityTargets(s, source.id, weapon.id)) {
      const plan = getRobotBattleNormalFacilityPacket(s, { unitId: source.id, weaponId: weapon.id, ...target }, "npc-preview");
      const facility = getRobotBattleFacilities(s).find(o => o.id === target.objectId)!;
      const damage = resolveRobotFacilityDamage(s, facility.id, consumeRobotMark(s, source,
        { id: facility.id, ...(s.facilityMarks?.[facility.id] ? { tacticalMark: s.facilityMarks[facility.id] } : {}) },
        plan.packet.targets[0]!.resolution, new Set(), false, getRobotOffensiveAddonFactors(source, weapon.weaponFamily!)));
      const ally = robotBattleIsAlly(source), missionTarget = robotEarlyNpcTargetPriority(s, source, facility.id);
      result.push({ packet: plan.packet, weaponId: weapon.id, cost: plan.energyCost,
        missionTarget: !ally && missionTarget, score: (ally ? (damage >= facility.hp ? 2000 : 0) : 500) +
          Math.min(facility.hp, damage) + (!ally && missionTarget ? ROBOT_NPC_MISSION_TARGET_BONUS : 0) });
    }
  }
  if (robotBattleIsAlly(source)) {
    const guards = new Set(getRobotBattleFacilities(s).filter(o => o.hp > 0).flatMap(o => {
      const living = getRobotFacilityGuards(s, o.id).filter(u => u.hp > 0);
      return living.length >= 2 ? living.map(u => u.id) : [];
    }));
    for (const [i, candidate] of result.entries()) {
      if (guards.has(candidate.packet.targets[0]!.entityId)) result[i] = { ...candidate, score: candidate.score + 50 };
    }
  }
  if (source.friendlyRole) for (const [index, candidate] of result.entries()) {
    const target = s.units.find(u => u.id === candidate.packet.targets[0]?.entityId);
    const support = target && s.units.some(u => u.kind === "controlled" && u.hp > 0 && u.position && distance(u.position, target.position!) <= 2) ? 12 : 0;
    const weapon = resolveRobotBasicPart(candidate.weaponId, source.parts.find(p => p.partId === candidate.weaponId)!.level);
    const ranged = source.friendlyRole === "ranged-support" && ["assault", "sniper", "blast"].includes(weapon.weaponFamily ?? "");
    const reserve = ranged ? Math.max(0, candidate.cost - (source.energy.en - candidate.cost)) * .6 : 0;
    result[index] = { ...candidate, score: candidate.score + support + (ranged ? 10 : 0) - reserve };
  }
  return result.sort((a, b) => (robotBattleIsAlly(source) ? Number(b.missionTarget??false)-Number(a.missionTarget??false) : 0)||b.score - a.score || a.cost - b.cost || (a.packet.targets[0]!.entityId < b.packet.targets[0]!.entityId ? -1 : a.packet.targets[0]!.entityId > b.packet.targets[0]!.entityId ? 1 : a.weaponId < b.weaponId ? -1 : a.weaponId > b.weaponId ? 1 : 0));
}
function chooseRobotNpcSpecial(s: RobotBattleCoreState, source: RobotBattleUnit, normalScore: number) {
  if ((source.kind !== "medium" && source.kind !== "heavy") || source.energy.en <= 0) return null;
  const scoreTarget = (weaponId: string, id: string, hp: number, damage: number, unit?: RobotBattleUnit) => {
    const priority = robotEarlyNpcTargetPriority(s, source, id) ? ROBOT_NPC_MISSION_TARGET_BONUS : 0;
    const slows = weaponId === "impact-breaker" && unit && damage < hp && unit.stats.mov > 1 &&
      !unit.weaponDebuffs?.some(debuff => debuff.stat === "mov" && debuff.delta < 0);
    return Math.min(hp, damage) + priority + (slows ? Math.ceil(damage / 3) : 0) + (unit
      ? (damage >= hp ? (robotBattleIsAlly(source) ? 1000 : 300) : 0) + getRobotNpcDefensiveTargetBonus(s, source, unit) + getRobotNpcEnemyTargetAdjustment(source, unit)
      : 500);
  };
  const options = source.parts.flatMap(part =>
    part.level >= 9 && isRobotGeneralEnemySpecialWeapon(part.partId) ? getRobotEnemySpecialOptions(s, part.partId) : []);
  const preferred = options.map(option => ({
    ...option, score: option.damage.reduce((total, hit) =>
      total + scoreTarget(option.weaponId, hit.target.id, hit.target.hp, hit.damage, hit.target.unit), 0),
  })).sort((a, b) => b.score - a.score || a.cost - b.cost)[0];
  return preferred && preferred.score > normalScore ? preferred : null;
}
function goal(s: RobotBattleCoreState, unit: RobotBattleUnit): { cell: RobotPosition; hold: boolean } {
  const order = s.ai.instructions[unit.id];
  if (order?.tacticId === "defend-location" || order?.tacticId === "advance-to-location") return { cell: order.cell, hold: true };
  if (order?.tacticId === "escort-specific-ally" || order?.tacticId === "focus-attack") {
    const target = getRobotBattleUnit(s, order.targetUnitId);
    if (target.hp > 0 && target.position) return { cell: target.position!, hold: order.tacticId === "escort-specific-ally" };
  }
  const early=getRobotEarlyNpcGoal(s,unit);if(early)return early;
  const targets = !robotBattleIsAlly(unit) ? getRobotBattleFacilities(s).filter(f => f.hp > 0).flatMap(f => f.cells) : [];
  const cells = targets.length ? targets : s.units.filter(u => u.hp > 0 && robotBattleIsAlly(u) !== robotBattleIsAlly(unit) && u.position).map(u => u.position!);
  const nearest = [...cells].sort((a, b) => distance(unit.position!, a) - distance(unit.position!, b) || a.y - b.y || a.x - b.x)[0];
  return { cell: nearest ?? unit.position!, hold: false };
}
/** Deterministic tactical choice, with legal movement and real attack packets.
 * Members move individually in fixed actor-ID order; all attacks use the final
 * common pre-damage state. Auto and manual instruction modes use this function.
 */
export function planRobotNpcTurn(s: RobotBattleCoreState) {
  const actor = getRobotBattleActor(s);
  if (actor.unitIds.some(id => getRobotBattleUnit(s, id).kind === "controlled")) throw new Error("NPC actor required");
  let next = s;
  const movedIds: string[] = [];
  for (const id of actor.unitIds.filter(id => getRobotBattleUnit(s, id).hp > 0)) {
    const unit = getRobotBattleUnit(next, id); if(unit.hp===0)continue;
    const objective = goal(next, unit);
    const missionPosition = getRobotEarlyNpcGoal(next, unit) !== null || !!next.ai.instructions[id] && next.ai.instructions[id]!.tacticId !== "free-action";
    const m02Enemy=next.key.missionNumber===2&&!robotBattleIsAlly(unit),anchor=m02Enemy?getRobotM02GuardAnchor(next,id):null;
    const m09Boss=next.key.missionNumber===9&&unit.kind==="boss";
    const formationAi=unit.kind==="friendly-ai"&&next.ai.allowFormations===true;
    const forecast=m02Enemy?createRobotM02Forecast(next):null,commandUtility=m02Enemy&&unit.kind==="boss"?forecast!.commandUtility(next):null;
    const moves = getRobotBattleLegalMoves(next, id);
    const route = moves.length && !robotBattleIsAlly(unit) && !m02Enemy && !m09Boss ? getRobotNpcRouteDistance(next, unit, objective) : null;
    const options = [unit.position!, ...moves.map(m => m.destination)].map(cell => {
      const virtual = { ...next, units: next.units.map(u => u.id === id ? { ...u, position: cell } : u) };
      const source = getRobotBattleUnit(virtual, id);
      const attack = getRobotNpcAttackCandidates(virtual, source)[0];
      const special = chooseRobotNpcSpecial(virtual, source, attack?.score ?? 0);
      const incoming=formationAi?getRobotFriendlyIncoming(virtual,id):forecast?.incoming(virtual,id)??0;
      const formation=formationAi&&incoming<unit.hp?getRobotFormationPositionValue(virtual,id):0;
      return { cell, formation, clearance: robotNpcConvoyClearance(next, unit, cell), early:robotEarlyNpcCellPreference(next,unit,cell),missionTarget:attack?.missionTarget??false,score: Math.max(special?.score ?? attack?.score ?? 0,commandUtility ?? 0) + getRobotFriendlyPositionValue(virtual, source),incoming,lethal:incoming>=unit.hp,distance:route ? route(cell) ?? Infinity : distance(cell,anchor??objective.cell),escape:m09Boss?robotM09CommanderEscapeScore(next,cell):0,stay: sameRobotCoreCell(cell, unit.position!) };
    });
    // Friendly instructions and combat utility must not pin a helper to a data
    // tile. Enter it only for an otherwise unavailable normal attack; once on
    // it (including after an enemy push), vacate on the next movable turn.
    const dataCells = unit.kind === "friendly-ai" ? getRobotFriendlyDataInteractionCells(next) : [];
    if (dataCells.length) {
      const blocksData = (cell: RobotPosition) => dataCells.some(p => sameRobotCoreCell(p, cell));
      const free = options.filter(o => !blocksData(o.cell));
      if (free.length) {
        const mustClear = blocksData(unit.position!) || free.some(o => o.score > 0);
        for (let i = options.length - 1; i >= 0; i--) {
          const option = options[i]!;
          if (blocksData(option.cell) && (mustClear || option.stay || option.score <= 0)) options.splice(i, 1);
        }
      }
    }
    options.sort((a, b) => (m09Boss?b.escape-a.escape:0)||b.clearance-a.clearance||(formationAi?Number(a.lethal)-Number(b.lethal):0)||b.early[0]-a.early[0]||b.early[1]-a.early[1]||(robotBattleIsAlly(unit)?Number(b.missionTarget)-Number(a.missionTarget):0)||(m02Enemy ? Number(a.lethal)-Number(b.lethal)||b.score-a.score||a.incoming-b.incoming||a.distance-b.distance : objective.hold ? a.distance - b.distance || b.score - a.score || b.formation-a.formation : b.score - a.score || (missionPosition ? a.distance-b.distance || b.formation-a.formation : b.formation-a.formation || a.distance-b.distance)) || Number(b.stay) - Number(a.stay) || a.cell.y - b.cell.y || a.cell.x - b.cell.x);
    const chosen = options[0]!.cell;
    if (!sameRobotCoreCell(chosen, unit.position!)) {
      const path=moves.find(m=>sameRobotCoreCell(m.destination,chosen))!.path;
      const moved=moveRobotThroughHazards({...next,units:next.units.map(u=>u.id===id?{...u,energy:recordRobotEnergyMove(u.energy,"ordinary")}:u)},id,path,s.id+":npc-move:"+s.actionIds.length+":"+id,true);
      next={...moved.state,...(moved.events.length?{priorDamage:[...(next.priorDamage??[]),...moved.events]}:{})};
      movedIds.push(id);
      const reaction = applyRobotReactions(next, { kind: "move", unitId: id }, s.id + ":npc-move:" + s.actionIds.length + ":" + id);
      next = settleRobotBattleConsequences(next, reaction.state.units, [], { ...reaction.state, attackIds: [...new Set([...next.attackIds, ...reaction.state.attackIds, ...reaction.events.map(e => e.attackId)])], ...(reaction.events.length ? { priorDamage: [...(next.priorDamage ?? []), ...reaction.events] } : {}) });
      if (getRobotBattleResult(next).result !== "ongoing") break;
    }
  }
  const choices = actor.unitIds.filter(id => getRobotBattleUnit(next, id).hp > 0).map(id => ({ unitId: id, attack: getRobotNpcAttackCandidates(next, getRobotBattleUnit(next, id))[0] ?? null }));
  return { stateAfterMoves: next, choices, movedIds };
}
export function commitRobotNpcTurn(s: RobotBattleCoreState, identity: { readonly actionId: string; readonly turnId: string }): RobotBattleCoreState {
  if (!requireRobotBattleInput(s, identity.actionId, identity.turnId)) return s;
  if (s.objective.kind === "m30-giant" && getRobotBattleActor(s).unitIds[0] === ROBOT_M30_GIANT_ID) {
    return commitRobotM30GiantTurn(s, identity);
  }
  // M09's disengage is an alternative full action, not a free move after attacking.
  // Check proximity before an ordinary flee moves the pursuer out of skill range.
  const immediateDisengage=getRobotM09NpcDisengage(s);
  if(immediateDisengage)return commitRobotBattleBossCommand(s,{...identity,context:immediateDisengage});
  const plan = planRobotNpcTurn(s), actor = getRobotBattleActor(s);
  if (!plan.choices.length || getRobotBattleResult(plan.stateAfterMoves).result !== "ongoing") {
    const next = { ...plan.stateAfterMoves, units: plan.stateAfterMoves.units.map(u => actor.unitIds.includes(u.id) && u.hp > 0 ? { ...u, energy: { ...u.energy, action: { kind: "other" as const, energyCost: 0 } } } : u) };
    return recordRobotBattleAction(finishRobotBattleTurn(next), identity.actionId, actor.id + "：移動後の反応解決");
  }
  const source = getRobotBattleUnit(plan.stateAfterMoves, actor.unitIds[0]!);
  const disengage=getRobotM09NpcDisengage(plan.stateAfterMoves);
  if(disengage)return commitRobotBattleBossCommand(plan.stateAfterMoves,{...identity,context:disengage});
  const commandUtility=getRobotM02CommandUtility(plan.stateAfterMoves);
  if(commandUtility!==null&&commandUtility>0&&commandUtility>(plan.choices[0]?.attack?.score??0))return commitRobotBattleBossCommand(plan.stateAfterMoves,identity);
  const special = chooseRobotNpcSpecial(plan.stateAfterMoves, source, plan.choices[0]?.attack?.score ?? 0);
  if (special) return commitRobotExpansionSpecial(plan.stateAfterMoves, {
    ...identity, weaponId: special.weaponId, targetIds: special.targetIds,
  }, true);
  const next = { ...plan.stateAfterMoves, units: plan.stateAfterMoves.units.map(u => plan.choices.some(c => c.unitId === u.id && c.attack === null) ? { ...u, defended: true } : u) };
  const packets = plan.choices.flatMap((c, i) => c.attack ? [{ ...c.attack.packet, id: identity.actionId + ":hit:" + i }] : []);
  const normal = commitRobotBattleBatch(next, { ...identity, attacks: packets, burns: plan.choices.flatMap(c => c.attack ? getRobotNormalWeaponBurns(next, getRobotBattleUnit(next, c.unitId), c.attack.weaponId, [c.attack.packet]) : []), displacements: plan.choices.flatMap(c => c.attack?.displacement ? [c.attack.displacement] : []), summary: actor.id + (plan.movedIds.length ? "：移動／" : "：") + (packets.length ? "通常攻撃" : "防御"), members: plan.choices.map(c => ({ unitId: c.unitId, action: { kind: c.attack ? "normal-attack" : "other", energyCost: c.attack?.cost ?? 0 } })), ...(actor.unitIds.length === 1 && plan.choices[0]?.attack ? { swordUse: { attack: "normal", attackWeaponIds: [plan.choices[0].attack.weaponId] } } : {}) });
  if (source.kind !== "friendly-ai" || source.statuses.length) return normal;
  const selected = chooseRobotFriendlyAction(plan.stateAfterMoves, source, identity, normal);
  if (!plan.movedIds.length || s.ai.instructions[source.id]?.tacticId && s.ai.instructions[source.id]?.tacticId !== "free-action") return selected.state;
  const standing = getRobotBattleUnit(s, source.id);
  if (robotNpcConvoyClearance(s, standing, source.position!) > robotNpcConvoyClearance(s, standing, standing.position!)) return selected.state;
  if (robotNpcDataClearance(s, standing, source.position!) > robotNpcDataClearance(s, standing, standing.position!)) return selected.state;
  const from = robotEarlyNpcCellPreference(s, standing, standing.position!);
  const to = robotEarlyNpcCellPreference(s, standing, source.position!);
  if (from[0] < to[0] || from[1] < to[1]) return selected.state;
  // Compare against a legal action from the original tile before moving away
  // from an already available formation, combo, or multi-target attack.
  const attack = getRobotNpcAttackCandidates(s, standing)[0];
  const stationary = { ...s, units: s.units.map(u => u.id === standing.id && !attack ? { ...u, defended: true } : u) };
  const baseline = commitRobotBattleBatch(stationary, { ...identity, summary: standing.name + (attack ? "：通常攻撃" : "：防御"),
    attacks: attack ? [{ ...attack.packet, id: identity.actionId + ":hit:0" }] : [],
    burns: attack ? getRobotNormalWeaponBurns(s, standing, attack.weaponId, [attack.packet]) : [],
    members: [{ unitId: standing.id, action: { kind: attack ? "normal-attack" : "other", energyCost: attack?.cost ?? 0 } }],
    ...(attack?.displacement ? { displacements: [attack.displacement] } : {}),
    ...(attack ? { swordUse: { attack: "normal", attackWeaponIds: [attack.weaponId] } } : {}),
  });
  const stay = chooseRobotFriendlyAction(s, standing, identity, baseline);
  return stay.state !== baseline && stay.score > selected.score - Math.max(0, standing.hp - source.hp) &&
    getRobotFriendlyIncoming(s, standing.id) < standing.hp ? stay.state : selected.state;
}

/** Role preferences are subordinate to mission/convoy/data clearance and explicit hold orders. */
export function getRobotFriendlyPositionValue(s: RobotBattleCoreState, source: RobotBattleUnit): number {
  if (!source.friendlyRole || !source.position) return 0;
  const enemies = s.units.filter(u => !robotBattleIsAlly(u) && u.hp > 0 && u.position);
  if (!enemies.length) return 0;
  const nearest = Math.min(...enemies.map(u => distance(source.position!, u.position!)));
  if (source.friendlyRole === "frontline-support") return -Math.min(12, nearest) * 5;
  const weapon = source.parts.map(p => resolveRobotBasicPart(p.partId, p.level)).find(p => ["assault", "sniper", "blast"].includes(p.weaponFamily ?? ""));
  if (!weapon?.range) return 0;
  const minimum = Math.max(3, weapon.range.min);
  return -Math.max(0, minimum - nearest) * 12 - Math.max(0, nearest - weapon.range.max) * 4;
}
