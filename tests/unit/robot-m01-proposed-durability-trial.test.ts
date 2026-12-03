import { resolveRobotBasicPart } from "../../src/games/robot-tactics/equipment";
import { expect, it } from "vitest";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState } from "../../src/games/robot-tactics/stageDeployment";
import {
 commitRobotBattleDefend, decodeRobotBattleCore, getRobotBattleActor, getRobotBattleFacilities,
 getRobotBattleLegalMoves, getRobotBattleResult, getRobotBattleUnit, moveRobotBattleUnit,
 robotBattleIsAlly, robotBattleTurnId, type RobotBattleCoreState
} from "../../src/games/robot-tactics/battleState";
import { getRobotBattleNormalAttackOptions, commitRobotBattleNormalAttack } from "../../src/games/robot-tactics/battleWeaponActions";
import { commitRobotNpcTurn } from "../../src/games/robot-tactics/battleNpc";
import { scheduleRobotFormalBattle } from "../../src/games/robot-tactics/formalRuntime";

type Diff = "easy" | "normal" | "hard" | "hardest" | "inferno";
const configs = {
 easy: { core: 5, part: 1, hp: 160, def: 18 },
 normal: { core: 11, part: 2, hp: 160, def: 18 },
 hard: { core: 25, part: 5, hp: 190, def: 20 },
 hardest: { core: 42, part: 9, hp: 230, def: 24 },
 inferno: { core: 62, part: 14, hp: 260, def: 28 },
} as const;

function create(difficulty: Diff, role: "recommended" | "unleveled" | "upgraded" | "elite" = "recommended") {
 const config = configs[difficulty], expansion = difficulty === "hardest" || difficulty === "inferno" ? difficulty : undefined;
 const party = createRobotOfflineProgress().party.map(core => role === "unleveled" ? core : ({
    ...core, coreLevel: config.core,
    basic: Object.fromEntries(Object.entries(core.basic).map(([slot, part]) =>
      [slot, { ...part, level: config.part,
        partId: role === "upgraded" && slot === "weapon1" ? "heavy-hammer" :
          role === "upgraded" && slot === "weapon2" ? "sniper-rifle" :
          role === "elite" && slot === "weapon1" ? "superheavy-railgun" :
          role === "elite" && slot === "weapon2" ? "sniper-rifle" : part.partId }])) as typeof core.basic
 }));
 const departure = { battleId: "durability-" + difficulty + "-" + role,
   key: { missionNumber: 1, difficulty: (expansion ? "hard" : difficulty) as "easy" | "normal" | "hard" },
   ...(expansion ? { expansionDifficulty: expansion } : {}), party };
 return { departure, state: createRobotFormalBattleState(departure, false, expansion) };
}
const dist=(a:{x:number;y:number},b:{x:number;y:number})=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y));

function playerStep(s:RobotBattleCoreState,i:number,mode:"passive"|"intercept"|"hold-shoot"|"guard"):RobotBattleCoreState {
 const actor=getRobotBattleActor(s),u=getRobotBattleUnit(s,actor.unitIds[0]!);
 const input={ actionId:"trial:"+i+":act",turnId:robotBattleTurnId(s) };
 if(mode==="passive")return commitRobotBattleDefend(s,input);
 const enemies=s.units.filter(e=>!robotBattleIsAlly(e)&&e.hp>0&&e.position);
 const pick=(state:RobotBattleCoreState)=>{
  const source=getRobotBattleUnit(state,u.id);
  const choices=source.parts.filter(p=>resolveRobotBasicPart(p.partId,p.level).slot==="weapon").flatMap(p=>{
   const opt=getRobotBattleNormalAttackOptions(state,p.partId);
   return opt.targetIds.map(targetId=>({weaponId:p.partId,targetId}));
  });
  return choices[0]??null;
 };
 let chosen=pick(s);
 if(chosen)return commitRobotBattleNormalAttack(s,{...input,...chosen});
 if(mode==="hold-shoot")return commitRobotBattleDefend(s,input);
 const moves=getRobotBattleLegalMoves(s,u.id);
 const guardPoint={x:6,y:6};
 const ranked=moves.map(m=>({pos:m.destination,d:mode==="guard"?dist(m.destination,guardPoint):Math.min(...enemies.map(e=>dist(m.destination,e.position!)))}))
 .sort((a,b)=>a.d-b.d);
 const goal=ranked.find(p=>p.d<(mode==="guard"?dist(u.position!,guardPoint):Math.min(...enemies.map(e=>dist(u.position!,e.position!)))));
 if(goal){
  s=moveRobotBattleUnit(s,{actionId:"trial:"+i+":move",turnId:robotBattleTurnId(s),unitId:u.id,destination:goal.pos});
  if(getRobotBattleResult(s).result!=="ongoing")return s;
  chosen=pick(s);
  if(chosen)return commitRobotBattleNormalAttack(s,{actionId:"trial:"+i+":act",turnId:robotBattleTurnId(s),...chosen});
 }
 return commitRobotBattleDefend(s,{actionId:"trial:"+i+":act",turnId:robotBattleTurnId(s)});
}
function scenario(difficulty:Diff,mode:"passive"|"intercept"|"hold-shoot",role:"recommended"|"unleveled"|"upgraded"|"elite"="recommended",additionalSpawn?:{x:number;y:number},squadShift?:"north"|"corners"){
 const {state}=create(difficulty,role), facility=getRobotBattleFacilities(state)[0]!;
 const added=state.units.find(u=>u.id==="expansion-medium-mobile");
 if(additionalSpawn&&(!added||state.units.some(u=>u.id!==added.id&&u.position?.x===additionalSpawn.x&&u.position?.y===additionalSpawn.y)))throw Error("Spawn unavailable");
 const squadPositions:Record<string,{x:number;y:number}>={};
 if(squadShift){
  for(let i=1;i<=3;i++){
   squadPositions["frontline-1:"+i]={x:(squadShift==="corners"?i-1:i),y:0};
   squadPositions["assault-1:"+i]={x:(squadShift==="corners"?i+7:i+8),y:0};
  }
 }
 const projected=additionalSpawn||squadShift?{...state,units:state.units.map(u=>
   u.id===added?.id&&additionalSpawn?{...u,position:additionalSpawn}:
   squadPositions[u.id]?{...u,position:squadPositions[u.id]}:u)}:state;
 let scene=scheduleRobotFormalBattle(projected);
 let firstEnemy:null|{damage:number,remaining:number,round:number,actor:string}=null;
 const attackers:Array<{actor:string,damage:number,round:number}>=[];
 const timeline:Array<{round:number,damage:number,remaining:number,actions:number}>=[];
 let lastRound=scene.allied.round,roundStartHp=facility.hp,actions=0;
 for(let i=0;i<160&&getRobotBattleResult(scene).result==="ongoing";i++){
  const actor=getRobotBattleActor(scene),source=getRobotBattleUnit(scene,actor.unitIds[0]!);
  const before=getRobotBattleFacilities(scene)[0]!.hp,round=scene.allied.round;
  const next=source.kind==="controlled"?playerStep(scene,i,mode):
   commitRobotNpcTurn(scene,{actionId:"trial:"+i+":npc",turnId:robotBattleTurnId(scene)});
  const after=getRobotBattleFacilities(next)[0]!.hp;
  if(!robotBattleIsAlly(source)&&firstEnemy===null)firstEnemy={damage:before-after,remaining:after,round,actor:actor.id};
  if(!robotBattleIsAlly(source)&&before>after)attackers.push({actor:actor.id,damage:before-after,round});
  actions++;
  scene=getRobotBattleResult(next).result==="ongoing"?scheduleRobotFormalBattle(next):next;
  if(scene.allied.round!==lastRound||getRobotBattleResult(scene).result!=="ongoing"){
    timeline.push({round:lastRound,damage:roundStartHp-getRobotBattleFacilities(scene)[0]!.hp,
      remaining:getRobotBattleFacilities(scene)[0]!.hp,actions});
    lastRound=scene.allied.round;roundStartHp=getRobotBattleFacilities(scene)[0]!.hp;actions=0;
  }
 }
 const result=getRobotBattleResult(scene).result;
 expect(()=>decodeRobotBattleCore(JSON.parse(JSON.stringify(scene)))).not.toThrow();
 return {difficulty,mode,role,hp:facility.hp,def:facility.def,spawn:added?.position,trialSpawn:additionalSpawn,squadShift,firstEnemy,attackers,timeline,result,round:scene.allied.round,
  finalHp:getRobotBattleFacilities(scene)[0]!.hp};
}

it("logs five-difficulty M01 trial outcomes under passive and elementary intercept tactics",()=>{
 for(const difficulty of ["easy","normal","hard","hardest","inferno"] as const){
  for(const mode of ["passive","hold-shoot","intercept","guard"] as const){
   const result=scenario(difficulty,mode);
   console.log("M01_TRIAL "+JSON.stringify(result));
   expect(result.firstEnemy).not.toBeNull();
  }
 }
});

it("compares four nearby legal opening squares for the additional M01 mobile enemy",()=>{
 for(const difficulty of ["hardest","inferno"] as const){
  for(const [x,y] of [[12,0],[12,1],[12,2],[11,1],[11,2],[10,1],[10,2],[9,0],[8,0],[6,0]]){
   try {
    const result=scenario(difficulty,"passive","recommended",{x,y});
    console.log("M01_SPAWN_TRIAL "+JSON.stringify(result));
   } catch(e){console.log("M01_SPAWN_BLOCKED "+difficulty+" "+x+","+y+" "+String(e));}
  }
 }
});

it.each(["hardest","inferno"] as const)("M01 %s M1 spawn prevents every R1 facility hit but maintains R2 pressure",difficulty=>{
 const trial=scenario(difficulty,"passive");
 expect(trial.spawn).toEqual({x:12,y:0});
 expect(trial.firstEnemy?.damage).toBe(0);
 expect(trial.attackers[0]).toMatchObject({actor:"expansion-medium-mobile",round:2});
 expect(trial.timeline[0]).toMatchObject({round:1,damage:0});
 expect(trial.result).toBe("lost");
});

it.each(["hardest","inferno"] as const)("M01 %s upgraded previously unlocked weapons can engage approaching attackers",difficulty=>{
 for(const mode of ["hold-shoot","intercept","guard"] as const) {
  const trial=scenario(difficulty,mode,"upgraded");
  console.log("M01_UPGRADED "+JSON.stringify({difficulty,mode,result:trial.result,round:trial.round,
    timeline:trial.timeline,attackers:trial.attackers}));
  expect(trial.firstEnemy?.damage).toBe(0);
 }
});

it("compares repositioned M01 base squads without cutting the enemy count or level",()=>{
 for(const difficulty of ["hardest","inferno"] as const)for(const squads of ["north","corners"] as const){
   for(const role of ["recommended","upgraded"] as const){
    const result=scenario(difficulty,role==="upgraded"?"guard":"passive",role,undefined,squads);
    console.log("M01_SQUAD_TRIAL "+JSON.stringify({difficulty,squads,role,result:result.result,round:result.round,
      attackers:result.attackers,timeline:result.timeline}));
   }
 }
});

it.each(["hardest","inferno"] as const)("M01 %s high-power already-unlocked Hard gear trial",difficulty=>{
 for(const mode of ["hold-shoot","guard"] as const) {
   try{
    const trial=scenario(difficulty,mode,"elite");
    console.log("M01_ELITE "+JSON.stringify({difficulty,mode,result:trial.result,round:trial.round,
      timeline:trial.timeline,attackers:trial.attackers}));
   } catch(e){console.log("M01_ELITE_BLOCKED "+difficulty+" "+mode+" "+String(e));}
 }
});
