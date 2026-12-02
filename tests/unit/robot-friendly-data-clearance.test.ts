import { applyRobotDisplacement } from "../../src/games/robot-tactics/displacement";
import { expect, it } from "vitest";
import { commitRobotNpcTurn, planRobotNpcTurn } from "../../src/games/robot-tactics/battleNpc";
import { advanceRobotBattleRound, beginRobotBattleTurn, commitRobotBattleData, decodeRobotBattleCore, getRobotBattleLegalMoves, getRobotBattleUnit, robotBattleIsAlly, robotBattleTurnId, sameRobotCoreCell, type RobotBattleCoreState } from "../../src/games/robot-tactics/battleState";
import { getRobotFriendlyDataInteractionCells } from "../../src/games/robot-tactics/friendlyDataClearance";
import { robotEarlyDataTransmitCell } from "../../src/games/robot-tactics/earlyMissions";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState, createRobotFormalReinforcement } from "../../src/games/robot-tactics/stageDeployment";
import { getRobotStagePlan } from "../../src/games/robot-tactics/stageCatalog";
import { robotCellToPosition as cell, type RobotPosition } from "../../src/games/robot-tactics/movement";
import { fixtureCloseRound } from "../robot-tactics/coreFixture";

function scene(missionNumber: number, difficulty: "easy" | "normal" | "hard" = "easy", expansion?: "hardest" | "inferno") {
  const { initiative: _initiative, ...s } = createRobotFormalBattleState({ battleId: `data-clear:${missionNumber}`, key: { missionNumber, difficulty }, party: createRobotOfflineProgress().party }, undefined, expansion);
  return s;
}
function position(s: RobotBattleCoreState, id: string, destination: RobotPosition): RobotBattleCoreState {
  const origin = getRobotBattleUnit(s, id).position!;
  return { ...s, units: s.units.map(u => u.id === id ? { ...u, position: destination } :
    u.hp > 0 && u.position && sameRobotCoreCell(u.position, destination) ? { ...u, position: origin } : u) };
}
function openFriend(s: RobotBattleCoreState, destination: RobotPosition, defend = false) {
  const positioned = position(s, "friendly-1", destination);
  return beginRobotBattleTurn({ ...positioned, ai: { ...positioned.ai, ...(defend ? { mode: "manual", instructions: {
    ...positioned.ai.instructions, "friendly-1": { tacticId: "defend-location", cell: destination },
  } } : {}) } }, "friendly-1");
}
function act(s: RobotBattleCoreState) {
  return commitRobotNpcTurn(s, { actionId: "clear:" + s.turn.serial, turnId: robotBattleTurnId(s) });
}
for (const m of [7,14,21,24,27,29]) for (const difficulty of ["easy","normal","hard"] as const) {
  it(`M${m} ${difficulty}: frees pickup and transmission tiles despite defend orders and restores the result`, () => {
    const base = scene(m), pickup = getRobotFriendlyDataInteractionCells(base)[0]!;
    expect(getRobotFriendlyDataInteractionCells(base)).toEqual([pickup, robotEarlyDataTransmitCell(base.key)]);
    for (const destination of [pickup, robotEarlyDataTransmitCell(base.key)]) for (const defend of [false,true]) {
      const s = openFriend(scene(m, difficulty), destination, defend);
      const legal = getRobotBattleLegalMoves(s, "friendly-1");
      const planned = getRobotBattleUnit(planRobotNpcTurn(s).stateAfterMoves, "friendly-1").position!;
      expect(legal.some(move => sameRobotCoreCell(move.destination, planned))).toBe(true);
      const after = act(s), landed = getRobotBattleUnit(after, "friendly-1").position!;
      expect(getRobotFriendlyDataInteractionCells(s)).not.toContainEqual(landed);
      expect(decodeRobotBattleCore(JSON.parse(JSON.stringify(after)))).toEqual(after);
    }
  });
}
it.each(["hardest","inferno"] as const)("clears data tiles in %s without changing enemy AI", expansion => {
  for (const m of [7,14,21,24,27,29]) {
    const base=scene(m,"hard",expansion), terminal=robotEarlyDataTransmitCell(base.key);
    const s=openFriend(base,terminal,true);
    expect(getRobotFriendlyDataInteractionCells(s)).not.toContainEqual(getRobotBattleUnit(act(s),"friendly-1").position);
  }
});
it("never enters an empty objective tile simply to follow data, across several rounds",()=>{
  let s=scene(21); const stage=getRobotStagePlan(s.key);
  // Keep the genuine enemies and turn lifecycle; only the friendly target order is fixed.
  const terminal=robotEarlyDataTransmitCell(s.key);
  s=position(s,"friendly-1",cell("I11"));
  s={...s,ai:{...s.ai,mode:"manual",instructions:{...s.ai.instructions,"friendly-1":{tacticId:"defend-location",cell:terminal}}}};
  for(let r=0;r<3;r++) {
    const opened=beginRobotBattleTurn(s,"friendly-1"), after=act(opened);
    expect(getRobotFriendlyDataInteractionCells(after)).not.toContainEqual(getRobotBattleUnit(after,"friendly-1").position);
    const {initiative:_initiative,...next}=advanceRobotBattleRound(fixtureCloseRound(after),spawn=>createRobotFormalReinforcement(stage,spawn));
    s=next;
  }
});
it("permits an otherwise unavailable attack from a transmission tile for one turn, then vacates it after reload",()=>{
  let s=scene(7); const enemy=s.units.find(u=>!robotBattleIsAlly(u))!;
  s=position(position(s,"friendly-1",cell("I15")),enemy.id,cell("I12"));
  s={...s,units:s.units.map(u=>u.id==="friendly-1"?{...u,stats:{...u.stats,mov:2},movement:{...u.movement!,mov:2,types:["omni" as const]},parts:[{partId:"light-blade",level:1},{partId:"standard-sword",level:1}]}:
    robotBattleIsAlly(u)?{...u,position:{x:u.kind==="controlled"?u.number!-1:3,y:14}}:u.id===enemy.id?{...u,hp:999,maxHp:999}:{...u,hp:0})};
  const opened=beginRobotBattleTurn(s,"friendly-1");
  expect(getRobotBattleUnit(planRobotNpcTurn(opened).stateAfterMoves,"friendly-1").position).toEqual(cell("I13"));
  const after=decodeRobotBattleCore(JSON.parse(JSON.stringify(act(opened))));
  expect(after.latest!.damage.some(hit=>hit.sourceId==="friendly-1")).toBe(true);
  const stage=getRobotStagePlan(s.key), {initiative:_initiative,...round2}=advanceRobotBattleRound(fixtureCloseRound(after),spawn=>createRobotFormalReinforcement(stage,spawn));
  const cleared=act(beginRobotBattleTurn(round2,"friendly-1"));
  expect(getRobotFriendlyDataInteractionCells(cleared)).not.toContainEqual(getRobotBattleUnit(cleared,"friendly-1").position);
});
it("does not teleport an immobilized friend, but clears the tile once legal movement returns",()=>{
  const base=scene(21), pickup=getRobotFriendlyDataInteractionCells(base)[0]!;
  const placed=position(base,"friendly-1",pickup), source=getRobotBattleUnit(placed,"friendly-1");
  const immobile={...placed,units:placed.units.map(u=>u.id===source.id?{...u,rootedUntilOwnTurn:u.energy.ownTurn+1}:u)};
  const after=act(beginRobotBattleTurn(immobile,source.id));
  expect(getRobotBattleUnit(after,source.id).position).toEqual(pickup);
  const stage=getRobotStagePlan(base.key), {initiative:_initiative,...round2}=advanceRobotBattleRound(fixtureCloseRound(after),spawn=>createRobotFormalReinforcement(stage,spawn));
  const restored=round2;
  expect(getRobotFriendlyDataInteractionCells(restored)).not.toContainEqual(getRobotBattleUnit(act(beginRobotBattleTurn(restored,source.id)),source.id).position);
});
it("uses the current dropped-data position and releases reservations after transmission",()=>{
  const s=scene(24); if(s.objective.kind!=="early") throw new Error("early");
  const dropped={...s,objective:{...s.objective,state:{...s.objective.state,data:{...s.objective.state.data!,cell:cell("H8"),collectedRound:1}}}};
  expect(getRobotFriendlyDataInteractionCells(dropped)).toEqual([cell("H8"),robotEarlyDataTransmitCell(s.key)]);
  expect(getRobotFriendlyDataInteractionCells({...dropped,objective:{...dropped.objective,state:{...dropped.objective.state,data:{...dropped.objective.state.data!,sent:true,cell:null}}}})).toEqual([]);
  expect(getRobotFriendlyDataInteractionCells(scene(6))).toEqual([]);
});
it("a controlled robot can move onto the freed pickup tile and collect data",()=>{
  const base=scene(21), pickup=getRobotFriendlyDataInteractionCells(base)[0]!;
  const after=act(openFriend(base,pickup,true));
  const controlled=beginRobotBattleTurn(position(after,"core-a",pickup),"core-a");
  const picked=commitRobotBattleData(controlled,{actionId:"pickup-after-clear",turnId:robotBattleTurnId(controlled),kind:"pickup"});
  expect(picked.objective.kind==="early"&&picked.objective.state.data!.carrierId).toBe("core-a");
});

it("vacates a pickup tile after an actual enemy push",()=>{
  let s=scene(7); const enemy=s.units.find(u=>!robotBattleIsAlly(u))!;
  s=position(position(s,"friendly-1",cell("J2")),enemy.id,cell("J1"));
  const pushed=applyRobotDisplacement(s,{sourceId:enemy.id,targetId:"friendly-1",distance:1},"push-onto-data");
  expect(getRobotBattleUnit(pushed.state,"friendly-1").position).toEqual(cell("J3"));
  const after=act(beginRobotBattleTurn(pushed.state,"friendly-1"));
  expect(getRobotFriendlyDataInteractionCells(after)).not.toContainEqual(getRobotBattleUnit(after,"friendly-1").position);
});
it("also clears the old M30 data mission, while elimination reserves no tiles",()=>{
  const s=scene(30);
  expect(getRobotFriendlyDataInteractionCells(s)).toEqual([cell("K3"),cell("I14")]);
  const elimination=createRobotFormalBattleState({battleId:"new-m30",key:s.key,party:createRobotOfflineProgress().party},undefined,undefined,true);
  expect(getRobotFriendlyDataInteractionCells(elimination)).toEqual([]);
  const after=act(openFriend(s,cell("I14"),true));
  expect(getRobotFriendlyDataInteractionCells(after)).not.toContainEqual(getRobotBattleUnit(after,"friendly-1").position);
});
