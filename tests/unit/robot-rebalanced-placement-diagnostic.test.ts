import { expect, it } from "vitest";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState } from "../../src/games/robot-tactics/stageDeployment";
import {
  commitRobotBattleDefend, getRobotBattleActor, getRobotBattleFacilities,
  getRobotBattleResult, getRobotBattleUnit, robotBattleTurnId, decodeRobotBattleCore,
} from "../../src/games/robot-tactics/battleState";
import { commitRobotNpcTurn } from "../../src/games/robot-tactics/battleNpc";
import { scheduleRobotFormalBattle, robotFormalRuntime } from "../../src/games/robot-tactics/formalRuntime";
import { robotCellToPosition } from "../../src/games/robot-tactics/movement";
import { getRobotStagePlan } from "../../src/games/robot-tactics/stageCatalog";

type Difficulty = "hardest" | "inferno";
type Coordinates = Readonly<Record<string,string>>;
const positions: Readonly<Record<string,Coordinates>>={
  "M05-current":{},
  "M05-all-left": {
    "expansion-medium-mobile":"A1","route-assault:1":"B5","route-assault:2":"C5",
    "route-assault:3":"D5","convoy-hunter":"A6"
  },
  "M05-flank-center": {
    "expansion-medium-mobile":"F4","route-assault:1":"D6","route-assault:2":"E6",
    "route-assault:3":"F6","convoy-hunter":"O6"
  },
  "M05-flank-upper": {
    "expansion-medium-mobile":"C5","route-assault:1":"E6","route-assault:2":"F6",
    "route-assault:3":"G6","convoy-hunter":"O6"
  },
  "M05-south-flank": {
    "expansion-medium-mobile":"E4","route-assault:1":"F7","route-assault:2":"G7",
    "route-assault:3":"H7","convoy-hunter":"O6"
  },
  "M08-current":{},
  "M08-medium-A1":{"expansion-medium-mobile":"A1"},
  "M08-medium-Q1":{"expansion-medium-mobile":"Q1"},
  "M08-both-sides":{"expansion-medium-mobile":"A1","center-fire-support":"Q3"}
};
function validatePlacement(state:ReturnType<typeof createRobotFormalBattleState>,changes:Coordinates){
 const board=state.board;
 const units=state.units.map(u=>changes[u.id] ? {...u,position:robotCellToPosition(changes[u.id])}:u);
 const occupied=new Set<string>();
 for(const u of units){
  if(!u.position || u.hp===0)continue;
  const {x,y}=u.position,k=`${x},${y}`;
  expect(x).toBeGreaterThanOrEqual(0);expect(y).toBeGreaterThanOrEqual(0);
  expect(x).toBeLessThan(board.width);expect(y).toBeLessThan(board.height);
  expect(board.walls.some(w=>w.x===x&&w.y===y)).toBe(false);
  expect(occupied.has(k)).toBe(false);
  occupied.add(k);
 }
 for(const o of getRobotBattleFacilities(state)){
  for(const cell of o.cells){const key=`${cell.x},${cell.y}`;expect(occupied.has(key)).toBe(false);}
 }
 return {...state,units};
}
function runPassiveR1toR5(s:ReturnType<typeof createRobotFormalBattleState>){
 let state=scheduleRobotFormalBattle(s);
 const rounds:Record<number,{damage:number;remaining:number;attackers:Record<string,number>}>={};
 for(let i=0;i<210 && state.allied.round<=5 && getRobotBattleResult(state).result==="ongoing";i++){
  const currentRound=state.allied.round;
  const actor=getRobotBattleActor(state),source=getRobotBattleUnit(state,actor.unitIds[0]!);
  const before=getRobotBattleFacilities(state)[0]!.hp;
  const next=source.kind==="controlled"
   ? commitRobotBattleDefend(state,{actionId:`placement-action-${i}`,turnId:robotBattleTurnId(state)})
   : commitRobotNpcTurn(state,{actionId:`placement-action-${i}`,turnId:robotBattleTurnId(state)});
  const delta=before-getRobotBattleFacilities(next)[0]!.hp;
  const r=rounds[currentRound]??{damage:0,remaining:before,attackers:{}};
  r.damage+=delta;r.remaining=getRobotBattleFacilities(next)[0]!.hp;
  if(delta>0)r.attackers[actor.id]=(r.attackers[actor.id]??0)+delta;
  rounds[currentRound]=r;
  state=getRobotBattleResult(next).result==="ongoing"?scheduleRobotFormalBattle(next):next;
 }
 return {rounds,result:getRobotBattleResult(state).result,round:state.allied.round,remaining:getRobotBattleFacilities(state)[0]!.hp};
}
it("compares bounded, nonoverlapping defense and escort opening placements under the revised enemy stats",()=>{
 for(const missionNumber of [5,8] as const)for(const difficulty of ["hardest","inferno"] as const){
  const plan=getRobotStagePlan({missionNumber,difficulty:"hard"});
  const departure={battleId:`review-${missionNumber}-${difficulty}`,
    key:{missionNumber,difficulty:"hard" as const},party:createRobotOfflineProgress().party,
    expansionDifficulty:difficulty};
  const original=createRobotFormalBattleState(departure,false,difficulty);
  const options=Object.entries(positions).filter(([k])=>k.startsWith(`M${String(missionNumber).padStart(2,"0")}-`));
  for(const [name,changes] of options){
   const updated=validatePlacement(original,changes);
   const before=updated.units.map(u=>({id:u.id,partIds:u.parts.map(p=>p.partId),levels:u.parts.map(p=>p.level),hp:u.hp,def:u.stats.def}));
   const after=original.units.map(u=>({id:u.id,partIds:u.parts.map(p=>p.partId),levels:u.parts.map(p=>p.level),hp:u.hp,def:u.stats.def}));
   expect(before).toEqual(after);
   // This tests placement candidates in memory; it does not make them canonical starts.
   if(!Object.keys(changes).length)robotFormalRuntime.validate(JSON.parse(JSON.stringify(updated)),departure);
   const res=runPassiveR1toR5(updated);
   console.log("PLACEMENT_REBALANCED "+JSON.stringify({missionNumber,difficulty,name,
     initialHp:getRobotBattleFacilities(updated)[0]!.hp,
     def:getRobotBattleFacilities(updated)[0]!.def,
     rounds:res.rounds,result:res.result,round:res.round,remaining:res.remaining,
     targetKind:plan.objective.kind}));
  }
 }
});
