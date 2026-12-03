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

const candidate = {
  4: { hardest: { hp: 320, def: 50 }, inferno: { hp: 450, def: 50 } },
  11: { hardest: { hp: 440, def: 60 }, inferno: { hp: 590, def: 60 } },
  18: { hardest: { hp: 540, def: 72 }, inferno: { hp: 690, def: 72 } },
  23: { hardest: { hp: 570, def: 80 }, inferno: { hp: 740, def: 80 } },
  25: { hardest: { hp: 610, def: 82 }, inferno: { hp: 790, def: 82 } },
  29: { hardest: { hp: 610, def: 88 }, inferno: { hp: 780, def: 88 } },
} as const;

it("compares flat-Hard DEF and growth-calibrated depot HP for five representative weapons",()=>{
 for(const n of missions){
  const hard=hpDef(n,"hard");
  const baseline=weapons.map(w=>Math.ceil(hard.hp/damage(n,"hard",hard.def,w)));
  const data=(["hardest","inferno"] as const).map(diff=>{
   const p=candidate[n][diff];
   const hits=weapons.map(w=>Math.ceil(p.hp/damage(n,diff,p.def,w)));
   const previous=hpDef(n,diff);
   const oldHits=weapons.map(w=>Math.ceil(previous.hp/damage(n,diff,previous.def,w)));
   return {difficulty:diff,proposed:p,hits,oldHits,hardHits:baseline,
     ratio:hits.map((count,i)=>Math.round(count/baseline[i]!*100)/100)};
  });
  console.log("GROWTH_CANDIDATE "+JSON.stringify({mission:n,data}));
  expect(data[0]!.hits.every((count,i)=>count>=baseline[i]!)).toBe(true);
  expect(data[1]!.hits.every((count,i)=>count>=data[0]!.hits[i]!)).toBe(true);
 }
});
