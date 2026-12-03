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

it("M05 compares additional-medium opening placements while preserving every enemy",()=>{
 for(const difficulty of ["hardest","inferno"] as const){
  const departure={battleId:"m05-placement-"+difficulty,key:{difficulty:"hard" as const,missionNumber:5},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
  const original=createRobotFormalBattleState(departure,false,difficulty);
  for(const candidate of [{x:8,y:9},{x:0,y:0},{x:16,y:0},{x:16,y:3},{x:0,y:3},{x:8,y:0},{x:12,y:2},{x:3,y:2}]){
   const shift=original.units.map(u=>u.id==="expansion-medium-mobile"?{...u,position:candidate}:u);
   if(shift.some(u=>u.id!=="expansion-medium-mobile"&&u.position?.x===candidate.x&&u.position?.y===candidate.y))continue;
   let scene=scheduleRobotFormalBattle({...original,units:shift});
   const initial=getRobotBattleFacilities(scene)[0]!;
   let r1Damage=0,lastRound=1,totalActions=0,firstFacilityHit:null|{actor:string,round:number}=null;
   for(let i=0;i<100&&getRobotBattleResult(scene).result==="ongoing"&&scene.allied.round<=3;i++){
    const actor=getRobotBattleActor(scene);
    const source=getRobotBattleUnit(scene,actor.unitIds[0]!);
    const before=getRobotBattleFacilities(scene)[0]!.hp;
    const next=source.kind==="controlled"?commitRobotBattleDefend(scene,{actionId:`placement-${i}`,turnId:robotBattleTurnId(scene)})
      :commitRobotNpcTurn(scene,{actionId:`placement-${i}`,turnId:robotBattleTurnId(scene)});
    const dmg=before-getRobotBattleFacilities(next)[0]!.hp;
    if(dmg>0&&!firstFacilityHit)firstFacilityHit={actor:actor.id,round:scene.allied.round};
    if(scene.allied.round===1)r1Damage+=dmg;
    scene=getRobotBattleResult(next).result==="ongoing"?scheduleRobotFormalBattle(next):next;
    lastRound=scene.allied.round;totalActions++;
   }
   console.log("M05_PLACEMENT "+JSON.stringify({difficulty,candidate,hp:initial.hp,def:initial.def,r1Damage,firstFacilityHit,result:getRobotBattleResult(scene).result,finalRound:lastRound,remaining:getRobotBattleFacilities(scene)[0]!.hp,totalActions}));
  }
 }
});

it("M05 investigates existing route-assault group placement alongside bonus medium",()=>{
 const plans=[
  {name:"shift-north-1",positions:[[7,6],[8,6],[9,6]]},
  {name:"shift-north-2",positions:[[7,5],[8,5],[9,5]]},
  {name:"shift-north-3",positions:[[7,4],[8,4],[9,4]]},
  {name:"left-upper",positions:[[1,4],[2,4],[3,4]]},
  {name:"right-upper",positions:[[13,4],[14,4],[15,4]]},
  {name:"left-center",positions:[[2,6],[3,6],[4,6]]},
  {name:"right-center",positions:[[12,6],[13,6],[14,6]]},
 ] as const;
 for(const difficulty of ["hardest","inferno"] as const){
  const departure={battleId:"m05-squad-"+difficulty,key:{difficulty:"hard" as const,missionNumber:5},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
  const initial=createRobotFormalBattleState(departure,false,difficulty);
  for(const plan of plans){
   const trial={...initial,units:initial.units.map(u=>{
    if(u.id==="expansion-medium-mobile")return {...u,position:{x:0,y:0}};
    if(u.id.startsWith("route-assault:")){
      const p=plan.positions[Number(u.id.split(":")[1])-1]!;
      return {...u,position:{x:p[0],y:p[1]}};
    }
    return u;
   })};
   let scene=scheduleRobotFormalBattle(trial);
   let r1Damage=0;
   const initialHp=getRobotBattleFacilities(scene)[0]!.hp;
   let actions=0;
   for(let i=0;i<160&&getRobotBattleResult(scene).result==="ongoing";i++){
    const actor=getRobotBattleActor(scene),source=getRobotBattleUnit(scene,actor.unitIds[0]!);
    const before=getRobotBattleFacilities(scene)[0]!.hp;
    const next=source.kind==="controlled"
       ?commitRobotBattleDefend(scene,{actionId:`m05-squad-${i}`,turnId:robotBattleTurnId(scene)})
       :commitRobotNpcTurn(scene,{actionId:`m05-squad-${i}`,turnId:robotBattleTurnId(scene)});
    if(scene.allied.round===1)r1Damage+=before-getRobotBattleFacilities(next)[0]!.hp;
    scene=getRobotBattleResult(next).result==="ongoing"?scheduleRobotFormalBattle(next):next;
    actions++;
   }
   console.log("M05_SQUAD "+JSON.stringify({difficulty,plan:plan.name,hp:initialHp,r1Damage,result:getRobotBattleResult(scene).result,finalRound:scene.allied.round,remaining:getRobotBattleFacilities(scene)[0]!.hp,actions}));
  }
 }
});

it("M08 trial checks earlier proposed HP and relocating only the bonus medium (no rule change)",()=>{
 for(const difficulty of ["hardest","inferno"] as const){
  const departure={battleId:"m08-design-probe-"+difficulty,key:{difficulty:"hard" as const,missionNumber:8},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
  const original=createRobotFormalBattleState(departure,false,difficulty);
  if(original.objective.kind!=="early")throw Error("Expected M08 adapter");
  const candidate=difficulty==="hardest"?{hp:560,def:29}:{hp:630,def:34};
  for(const extraPosition of [{x:7,y:4},{x:0,y:0},{x:16,y:0}]){
   const trial={...original,units:original.units.map(u=>u.id==="expansion-medium-mobile"?{...u,position:extraPosition}:u),
     objective:{...original.objective,state:{...original.objective.state,objects:{...original.objective.state.objects,
     objects:original.objective.state.objects.objects.map(o=>({...o,hp:candidate.hp,maxHp:candidate.hp,def:candidate.def}))}}}};
   let scene=scheduleRobotFormalBattle(trial);
   let r1=0,lastRound=1;
   for(let i=0;i<160&&getRobotBattleResult(scene).result==="ongoing";i++){
    const actor=getRobotBattleActor(scene);
    const source=getRobotBattleUnit(scene,actor.unitIds[0]!);
    const before=getRobotBattleFacilities(scene)[0]!.hp;
    const next=source.kind==="controlled"?commitRobotBattleDefend(scene,{actionId:`m08-probe-${i}`,turnId:robotBattleTurnId(scene)})
     :commitRobotNpcTurn(scene,{actionId:`m08-probe-${i}`,turnId:robotBattleTurnId(scene)});
    if(scene.allied.round===1)r1+=before-getRobotBattleFacilities(next)[0]!.hp;
    scene=getRobotBattleResult(next).result==="ongoing"?scheduleRobotFormalBattle(next):next;
    lastRound=scene.allied.round;
   }
   console.log("M08_PROBE "+JSON.stringify({difficulty,candidate,extraPosition,r1,result:getRobotBattleResult(scene).result,round:lastRound,remaining:getRobotBattleFacilities(scene)[0]!.hp}));
  }
 }
});
