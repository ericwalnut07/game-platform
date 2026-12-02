import { getRobotFriendlyMissionLevels } from "../../src/games/robot-tactics/friendlyLevels";
import { expect, it } from "vitest";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState, createRobotFormalReinforcement, createRobotExpansionStageEnemyUnits } from "../../src/games/robot-tactics/stageDeployment";
import { advanceRobotBattleRound, beginRobotBattleTurn, decodeRobotBattleCore, getRobotBattleActor, getRobotBattleResult, getRobotBattleStructures, getRobotBattleUnit, robotBattleIsAlly, robotBattleTurnId, type RobotBattleCoreState } from "../../src/games/robot-tactics/battleState";
import { reconcileRobotEarlyMission, robotMissionDataId } from "../../src/games/robot-tactics/earlyMissions";
import { getRobotStagePlan } from "../../src/games/robot-tactics/stageCatalog";
import { addRobotHazard, moveRobotThroughHazards } from "../../src/games/robot-tactics/hazards";
import { getRobotEnemyCoreLevel } from "../../src/games/robot-tactics/enemyCoreLevels";
import { robotBattleJson, robotFormalRuntime } from "../../src/games/robot-tactics/formalRuntime";
import { commitRobotNpcTurn, getRobotFriendlyPositionValue } from "../../src/games/robot-tactics/battleNpc";
import { getRobotFriendlyPresetPlan, getRobotFriendlyWeaponIds, ROBOT_OFFICIAL_FRIENDLY_PRESETS } from "../../src/games/robot-tactics/friendlyPresets";
import { getRobotFriendlyInspection } from "../../src/games/robot-tactics/friendlyInspection";
import { getRobotPartyEquipmentPlan, listRobotAddonIds, listRobotBasicPartIds, listRobotFrameIds, resolveRobotBasicPart } from "../../src/games/robot-tactics/equipment";
import { getRobotExpansionStagePlan } from "../../src/games/robot-tactics/expansionStageCatalog";
import { getRobotExpansionEnemyPlan } from "../../src/games/robot-tactics/expansionEnemyPresets";
const basicParty = createRobotOfflineProgress().party;
const departure = (missionNumber = 21, difficulty: "easy" | "normal" | "hard" = "normal", boosters = 0) => ({
  battleId: `integrated:${missionNumber}:${difficulty}`, key: { missionNumber, difficulty },
  party: basicParty.map((c, i) => ({ ...c, coreLevel: 41, addons: [...(i === 0 ? [{ partId: "proximity-mine" }] : []), ...(i < boosters ? [{ partId: "friendly-ai-boost" }] : [])] })),
});
function planParty(boosters = 0) { return getRobotPartyEquipmentPlan(departure(21,"normal",boosters).party, { frames: listRobotFrameIds(), basicParts: listRobotBasicPartIds(), addons: listRobotAddonIds() }); }

it.each(["normal", "hard"] as const)("M21 %s real event reinforcement triggers mines, restores old core metadata and completes an autonomous turn", difficulty => {
  const d = departure(21, difficulty), stage = getRobotStagePlan(d.key);
  let s = createRobotFormalBattleState(d);
  if (s.objective.kind !== "early") throw new Error("M21 required");
  s = reconcileRobotEarlyMission({ ...s, objective: { kind: "early", state: { ...s.objective.state, data: { ...s.objective.state.data!, collectedRound: 1, carrierId: "core-a", cell: null } } }, units: s.units.map(u => u.id === "core-a" ? { ...u, carriedObjectiveId: robotMissionDataId(21) } : u) });
  s = advanceRobotBattleRound({ ...s, turn: { ...s.turn, actedActorIds: s.actors.map(a => a.id) } }, spawn => createRobotFormalReinforcement(stage, spawn));
  const id = "playtest-m21-reinforcement", target = getRobotBattleUnit(s, id);
  expect(target.coreLevel).toBe(stage.referenceEnemyCoreLevel);
  const legacy = { ...s, units: s.units.map(u => { if (robotBattleIsAlly(u)) return u; const { coreLevel: _coreLevel, ...old } = u; return old; }) };
  const restored = decodeRobotBattleCore(robotBattleJson(legacy));
  robotFormalRuntime.validate(robotBattleJson(restored), d);
  expect(getRobotBattleUnit(restored,id).coreLevel).toBe(stage.referenceEnemyCoreLevel);
  const z = addRobotHazard(restored, "proximity-mine", "core-a", target.position!, "m21-mine");
  const hit = moveRobotThroughHazards(z, id, [target.position!], "m21");
  expect(hit.events[0]!.damage).toBe(25 + stage.referenceEnemyCoreLevel!);
  expect(getRobotBattleUnit(hit.state,id).hp).toBe(target.hp - hit.events[0]!.damage!);
  const { initiative: _initiative, ...free } = hit.state;
  const opened = beginRobotBattleTurn(free, "friendly-1");
  expect(() => commitRobotNpcTurn(opened, { actionId: "m21-friend", turnId: robotBattleTurnId(opened) })).not.toThrow();
  expect(decodeRobotBattleCore(robotBattleJson(hit.state)).hazards!.zones).toEqual([]);
});

it("M21 friendly auto push detonates a mine on an old additional reinforcement without interruption",()=>{
  const d=departure(21,"normal"), stage=getRobotStagePlan(d.key);
  let base=createRobotFormalBattleState(d);
  if(base.objective.kind!=="early")throw new Error("M21 required");
  base=reconcileRobotEarlyMission({...base,objective:{kind:"early",state:{...base.objective.state,data:{...base.objective.state.data!,collectedRound:1,carrierId:"core-a",cell:null}}},units:base.units.map(u=>u.id==="core-a"?{...u,carriedObjectiveId:robotMissionDataId(21)}:u)});
  base=advanceRobotBattleRound({...base,turn:{...base.turn,actedActorIds:base.actors.map(a=>a.id)}},spawn=>createRobotFormalReinforcement(stage,spawn));
  const {coreLevel:_core,...legacySpec}=getRobotBattleUnit(base,"playtest-m21-reinforcement");
  const candidate=[] as {x:number;y:number}[];
  for(let y=2;y<base.board.height-2;y++)for(let x=2;x<base.board.width-4;x++)candidate.push({x,y});
  const blocked=[...base.board.walls,...getRobotBattleStructures(base),...base.units.flatMap(u=>u.position?[u.position]:[])];
  const origin=candidate.find(p=>[0,1,2,3].every(step=>!blocked.some(b=>b.x===p.x+step&&b.y===p.y))&&base.units.filter(u=>!robotBattleIsAlly(u)).every(u=>Math.max(Math.abs(u.position!.x-p.x),Math.abs(u.position!.y-p.y))>3))!;
  expect(origin).toBeDefined();
  const target={...legacySpec,hp:1000,maxHp:1000,position:{x:origin.x+1,y:origin.y},energy:legacySpec.energy};
  const {initiative:_initiative,...free}=base;
  const s=beginRobotBattleTurn({...free,units:base.units.map(u=>u.id===target.id?target:u.id==="friendly-1"?{...u,position:origin,movement:null,parts:[{partId:"heavy-hammer",level:1},{partId:"light-pistol",level:1}]}:u)},"friendly-1");
  const mine=addRobotHazard(s,"proximity-mine","core-a",{x:origin.x+3,y:origin.y},"auto-push-mine");
  const after=commitRobotNpcTurn(mine,{actionId:"auto-push",turnId:robotBattleTurnId(mine)});
  expect(after.latest!.damage.some(e=>e.targetId===target.id&&e.effectKind==="special:mine"&&e.damage===25+stage.referenceEnemyCoreLevel!)).toBe(true);
  expect(after.actionIds).toContain("auto-push");
});

it("all initial, scheduled, event, additional and expansion general enemies carry the canonical core reference", () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) for (let missionNumber = 1; missionNumber <= 30; missionNumber++) {
    const s = createRobotFormalBattleState(departure(missionNumber,difficulty), undefined, undefined, missionNumber === 30);
    for (const u of s.units.filter(u => !robotBattleIsAlly(u))) expect(u.coreLevel, `${missionNumber} ${difficulty} ${u.id}`).toBe(getRobotEnemyCoreLevel(s,u));
    const stage = getRobotStagePlan(s.key);
    for (const wave of stage.reinforcements) for (const u of createRobotFormalReinforcement(stage, { squadId: wave.squad.id, cells: wave.squad.cells.map(cell => ({ x: cell.charCodeAt(0)-65, y: Number(cell.slice(1))-1 })) })) expect(u.coreLevel).toBe(wave.squad.enemyCoreLevel);
  }
  for (const difficulty of ["hardest", "inferno"] as const) for (const missionNumber of [1,7,14,21,30]) {
    const key = { difficulty, missionNumber }, plan = getRobotExpansionStagePlan(key);
    for (const entry of [...plan.initialEnemies, ...plan.reinforcements.flatMap(w => w.members)].filter(u => u.kind !== "boss")) {
      const units = createRobotExpansionStageEnemyUnits(plan.base, key, entry);
      for (const u of units) {
        const core = createRobotFormalBattleState(departure(missionNumber,"hard"), false, difficulty, missionNumber === 30);
        const { coreLevel: _coreLevel, ...old } = u;
        expect(getRobotEnemyCoreLevel(core,old)).toBe(u.coreLevel);
        expect(u.coreLevel).toBe(getRobotExpansionEnemyPlan(key, { kind: "solo", modelId: "medium-mobile-B" }).referenceCoreLevel);
        const hit = moveRobotThroughHazards(addRobotHazard({ ...core, units: [...core.units.filter(v=>v.id!==u.id),u] },"proximity-mine","core-a",u.position!,"expansion-mine"),u.id,[u.position!],"expansion");
        expect(hit.events[0]!.damage).toBe(25+u.coreLevel!);
      }
    }
  }
});

it("new base sorties use exactly two official roles and fixed difficulty weapon kinds; legacy checkpoints remain valid", () => {
  for (const difficulty of ["easy", "normal", "hard"] as const) for (let m=1;m<=30;m++) {
    const d=departure(m,difficulty), s=createRobotFormalBattleState(d,undefined,undefined,m===30);
    expect(s.friendlyPresetVersion).toBe(2);
    const friends=s.units.filter(u=>u.kind==="friendly-ai");
    expect(friends.map(u=>u.friendlyRole)).toEqual(ROBOT_OFFICIAL_FRIENDLY_PRESETS);
    for(const u of friends) {
      expect(u.parts.filter(p=>resolveRobotBasicPart(p.partId,p.level).slot==="weapon").map(p=>p.partId)).toEqual(getRobotFriendlyWeaponIds(u.friendlyRole!,difficulty));
      const detail=getRobotFriendlyInspection(s,d,u);
      expect(detail.coreLevel).toBe(getRobotStagePlan(d.key).referenceEnemyCoreLevel);
      expect(detail.capUsed).toBeLessThanOrEqual(detail.capLimit);
      expect(detail.stats.find(v=>v.key==="hp")!.final).toBe(u.maxHp);
    }
    robotFormalRuntime.validate(robotBattleJson(s),d);
    const legacy=createRobotFormalBattleState(d,undefined,undefined,m===30,false);
    expect(legacy.friendlyPresetVersion).toBeUndefined();
    robotFormalRuntime.validate(robotBattleJson(legacy),d);
  }
});

it("explicit high core/equipment inputs use Lv100/Lv20 growth, adopted weapon sets and no unnecessary CAP reductions",()=>{
  for(const [difficulty,levels,parts] of [["hardest",[42,61],[9,13]],["inferno",[62,81],[14,18]]] as const) for(const role of ROBOT_OFFICIAL_FRIENDLY_PRESETS) for(const [index,referenceCoreLevel] of levels.entries()) {
    const plan=getRobotFriendlyPresetPlan({presetId:role,referenceCoreLevel,equipmentLevel:parts[index]!,difficulty,playerParty:planParty()});
    expect(plan.blockingIssues).toEqual([]); expect(plan.capLimit).toBe(100+5*(referenceCoreLevel-1));
    expect(Object.values(plan.basic!).every(p=>p.level===parts[index])).toBe(true);
    expect([plan.basic!.weapon1.id,plan.basic!.weapon2.id]).toEqual(getRobotFriendlyWeaponIds(role,difficulty));
    expect(plan.capUsed).toBeLessThanOrEqual(plan.capLimit!);
  }
  expect(getRobotFriendlyPresetPlan({presetId:"frontline-support",referenceCoreLevel:100,equipmentLevel:20,difficulty:"inferno",playerParty:planParty()}).readyForStatUse).toBe(true);
});

it.each([0,1,2,3])("shared boost breakdown with %s boosters rounds once, excludes MOV and survives reload",boosters=>{
  const d=departure(21,"hard",boosters), s=createRobotFormalBattleState(d), restored=decodeRobotBattleCore(robotBattleJson(s));
  for(const u of restored.units.filter(u=>u.kind==="friendly-ai")) {
    const detail=getRobotFriendlyInspection(restored,d,u);
    expect(detail.boostPercent).toBe(boosters*5);
    for(const stat of detail.stats) expect(stat.final).toBe(stat.key==="mov"?stat.base:Math.round(stat.base*(1+boosters*.05)));
    expect(detail.stats.find(v=>v.key==="mov")!.increase).toBe(0);
    expect(detail.equipment).toHaveLength(6);
  }
});

it("role positioning favors frontline approach and ranged standoff without modifying legacy AI",()=>{
  const s=createRobotFormalBattleState(departure()), friend=getRobotBattleUnit(s,"friendly-1"), enemy=s.units.find(u=>!robotBattleIsAlly(u))!;
  const base:RobotBattleCoreState={...s,units:[enemy,friend]};
  const test=(role:typeof ROBOT_OFFICIAL_FRIENDLY_PRESETS[number],offset:number)=>getRobotFriendlyPositionValue(base,{...friend,friendlyRole:role,position:{x:enemy.position!.x+offset,y:enemy.position!.y},parts:[{partId:"precision-rifle",level:1}]});
  expect(test("frontline-support",1)).toBeGreaterThan(test("frontline-support",5));
  expect(test("ranged-support",3)).toBeGreaterThan(test("ranged-support",1));
  expect(test("ranged-support",3)).toBeGreaterThan(test("ranged-support",7));
  const {friendlyRole:_role,...legacy}=friend; expect(getRobotFriendlyPositionValue(base,legacy)).toBe(0);
});

it("all 60 expanded sorties use adopted linear core levels and six-mission equipment bands, including reload",()=>{
  for(const difficulty of ["hardest","inferno"] as const) for(let m=1;m<=30;m++) {
    const d={...departure(m,"hard"),expansionDifficulty:difficulty}, s=createRobotFormalBattleState(d,false,difficulty,m===30);
    const levels=getRobotFriendlyMissionLevels(d.key,difficulty);
    expect(levels.coreLevel).toBe(Math.round((difficulty==="hardest"?42:62)+19*(m-1)/29));
    expect(levels.partLevel).toBe((difficulty==="hardest"?9:14)+Math.floor((m-1)/6));
    expect(s.units.filter(u=>u.kind==="friendly-ai").map(u=>u.friendlyRole)).toEqual(ROBOT_OFFICIAL_FRIENDLY_PRESETS);
    for(const u of s.units.filter(u=>u.kind==="friendly-ai")) {
      expect(u.coreLevel).toBe(levels.coreLevel);
      const detail=getRobotFriendlyInspection(s,d,u);
      expect(detail.difficulty).toBe(difficulty); expect(detail.partLevel).toBe(levels.partLevel);
      expect(detail.capUsed).toBeLessThanOrEqual(detail.capLimit);
      expect(u.parts.every(p=>p.level===levels.partLevel)).toBe(true);
      expect(u.parts.filter(p=>resolveRobotBasicPart(p.partId,p.level).slot==="weapon").map(p=>p.partId)).toEqual(getRobotFriendlyWeaponIds(u.friendlyRole!,difficulty));
    }
    robotFormalRuntime.validate(robotBattleJson(decodeRobotBattleCore(robotBattleJson(s))),d);
    const legacy=createRobotFormalBattleState(d,false,difficulty,m===30,false);
    robotFormalRuntime.validate(robotBattleJson(legacy),d);
  }
});

it("Normal M02/M03 minimize non-weapon level reductions and retain the priority part on ties",()=>{
  for(const missionNumber of [2,3]) for(const role of ROBOT_OFFICIAL_FRIENDLY_PRESETS) {
    const levels=getRobotFriendlyMissionLevels({missionNumber,difficulty:"normal"});
    const plan=getRobotFriendlyPresetPlan({presetId:role,referenceCoreLevel:levels.coreLevel,equipmentLevel:levels.partLevel,difficulty:"normal",playerParty:planParty()});
    const basic=plan.basic!, slots=["engine","armor","control","special"] as const;
    const weapons=basic.weapon1.cap!+basic.weapon2.cap!;
    expect(basic.weapon1.level).toBe(levels.partLevel); expect(basic.weapon2.level).toBe(levels.partLevel);
    const candidates: {loss:number; priority:number}[]=[];
    for(let e=1;e<=levels.partLevel;e++)for(let a=1;a<=levels.partLevel;a++)for(let c=1;c<=levels.partLevel;c++)for(let x=1;x<=levels.partLevel;x++) {
      const levelsHere=[e,a,c,x],cost=slots.reduce((n,slot,i)=>n+resolveRobotBasicPart(basic[slot].id,levelsHere[i]!).cap!,weapons);
      if(cost<=plan.capLimit!)candidates.push({loss:levels.partLevel*4-e-a-c-x,priority:role==="frontline-support"?a:e});
    }
    const min=Math.min(...candidates.map(v=>v.loss));
    expect(slots.reduce((n,slot)=>n+levels.partLevel-basic[slot].level,0)).toBe(min);
    expect(basic[role==="frontline-support"?"armor":"engine"].level).toBe(Math.max(...candidates.filter(v=>v.loss===min).map(v=>v.priority)));
  }
});

it("high-difficulty CAP usage agrees with the adopted equipment ranges",()=>{
  for(const [difficulty,partLevels,expected] of [["hardest",[9,13],[[229,257],[236,263]]],["inferno",[14,18],[[277,301],[283,307]]]] as const) {
    for(const [index,role] of ROBOT_OFFICIAL_FRIENDLY_PRESETS.entries()) {
      const caps=partLevels.map(equipmentLevel=>getRobotFriendlyPresetPlan({presetId:role,referenceCoreLevel:difficulty==="hardest"?42:62,equipmentLevel,difficulty,playerParty:planParty()}).capUsed);
      expect(caps).toEqual(expected[index]);
    }
  }
});

it.each(["easy","normal","hard","hardest","inferno"] as const)("M21 %s short real AI/save smoke completes allied and enemy turns",difficulty=>{
  const expansion=difficulty==="hardest"||difficulty==="inferno"?difficulty:undefined;
  const d={...departure(21,expansion?"hard":difficulty as "easy"|"normal"|"hard"),...(expansion?{expansionDifficulty:expansion}:{})};
  let snapshot=robotFormalRuntime.create(d), friendlyActions=0;
  for(let i=0;i<24;i++) {
    const s=decodeRobotBattleCore(snapshot);if(getRobotBattleResult(s).result!=="ongoing")break;
    const actor=getRobotBattleUnit(s,getRobotBattleActor(s).unitIds[0]!);
    if(actor.kind==="friendly-ai")friendlyActions++;
    const result=robotFormalRuntime.act(snapshot,{kind:actor.kind==="controlled"?"wait":"npc"},d);
    snapshot=result.snapshot;robotFormalRuntime.validate(snapshot,d);
  }
  expect(friendlyActions).toBeGreaterThanOrEqual(2);
});
