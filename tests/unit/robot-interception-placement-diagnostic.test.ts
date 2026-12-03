import {expect,it} from "vitest";
import {createRobotOfflineProgress} from "../../src/games/robot-tactics/offlineProgress";
import {createRobotFormalBattleState} from "../../src/games/robot-tactics/stageDeployment";
import {
 commitRobotBattleDefend,getRobotBattleActor,getRobotBattleFacilities,getRobotBattleLegalMoves,
 getRobotBattleResult,getRobotBattleUnit,moveRobotBattleUnit,robotBattleTurnId
} from "../../src/games/robot-tactics/battleState";
import {commitRobotNpcTurn} from "../../src/games/robot-tactics/battleNpc";
import {getRobotBattleNormalAttackOptions,commitRobotBattleNormalAttack} from "../../src/games/robot-tactics/battleWeaponActions";
import {scheduleRobotFormalBattle} from "../../src/games/robot-tactics/formalRuntime";
import {robotCellToPosition} from "../../src/games/robot-tactics/movement";

const configs={
 "M05-default":{},
 "M05-staggered":{"expansion-medium-mobile":"A1","route-assault:1":"B5","route-assault:2":"C5","route-assault:3":"D5","convoy-hunter":"A6"},
 "M05-near-flanks":{"expansion-medium-mobile":"C5","route-assault:1":"E6","route-assault:2":"F6","route-assault:3":"G6","convoy-hunter":"O6"},
 "M08-default":{},
 "M08-right":{"expansion-medium-mobile":"Q1"}
} as const;
function dist(a:{x:number;y:number},b:{x:number;y:number}){return Math.abs(a.x-b.x)+Math.abs(a.y-b.y);}
function takeAggressiveControlledAction(initial:ReturnType<typeof createRobotFormalBattleState>,seq:number){
 let s=initial;
 const actor=getRobotBattleActor(s),source=getRobotBattleUnit(s,actor.unitIds[0]!);
 const options=()=>{
  const u=getRobotBattleUnit(s,source.id);
  return u.parts.flatMap(p=>{
   try{
    const targets=getRobotBattleNormalAttackOptions(s,p.partId).targetIds;
    return targets.flatMap(targetId=>{
      const t=s.units.find(x=>x.id===targetId&&x.hp>0&&x.position);
      if(!t)return [];
      const convoy=getRobotBattleFacilities(s)[0]?.cells[0]??u.position!;
      const importance=200-dist(t.position!,convoy)*10 + (t.kind==="medium"?10:0);
      return [{weaponId:p.partId,targetId,importance}];
    });
   }catch{return [];}
  }).sort((a,b)=>b.importance-a.importance);
 };
 let available=options();
 if(!available.length && source.position){
  const enemies=s.units.filter(x=>x.hp>0&&!["controlled","friendly-ai"].includes(x.kind)&&x.position);
  const moves=getRobotBattleLegalMoves(s,source.id);
  const currentDist=Math.min(...enemies.map(x=>dist(source.position!,x.position!)));
  const sorted=moves.slice().sort((a,b)=>{
    const da=Math.min(...enemies.map(x=>dist(a.destination,x.position!)));
    const db=Math.min(...enemies.map(x=>dist(b.destination,x.position!)));
    return da-db;
  });
  const next=sorted.find(x=>Math.min(...enemies.map(e=>dist(x.destination,e.position!)))<currentDist);
  if(next){
   s=moveRobotBattleUnit(s,{actionId:`aggressive-move-${seq}`,turnId:robotBattleTurnId(s),unitId:source.id,destination:next.destination});
   if(getRobotBattleResult(s).result!=="ongoing")return {state:s,action:"move-ended"};
   available=options();
  }
 }
 if(available.length){
  const first=available[0]!;
  try{
   return {state:commitRobotBattleNormalAttack(s,{actionId:`aggressive-hit-${seq}`,turnId:robotBattleTurnId(s),weaponId:first.weaponId,targetId:first.targetId}),action:"attack"};
  }catch(e){return {state:commitRobotBattleDefend(s,{actionId:`aggressive-defend-${seq}`,turnId:robotBattleTurnId(s)}),action:"defend-after-attack-error",error:String(e)};}
 }
 return {state:commitRobotBattleDefend(s,{actionId:`aggressive-defend-${seq}`,turnId:robotBattleTurnId(s)}),action:"defend"};
}
it("tests whether aggressive legal interception can preserve a staggered M05 convoy and M08 defense target",()=>{
 for(const missionNumber of [5,8] as const)for(const difficulty of ["hardest","inferno"] as const)
 for(const [name,changes] of Object.entries(configs).filter(([k])=>k.startsWith(`M${String(missionNumber).padStart(2,"0")}-`))){
  const partLevel=difficulty==="hardest"?9:14;
  const coreLevel=difficulty==="hardest"?42:62;
  const departure={battleId:`interception-${name}-${difficulty}`,key:{missionNumber,difficulty:"hard" as const},
    party:createRobotOfflineProgress().party.map(u=>({...u,coreLevel,basic:Object.fromEntries(Object.entries(u.basic).map(([slot,part])=>[slot,{...part,level:partLevel}])) as typeof u.basic})),
    expansionDifficulty:difficulty};
  const origin=createRobotFormalBattleState(departure,false,difficulty);
  const units=origin.units.map(u=>changes[u.id]?{...u,position:robotCellToPosition(changes[u.id]!)}:u);
  let s=scheduleRobotFormalBattle({...origin,units});
  const actions:Record<string,number>={}; const hits:Record<number,number>={}; const attackSources:Record<number,Record<string,number>>={};
  const errors:string[]=[];
  let steps=0;
  for(let i=0;i<300&&getRobotBattleResult(s).result==="ongoing";i++){
   const actor=getRobotBattleActor(s),u=getRobotBattleUnit(s,actor.unitIds[0]!);
   const before=getRobotBattleFacilities(s)[0]!.hp;
   const resolution=u.kind==="controlled"?takeAggressiveControlledAction(s,i):
    {state:commitRobotNpcTurn(s,{actionId:`interception-npc-${i}`,turnId:robotBattleTurnId(s)}),action:"npc"};
   actions[resolution.action]=(actions[resolution.action]??0)+1;
   if("error" in resolution)errors.push(String(resolution.error));
   const after=getRobotBattleFacilities(resolution.state)[0]!.hp;
   hits[s.allied.round]=(hits[s.allied.round]??0)+before-after;
   if(before>after){const sourceRecord=attackSources[s.allied.round]??{};sourceRecord[actor.id]=(sourceRecord[actor.id]??0)+before-after;attackSources[s.allied.round]=sourceRecord;}
   s=getRobotBattleResult(resolution.state).result==="ongoing"?scheduleRobotFormalBattle(resolution.state):resolution.state;
   steps++;
  }
  console.log("LEGAL_INTERCEPTION "+JSON.stringify({missionNumber,difficulty,name,
    result:getRobotBattleResult(s).result,reason:s.objective.kind==="early"?s.objective.state.resultReason:null,
    round:s.allied.round,remaining:getRobotBattleFacilities(s)[0]!.hp,hits,attackSources,actions,steps,errors:errors.slice(0,3)}));
  expect(steps).toBeGreaterThan(0);
  expect(errors).toEqual([]);
 }
});
