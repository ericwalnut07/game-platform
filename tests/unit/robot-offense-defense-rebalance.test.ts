import {expect,it} from "vitest";
import {createRobotOfflineProgress} from "../../src/games/robot-tactics/offlineProgress";
import {createRobotFormalBattleState} from "../../src/games/robot-tactics/stageDeployment";
import {getRobotExpansionEnemyPlan,getRobotExpansionEnemyWeaponLevel} from "../../src/games/robot-tactics/expansionEnemyPresets";
import {decodeRobotBattleCore,getRobotBattleFacilities} from "../../src/games/robot-tactics/battleState";
import {robotFormalRuntime} from "../../src/games/robot-tactics/formalRuntime";

const targetProfiles={
  1:{kind:"facility",hardest:{hp:380,def:26},inferno:{hp:460,def:30},oldHardest:{hp:380,def:24},oldInferno:{hp:460,def:28},oldVersion:4},
  5:{kind:"transport",hardest:{hp:480,def:34},inferno:{hp:550,def:38},oldHardest:{hp:480,def:32},oldInferno:{hp:550,def:36},oldVersion:5},
  8:{kind:"facility",hardest:{hp:460,def:26},inferno:{hp:460,def:28}},
  12:{kind:"transport",hardest:{hp:480,def:34},inferno:{hp:480,def:36}},
  15:{kind:"facility",hardest:{hp:550,def:34},inferno:{hp:550,def:36}},
  19:{kind:"transport",hardest:{hp:580,def:38},inferno:{hp:580,def:40}},
  22:{kind:"facility",hardest:{hp:590,def:38},inferno:{hp:590,def:40}},
  24:{kind:"transport",hardest:{hp:650,def:42},inferno:{hp:650,def:44}},
  26:{kind:"transport",hardest:{hp:700,def:46},inferno:{hp:700,def:48}},
  28:{kind:"facility",hardest:{hp:640,def:42},inferno:{hp:640,def:44}}
} as const;
for(const missionNumber of [1,5,8,12,15,19,22,24,26,28] as const)
for(const difficulty of ["hardest","inferno"] as const){
 it(`M${missionNumber} ${difficulty} preserves target HP and uses small DEF increase`,()=>{
  const departure={battleId:`def-v6-${missionNumber}-${difficulty}`,key:{difficulty:"hard" as const,missionNumber},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
  const state=createRobotFormalBattleState(departure,false,difficulty);
  const o=getRobotBattleFacilities(state);
  expect(o).toHaveLength(1);
  expect(o[0]).toMatchObject({...targetProfiles[missionNumber][difficulty],kind:targetProfiles[missionNumber].kind,maxHp:targetProfiles[missionNumber][difficulty].hp});
  expect(state.expansionObjectiveBalanceVersion).toBe(6);
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(state)),departure);
  if(missionNumber===1||missionNumber===5){
   const profile=targetProfiles[missionNumber];
   const old= difficulty==="hardest"?profile.oldHardest:profile.oldInferno;
   const saved={...state, expansionObjectiveBalanceVersion:profile.oldVersion,
    objective:state.objective.kind==="m01"||state.objective.kind==="early"?{...state.objective,
      state:{...state.objective.state,objects:{...state.objective.state.objects,objects:state.objective.state.objects.objects.map(x=>({...x,hp:old.hp,maxHp:old.hp,def:old.def}))}}}:state.objective};
   expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(saved))))[0]).toMatchObject(old);
   robotFormalRuntime.validate(JSON.parse(JSON.stringify(saved)),departure);
  } else {
   const old={...state,expansionObjectiveBalanceVersion:undefined,
     objective:state.objective.kind==="early"?{...state.objective,state:{...state.objective.state,objects:{
       ...state.objective.state.objects,objects:state.objective.state.objects.objects.map(x=>({
         ...x,def:x.def-(difficulty==="hardest"?2:4)
       }))
     }}}:state.objective};
   expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(old))))[0].def).toBe(o[0]!.def-(difficulty==="hardest"?2:4));
   robotFormalRuntime.validate(JSON.parse(JSON.stringify(old)),departure);
  }
 });
}
it("retains the exact old enemy weapon IDs/levels but reduces offensive stats",()=>{
 for(const difficulty of ["hardest","inferno"] as const)
 for(const missionNumber of [1,5,8,15,22,29] as const){
  const model={kind:"solo" as const,modelId:"medium-ranged-B"};
  const x=getRobotExpansionEnemyPlan({difficulty,missionNumber},model);
  expect(x.weaponLevel).toBe(getRobotExpansionEnemyWeaponLevel({difficulty,missionNumber}));
  expect(x.weapons.map(w=>w.level)).toEqual(x.weapons.map(()=>x.weaponLevel));
  expect(x.weapons.map(w=>w.id)).toEqual(["linear-sniper","pulse-assault"]);
  const ref=getRobotExpansionEnemyPlan({difficulty,missionNumber},{kind:"light",chassis:"mobile",model:"A"});
  expect(ref.weapons[0]!.id).toBe("plasma-blade");
  expect(ref.weapons[0]!.level).toBe(x.weaponLevel);
  expect(x.stats.melee).toBeGreaterThan(0);
  expect(x.stats.ranged).toBeGreaterThan(0);
 }
});
