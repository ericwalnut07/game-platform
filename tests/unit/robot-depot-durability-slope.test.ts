import { expect, it } from "vitest";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState } from "../../src/games/robot-tactics/stageDeployment";
import { decodeRobotBattleCore, getRobotBattleFacilities } from "../../src/games/robot-tactics/battleState";
import { robotFormalRuntime } from "../../src/games/robot-tactics/formalRuntime";
import { applyRobotExpansionObjectiveBalance } from "../../src/games/robot-tactics/expansionObjectiveBalance";
import { createRobotObjectiveObjects } from "../../src/games/robot-tactics/objectiveObjects";
import { getRobotStagePlan } from "../../src/games/robot-tactics/stageCatalog";

const depot = {
  4: { hard:{hp:190,def:50}, hardest:{hp:320,def:50}, inferno:{hp:450,def:50} },
  11: { hard:{hp:260,def:60}, hardest:{hp:440,def:60}, inferno:{hp:590,def:60} },
  18: { hard:{hp:340,def:72}, hardest:{hp:540,def:72}, inferno:{hp:690,def:72} },
  23: { hard:{hp:380,def:80}, hardest:{hp:570,def:80}, inferno:{hp:740,def:80} },
  25: { hard:{hp:400,def:82}, hardest:{hp:610,def:82}, inferno:{hp:790,def:82} },
  29: { hard:{hp:430,def:88}, hardest:{hp:610,def:88}, inferno:{hp:780,def:88} },
} as const;

for (const missionNumber of [4,11,18,23,25,29] as const) {
  for (const difficulty of ["hardest","inferno"] as const) {
    it(`M${missionNumber} ${difficulty} has two independently balanced depot HP pools, reload-safe`,()=>{
      const departure={battleId:`depot-${missionNumber}-${difficulty}`,key:{difficulty:"hard" as const,missionNumber},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
      const state=createRobotFormalBattleState(departure,false,difficulty);
      const objects=getRobotBattleFacilities(state);
      expect(state.expansionObjectiveBalanceVersion).toBe(4);
      expect(objects).toHaveLength(2);
      for(const o of objects)expect(o).toMatchObject({kind:"depot",hp:depot[missionNumber][difficulty].hp,maxHp:depot[missionNumber][difficulty].hp,def:depot[missionNumber][difficulty].def});
      expect(new Set(objects.map(o=>o.id)).size).toBe(2);
      robotFormalRuntime.validate(JSON.parse(JSON.stringify(state)),departure);
      const legacy={...state,expansionObjectiveBalanceVersion:undefined};
      if (legacy.objective.kind!=="early")throw Error("Expected early depot adapter");
      const old=getRobotStagePlan({difficulty:"hard",missionNumber});
      const oldObjects=createRobotObjectiveObjects(old).objects;
      const saved={...legacy,objective:{...legacy.objective,state:{...legacy.objective.state,objects:{...legacy.objective.state.objects,objects:oldObjects}}}};
      expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(saved))))).toEqual(oldObjects);
      robotFormalRuntime.validate(JSON.parse(JSON.stringify(saved)),departure);
    });
  }
}
it("rejects changing a depot snapshot's version without matching its canonical HP",()=>{
 const missionNumber=11,departure={battleId:"depot-tamper",key:{difficulty:"hard" as const,missionNumber},party:createRobotOfflineProgress().party,expansionDifficulty:"hardest" as const};
 const state=createRobotFormalBattleState(departure,false,"hardest");
 expect(()=>decodeRobotBattleCore({...state,expansionObjectiveBalanceVersion:1})).toThrow(/profile|version/i);
});

it.each(["hardest","inferno"] as const)("M04 %s historical v1 retains its old DEF",difficulty=>{
 const departure={battleId:"legacy-M04-"+difficulty,key:{difficulty:"hard" as const,missionNumber:4},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
 const state=createRobotFormalBattleState(departure,false,difficulty);
 if(state.objective.kind!=="early")throw Error("Expected depot objective");
 const prior=difficulty==="hardest"?{hp:320,def:60}:{hp:450,def:70};
 const restored={...state,expansionObjectiveBalanceVersion:1 as const,
   objective:{...state.objective,state:{...state.objective.state,objects:{...state.objective.state.objects,
     objects:state.objective.state.objects.objects.map(o=>({...o,hp:prior.hp,maxHp:prior.hp,def:prior.def}))}}}};
 expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(restored))))[0]).toMatchObject({hp:prior.hp,maxHp:prior.hp,def:prior.def});
 robotFormalRuntime.validate(JSON.parse(JSON.stringify(restored)),departure);
});
it.each(["hardest","inferno"] as const)("M01 %s historical v2 retains its old HP",difficulty=>{
 const departure={battleId:"legacy-M01-"+difficulty,key:{difficulty:"hard" as const,missionNumber:1},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
 const state=createRobotFormalBattleState(departure,false,difficulty);
 if(state.objective.kind!=="m01")throw Error("Expected M01");
 const prior=difficulty==="hardest"?{hp:230,def:24}:{hp:260,def:28};
 const restored={...state,expansionObjectiveBalanceVersion:2 as const,
   objective:{...state.objective,state:{...state.objective.state,objects:{...state.objective.state.objects,
     objects:state.objective.state.objects.objects.map(o=>({...o,hp:prior.hp,maxHp:prior.hp,def:prior.def}))}}}};
 expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(restored))))[0]).toMatchObject({hp:prior.hp,maxHp:prior.hp,def:prior.def});
 robotFormalRuntime.validate(JSON.parse(JSON.stringify(restored)),departure);
});

it.each([4,11,18,23,25,29] as const)("M%s legacy v3 depot checkpoints retain pre-rebalance defenses",missionNumber=>{
 for(const difficulty of ["hardest","inferno"] as const){
  const departure={battleId:`legacy-v3-${missionNumber}-${difficulty}`,key:{difficulty:"hard" as const,missionNumber},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
  const state=createRobotFormalBattleState(departure,false,difficulty);
  if(state.objective.kind!=="early")throw Error("Expected early objective");
  const old={
    4:{hardest:{hp:320,def:55},inferno:{hp:450,def:60}},
    11:{hardest:{hp:440,def:66},inferno:{hp:620,def:72}},
    18:{hardest:{hp:570,def:79},inferno:{hp:810,def:86}},
    23:{hardest:{hp:640,def:88},inferno:{hp:900,def:96}},
    25:{hardest:{hp:670,def:90},inferno:{hp:950,def:98}},
    29:{hardest:{hp:720,def:97},inferno:{hp:1020,def:106}},
  }[missionNumber][difficulty];
  const legacy={...state,expansionObjectiveBalanceVersion:3 as const,objective:{...state.objective,state:{...state.objective.state,objects:{
    ...state.objective.state.objects,objects:state.objective.state.objects.objects.map(o=>({...o,hp:old.hp,maxHp:old.hp,def:old.def}))
  }}}};
  expect(getRobotBattleFacilities(decodeRobotBattleCore(JSON.parse(JSON.stringify(legacy))))[0]).toMatchObject({hp:old.hp,maxHp:old.hp,def:old.def});
  robotFormalRuntime.validate(JSON.parse(JSON.stringify(legacy)),departure);
 }
});
