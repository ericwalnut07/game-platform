import { expect, it } from "vitest";
import { createRobotOfflineProgress } from "../../src/games/robot-tactics/offlineProgress";
import { createRobotFormalBattleState } from "../../src/games/robot-tactics/stageDeployment";
import { decodeRobotBattleCore, getRobotBattleFacilities } from "../../src/games/robot-tactics/battleState";
import { robotFormalRuntime } from "../../src/games/robot-tactics/formalRuntime";
import { applyRobotExpansionObjectiveBalance } from "../../src/games/robot-tactics/expansionObjectiveBalance";
import { createRobotObjectiveObjects } from "../../src/games/robot-tactics/objectiveObjects";
import { getRobotStagePlan } from "../../src/games/robot-tactics/stageCatalog";

const depot = {
  4: { hard:{hp:190,def:50}, hardest:{hp:320,def:55}, inferno:{hp:450,def:60} },
  11: { hard:{hp:260,def:60}, hardest:{hp:440,def:66}, inferno:{hp:620,def:72} },
  18: { hard:{hp:340,def:72}, hardest:{hp:570,def:79}, inferno:{hp:810,def:86} },
  23: { hard:{hp:380,def:80}, hardest:{hp:640,def:88}, inferno:{hp:900,def:96} },
  25: { hard:{hp:400,def:82}, hardest:{hp:670,def:90}, inferno:{hp:950,def:98} },
  29: { hard:{hp:430,def:88}, hardest:{hp:720,def:97}, inferno:{hp:1020,def:106} },
} as const;

for (const missionNumber of [4,11,18,23,25,29] as const) {
  for (const difficulty of ["hardest","inferno"] as const) {
    it(`M${missionNumber} ${difficulty} has two independently balanced depot HP pools, reload-safe`,()=>{
      const departure={battleId:`depot-${missionNumber}-${difficulty}`,key:{difficulty:"hard" as const,missionNumber},party:createRobotOfflineProgress().party,expansionDifficulty:difficulty};
      const state=createRobotFormalBattleState(departure,false,difficulty);
      const objects=getRobotBattleFacilities(state);
      expect(state.expansionObjectiveBalanceVersion).toBe(3);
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
