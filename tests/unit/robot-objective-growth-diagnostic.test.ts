import { it, expect } from "vitest";
import { getRobotStagePlan } from "../../src/games/robot-tactics/stageCatalog";
import { getRobotFrameStatPlan } from "../../src/games/robot-tactics/growth";
import { getRobotWeaponDamageEstimate } from "../../src/games/robot-tactics/combatMath";
import { getRobotExpansionEnemyWeaponLevel } from "../../src/games/robot-tactics/expansionEnemyPresets";
import { getRobotExpansionObjectiveBalanceVersion, applyRobotExpansionObjectiveBalance } from "../../src/games/robot-tactics/expansionObjectiveBalance";
import { createRobotObjectiveObjects } from "../../src/games/robot-tactics/objectiveObjects";

const missions=[4,11,18,23,25,29] as const;
const weapons=["plasma-blade","phase-lance","linear-sniper","pulse-assault","aether-rail-cannon"] as const;
const levels=(n:number, diff:"hard"|"hardest"|"inferno")=>diff==="hard"?
getRobotStagePlan({missionNumber:n,difficulty:"hard"}).referenceEnemyCoreLevel!:
Math.round((diff==="hardest"?42:62)+(n-1)*19/29);
const partLevel=(n:number,diff:"hard"|"hardest"|"inferno")=>diff==="hard"?
getRobotStagePlan({missionNumber:n,difficulty:"hard"}).enemyWeaponLevel!:
getRobotExpansionEnemyWeaponLevel({missionNumber:n,difficulty:diff});
const hpDef=(n:number,diff:"hard"|"hardest"|"inferno")=>{
 const objects=createRobotObjectiveObjects(getRobotStagePlan({missionNumber:n,difficulty:"hard"}));
 if(diff==="hard")return {hp:objects.objects[0]!.maxHp,def:objects.objects[0]!.def};
 const obj=applyRobotExpansionObjectiveBalance(objects,n,diff,getRobotExpansionObjectiveBalanceVersion(n,diff));
 return {hp:obj.objects[0]!.maxHp,def:obj.objects[0]!.def};
};
const damage=(n:number,diff:"hard"|"hardest"|"inferno",def:number,weaponId:string,frameId="attack-1")=>{
 const stat=getRobotFrameStatPlan(frameId,levels(n,diff)).stats;
 return getRobotWeaponDamageEstimate({weaponId,weaponLevel:partLevel(n,diff),attackStats:{melee:stat.melee!,ranged:stat.ranged!},targetDef:def,mode:"normal"}).baseDamage;
};

it("prints stage-specific core-growth/weapon-damage comparison for all depot objectives",()=>{
 for(const n of missions){
  const current=["hard","hardest","inferno"].map(key=>{
    const diff=key as "hard"|"hardest"|"inferno", p=hpDef(n,diff);
    const fixedDef=hpDef(n,"hard").def;
    return {difficulty:diff,core:levels(n,diff),part:partLevel(n,diff),...p,
      examples:Object.fromEntries(weapons.map(w=>[w,{
        dmg:damage(n,diff,p.def,w),hits:Math.ceil(p.hp/damage(n,diff,p.def,w)),
        fixedDefDamage:damage(n,diff,fixedDef,w),fixedDefHits:Math.ceil(p.hp/damage(n,diff,fixedDef,w))
      }]))};
  });
  console.log("GROWTH_DEPOT "+JSON.stringify({mission:n,current}));
 }
 expect(missions.length).toBe(6);
});
