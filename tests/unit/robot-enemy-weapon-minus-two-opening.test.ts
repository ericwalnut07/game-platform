import {expect,it} from "vitest";
import {createRobotOfflineProgress} from "../../src/games/robot-tactics/offlineProgress";
import {createRobotFormalBattleState} from "../../src/games/robot-tactics/stageDeployment";
import {commitRobotBattleDefend,getRobotBattleActor,getRobotBattleFacilities,getRobotBattleResult,getRobotBattleUnit,robotBattleIsAlly,robotBattleTurnId} from "../../src/games/robot-tactics/battleState";
import {commitRobotNpcTurn} from "../../src/games/robot-tactics/battleNpc";
import {scheduleRobotFormalBattle} from "../../src/games/robot-tactics/formalRuntime";
import {resolveRobotBasicPart} from "../../src/games/robot-tactics/equipment";

const candidate={hardest:{entry:0.90,progress:1.008},inferno:{entry:0.96,progress:1.004}};
function statFactor(diff:"hardest"|"inferno",mission:number){
 const h=candidate.hardest.entry/1.08*(candidate.hardest.progress/1.008)**(diff==="hardest"?mission-1:29);
 return diff==="hardest"?h:h*candidate.inferno.entry/1.05*(candidate.inferno.progress/1.005)**(mission-1);
}
it("records actual first-round M05 and M08 NPC hits with retained weapon types and lower weapon levels",()=>{
 for(const missionNumber of [5,8] as const)for(const difficulty of ["hardest","inferno"] as const){
  const departure={battleId:`weapon2-npc-${missionNumber}-${difficulty}`,key:{missionNumber,difficulty:"hard" as const},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
  const initial=createRobotFormalBattleState(departure,false,difficulty);
  for(const mode of ["current","levelMinus2","statCandidate","both"] as const){
   const lower=mode==="levelMinus2"||mode==="both";
   const factor=mode==="statCandidate"||mode==="both"?statFactor(difficulty,missionNumber):1;
   const units=initial.units.map(u=>{
    if(robotBattleIsAlly(u))return u;
    const nextParts=u.parts.map(p=>({...p,level:lower?p.level-2:p.level}));
    const modify=(stat:"melee"|"ranged")=>{
     const before=u.parts.reduce((total,p)=>total+(resolveRobotBasicPart(p.partId,p.level).statModifiers[stat]??0),0);
     const after=nextParts.reduce((total,p)=>total+(resolveRobotBasicPart(p.partId,p.level).statModifiers[stat]??0),0);
     return Math.round((u.stats[stat]-before)*factor)+after;
    };
    return {...u,parts:nextParts,stats:{...u.stats,melee:modify("melee"),ranged:modify("ranged")}};
   });
   let s=scheduleRobotFormalBattle({...initial,units}),total=0,events:Record<string,number>={},steps=0;
   for(let i=0;i<75&&s.allied.round===1&&getRobotBattleResult(s).result==="ongoing";i++){
    const actor=getRobotBattleActor(s),source=getRobotBattleUnit(s,actor.unitIds[0]!);
    const before=getRobotBattleFacilities(s)[0]!.hp;
    const n=source.kind==="controlled"?commitRobotBattleDefend(s,{actionId:`m-${i}`,turnId:robotBattleTurnId(s)})
      :commitRobotNpcTurn(s,{actionId:`m-${i}`,turnId:robotBattleTurnId(s)});
    const hit=before-getRobotBattleFacilities(n)[0]!.hp;
    total+=hit;if(hit>0)events[actor.id]=(events[actor.id]??0)+hit;
    s=getRobotBattleResult(n).result==="ongoing"?scheduleRobotFormalBattle(n):n;steps++;
   }
   console.log("WEAPON_MINUS_TWO_OPENING "+JSON.stringify({missionNumber,difficulty,mode,hp:getRobotBattleFacilities(initial)[0]!.hp,
     r1Damage:total,remaining:getRobotBattleFacilities(s)[0]!.hp,r1Completed:s.allied.round>1,finished:getRobotBattleResult(s).result,events,steps}));
   expect(steps).toBeGreaterThan(0);
  }
 }
});