import {expect,it} from "vitest";
import {createRobotOfflineProgress} from "../../src/games/robot-tactics/offlineProgress";
import {createRobotFormalBattleState} from "../../src/games/robot-tactics/stageDeployment";
import {commitRobotBattleDefend,getRobotBattleActor,getRobotBattleFacilities,getRobotBattleResult,getRobotBattleUnit,robotBattleIsAlly,robotBattleTurnId} from "../../src/games/robot-tactics/battleState";
import {commitRobotNpcTurn} from "../../src/games/robot-tactics/battleNpc";
import {scheduleRobotFormalBattle} from "../../src/games/robot-tactics/formalRuntime";
import {getRobotExpansionEnemyPlan,type RobotExpansionEnemyModel} from "../../src/games/robot-tactics/expansionEnemyPresets";
import {getRobotExpansionEnemyWeapons} from "../../src/games/robot-tactics/expansionEnemyWeapons";

const profiles={
  original:{hStart:1.08,hGrowth:1.008,iStart:1.05,iGrowth:1.005},
  balanced:{hStart:0.90,hGrowth:1.008,iStart:0.96,iGrowth:1.004},
  gentler:{hStart:0.92,hGrowth:1.006,iStart:0.96,iGrowth:1.004}
} as const;
const ratio=(p:typeof profiles[keyof typeof profiles],diff:"hardest"|"inferno",mission:number)=>{
  const h=p.hStart/1.08*(p.hGrowth/1.008)**(diff==="hardest"?mission-1:29);
  return diff==="hardest"?h:h*p.iStart/1.05*(p.iGrowth/1.005)**(mission-1);
};
it("M05 and M08 compare authentic NPC first-round attacks with separately reduced offensive growth",()=>{
 for(const m of [5,8] as const)for(const diff of ["hardest","inferno"] as const){
  const departure={battleId:`entry-${m}-${diff}`,key:{missionNumber:m,difficulty:"hard" as const},party:createRobotOfflineProgress().party,expansionDifficulty:diff};
  const original=createRobotFormalBattleState(departure,false,diff);
  for(const [name,p] of Object.entries(profiles)){
    const scale=ratio(p, diff, m);
    const units=original.units.map(u=>{
      if(robotBattleIsAlly(u))return u;
      // No change to weapon list, levels or stats except melee/ranged.
      // Old base stats already include the original growth. Preserve any
      // equipped-weapon stat bonuses without scaling them away.
      const weaponStats=u.parts.map(part=>part.partId);
      const updated={
        melee:Math.round(u.stats.melee*scale),
        ranged:Math.round(u.stats.ranged*scale)
      };
      void weaponStats;
      return {...u,stats:{...u.stats,...updated}};
    });
    let state=scheduleRobotFormalBattle({...original,units}),hits:Record<string,number>={};
    let damage=0,steps=0;
    for(let i=0;i<90&&getRobotBattleResult(state).result==="ongoing"&&state.allied.round===1;i++){
      const actor=getRobotBattleActor(state),source=getRobotBattleUnit(state,actor.unitIds[0]!);
      const before=getRobotBattleFacilities(state)[0]!.hp;
      const next=source.kind==="controlled"
        ?commitRobotBattleDefend(state,{actionId:`diag-${i}`,turnId:robotBattleTurnId(state)})
        :commitRobotNpcTurn(state,{actionId:`diag-${i}`,turnId:robotBattleTurnId(state)});
      const value=before-getRobotBattleFacilities(next)[0]!.hp;
      damage+=value;if(value>0)hits[actor.id]=(hits[actor.id]??0)+value;
      state=getRobotBattleResult(next).result==="ongoing"?scheduleRobotFormalBattle(next):next;
      steps++;
    }
    console.log("ENTRY_GROWTH_OPENING "+JSON.stringify({mission:m,difficulty:diff,name,ratio:+scale.toFixed(4),r1Damage:damage,
      initialHp:getRobotBattleFacilities(original)[0]!.hp,remaining:getRobotBattleFacilities(state)[0]!.hp,
      r1Survived:state.allied.round>1,result:getRobotBattleResult(state).result,hits,steps}));
    expect(steps).toBeGreaterThan(0);
  }
 }
});