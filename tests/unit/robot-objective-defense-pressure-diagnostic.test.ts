import { expect,it } from "vitest";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState } from "../../src/games/robot-tactics/stageDeployment";
import { decodeRobotBattleCore,commitRobotBattleDefend,getRobotBattleActor,getRobotBattleUnit,getRobotBattleFacilities,getRobotBattleResult,robotBattleTurnId } from "../../src/games/robot-tactics/battleState";
import { commitRobotNpcTurn } from "../../src/games/robot-tactics/battleNpc";
import { scheduleRobotFormalBattle, robotFormalRuntime } from "../../src/games/robot-tactics/formalRuntime";
import { getRobotStagePlan } from "../../src/games/robot-tactics/stageCatalog";
import { getRobotExpansionEnemyWeaponLevel } from "../../src/games/robot-tactics/expansionEnemyPresets";
import { createRobotObjectiveObjects } from "../../src/games/robot-tactics/objectiveObjects";

it("records M05 convoy and M08 facility pressure with player units staying passive",()=>{
 for(const missionNumber of [5,8] as const)for(const difficulty of ["hard","hardest","inferno"] as const){
  const expansion = difficulty==="hard" ? undefined : difficulty;
  const coreLevel = difficulty==="hard"?getRobotStagePlan({missionNumber,difficulty:"hard"}).referenceEnemyCoreLevel!:
    Math.round((difficulty==="hardest"?42:62)+(missionNumber-1)*19/29);
  const partLevel = difficulty==="hard"?getRobotStagePlan({missionNumber,difficulty:"hard"}).enemyWeaponLevel!:
    getRobotExpansionEnemyWeaponLevel({missionNumber,difficulty});
  const departure={battleId:`pressure-${missionNumber}-${difficulty}`,key:{missionNumber,difficulty:"hard" as const},
    ...(expansion?{expansionDifficulty:expansion}:{}),
    party:createRobotOfflineProgress().party.map(u=>({...u,coreLevel,basic:Object.fromEntries(Object.entries(u.basic).map(([slot,part])=>[slot,{...part,level:partLevel}])) as typeof u.basic}))};
  const initial=createRobotFormalBattleState(departure,false,expansion);
  const target=getRobotBattleFacilities(initial)[0]!;
  console.log("GROWTH_POSITIONS "+JSON.stringify({missionNumber,difficulty,positions:initial.units.filter(u=>!["controlled","friendly-ai"].includes(u.kind)).map(u=>({id:u.id,p:u.position}))}));
  let scene=scheduleRobotFormalBattle(initial),hits:Record<string,number>={},firstHitRound:number|null=null;
  const rounds:Record<number,{damage:number,remaining:number}>={};
  for(let i=0;i<230&&getRobotBattleResult(scene).result==="ongoing";i++){
    const actor=getRobotBattleActor(scene);
    const source=getRobotBattleUnit(scene,actor.unitIds[0]!);
    const before=getRobotBattleFacilities(scene)[0]!.hp;
    const next=source.kind==="controlled"
      ? commitRobotBattleDefend(scene,{actionId:`pressure-${i}`,turnId:robotBattleTurnId(scene)})
      : commitRobotNpcTurn(scene,{actionId:`pressure-${i}`,turnId:robotBattleTurnId(scene)});
    const after=getRobotBattleFacilities(next)[0]!.hp;
    if(before>after){
      if(firstHitRound===null)firstHitRound=scene.allied.round;
      hits[actor.id]=(hits[actor.id]??0)+before-after;
    }
    const round=scene.allied.round;
    if(!rounds[round])rounds[round]={damage:0,remaining:target.hp};
    rounds[round]!.damage+=before-after;
    rounds[round]!.remaining=after;
    scene=getRobotBattleResult(next).result==="ongoing"?scheduleRobotFormalBattle(next):next;
  }
  const result=getRobotBattleResult(scene).result;
  console.log("GROWTH_PRESSURE "+JSON.stringify({missionNumber,difficulty,coreLevel,partLevel,objective:{hp:target.hp,def:target.def,kind:target.kind},
    firstHitRound,rounds,hits,result,finalRound:scene.allied.round,remaining:getRobotBattleFacilities(scene)[0]!.hp}));
  expect(target.hp).toBeGreaterThan(0);
 }
});
it.each(["hardest","inferno"] as const)("M05 %s officially adopted convoy durability persists through reload",difficulty=>{
 const departure={battleId:"m05-"+difficulty,key:{difficulty:"hard" as const,missionNumber:5},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
 const state=createRobotFormalBattleState(departure,false,difficulty);
 const target=getRobotBattleFacilities(state)[0]!;
 expect(target).toMatchObject(difficulty==="hardest"?{kind:"transport",hp:480,maxHp:480,def:32}:{kind:"transport",hp:550,maxHp:550,def:36});
 expect(state.expansionObjectiveBalanceVersion).toBe(5);
 robotFormalRuntime.validate(JSON.parse(JSON.stringify(state)),departure);
 const old=getRobotStagePlan({missionNumber:5,difficulty:"hard"});
 if(state.objective.kind!=="early")throw Error("Expected M05 adapter");
 const legacy={...state,expansionObjectiveBalanceVersion:undefined,objective:{...state.objective,state:{...state.objective.state,objects:createRobotObjectiveObjects(old)}}};
 expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(legacy))))[0]).toMatchObject({kind:"transport",hp:400,maxHp:400,def:28});
 robotFormalRuntime.validate(JSON.parse(JSON.stringify(legacy)),departure);
});
