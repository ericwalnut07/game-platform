import { expect,it } from "vitest";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState } from "../../src/games/robot-tactics/stageDeployment";
import { commitRobotBattleDefend, getRobotBattleActor, getRobotBattleFacilities, getRobotBattleResult, getRobotBattleUnit, robotBattleTurnId, robotBattleIsAlly } from "../../src/games/robot-tactics/battleState";
import { commitRobotNpcTurn } from "../../src/games/robot-tactics/battleNpc";
import { scheduleRobotFormalBattle } from "../../src/games/robot-tactics/formalRuntime";
import { getRobotWeaponDamageEstimate } from "../../src/games/robot-tactics/combatMath";

/** Diagnostic only: preserve weapon identities/levels, defense/HP/energy, initiative and AI.
 * Scales final melee/ranged stats; does NOT replace the formal difficulty multiplier table.
 */
it("diagnoses M05/M08 enemy offensive-stat scaling with weapons frozen",()=>{
 for(const missionNumber of [5,8] as const)for(const difficulty of ["hardest","inferno"] as const){
  const departure={battleId:`offense-${missionNumber}-${difficulty}`,key:{missionNumber,difficulty:"hard" as const},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
  const baseline=createRobotFormalBattleState(departure,false,difficulty);
  const baseTarget=getRobotBattleFacilities(baseline)[0]!;
  for(const scale of [1,0.9,0.8,0.7,0.6,0.5]){
   const changed={...baseline,units:baseline.units.map(u=>robotBattleIsAlly(u)?u:{
     ...u,stats:{...u.stats,melee:Math.round(u.stats.melee*scale),ranged:Math.round(u.stats.ranged*scale)}
   })};
   let scene=scheduleRobotFormalBattle(changed),damage=0,first:null|{actor:string,damage:number}=null,actorDamage:Record<string,number>={};
   for(let i=0;i<60&&scene.allied.round===1&&getRobotBattleResult(scene).result==="ongoing";i++){
    const actor=getRobotBattleActor(scene),source=getRobotBattleUnit(scene,actor.unitIds[0]!);
    const before=getRobotBattleFacilities(scene)[0]!.hp;
    const next=source.kind==="controlled"?commitRobotBattleDefend(scene,{actionId:`offense-${i}`,turnId:robotBattleTurnId(scene)})
      :commitRobotNpcTurn(scene,{actionId:`offense-${i}`,turnId:robotBattleTurnId(scene)});
    const hit=before-getRobotBattleFacilities(next)[0]!.hp;
    if(hit>0){ if(!first)first={actor:actor.id,damage:hit};actorDamage[actor.id]=(actorDamage[actor.id]??0)+hit; }
    damage+=hit;
    scene=getRobotBattleResult(next).result==="ongoing"?scheduleRobotFormalBattle(next):next;
   }
   const exampleId=missionNumber===5?"route-assault:1":"center-fire-support";
   const u=changed.units.find(x=>x.id===exampleId)!;
   const p=u.parts[0]!;
   const base=getRobotWeaponDamageEstimate({weaponId:p.partId,weaponLevel:p.level,attackStats:{melee:u.stats.melee,ranged:u.stats.ranged},targetDef:baseTarget.def,mode:"normal"});
   console.log("ENEMY_OFFENSE_SCALE "+JSON.stringify({missionNumber,difficulty,scale,hp:baseTarget.hp,def:baseTarget.def,roundOneDamage:damage,survivedR1:scene.allied.round>1,first,actorDamage,example:{id:exampleId,attackValue:u.stats[base.attackStatKind],weapon:p.partId,weaponLevel:p.level,damage:base.baseDamage},result:getRobotBattleResult(scene).result}));
  }
 }
 expect(true).toBe(true);
});
