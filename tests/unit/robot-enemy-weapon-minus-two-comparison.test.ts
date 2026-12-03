import {expect,it} from "vitest";
import {getRobotExpansionEnemyPlan,getRobotExpansionEnemyWeaponLevel,type RobotExpansionEnemyModel} from "../../src/games/robot-tactics/expansionEnemyPresets";
import {getRobotWeaponDamageEstimate} from "../../src/games/robot-tactics/combatMath";
import {resolveRobotBasicPart} from "../../src/games/robot-tactics/equipment";

const profiles={
 baseline:{hStart:1.08,hGrowth:1.008,iStart:1.05,iGrowth:1.005},
 candidate:{hStart:0.90,hGrowth:1.008,iStart:0.96,iGrowth:1.004}
} as const;
function offenseRatio(p:typeof profiles[keyof typeof profiles],diff:"hardest"|"inferno",m:number){
 const h=p.hStart/1.08*(p.hGrowth/1.008)**(diff==="hardest"?m-1:29);
 return diff==="hardest"?h:h*p.iStart/1.05*(p.iGrowth/1.005)**(m-1);
}
function deriveStats(plan:ReturnType<typeof getRobotExpansionEnemyPlan>,level:number,ratio:number){
 const parts=plan.weapons.map(w=>resolveRobotBasicPart(w.id,level));
 const bonus=(stat:"melee"|"ranged")=>parts.reduce((sum,p)=>sum+(p.statModifiers[stat]??0),0);
 return {melee:Math.round(plan.baseStats.melee*ratio)+bonus("melee"),
   ranged:Math.round(plan.baseStats.ranged*ratio)+bonus("ranged")};
}
it("compares unchanged, weapon -2, stat slope candidate, and combined across six missions",()=>{
 const types:{label:string;model:RobotExpansionEnemyModel}[]=[
  {label:"light-mobile-A",model:{kind:"light",chassis:"mobile",model:"A"}},
  {label:"light-ranged-A",model:{kind:"light",chassis:"ranged",model:"A"}},
  {label:"medium-melee-B",model:{kind:"solo",modelId:"medium-melee-B"}},
  {label:"medium-ranged-B",model:{kind:"solo",modelId:"medium-ranged-B"}}
 ];
 for(const missionNumber of [1,5,8,15,22,29] as const)
 for(const difficulty of ["hardest","inferno"] as const){
   const level=getRobotExpansionEnemyWeaponLevel({missionNumber,difficulty});
   expect(level-2).toBeGreaterThanOrEqual(1);
   for(const {label,model} of types){
     const plan=getRobotExpansionEnemyPlan({missionNumber,difficulty},model);
     const results=(["baseline","weaponMinus2","statCandidate","combined"] as const).map(key=>{
       const weaponLevel=key==="weaponMinus2"||key==="combined"?level-2:level;
       const ratio=key==="statCandidate"||key==="combined"?offenseRatio(profiles.candidate,difficulty,missionNumber):1;
       const stats=deriveStats(plan,weaponLevel,ratio);
       const rows=plan.weapons.map(w=>{
         const weapon=resolveRobotBasicPart(w.id,weaponLevel);
         const estimate=getRobotWeaponDamageEstimate({weaponId:w.id,weaponLevel,attackStats:stats,targetDef:32,mode:"normal"});
         return {id:w.id,level:weaponLevel,power:weapon.weaponPower,stat:stats[estimate.attackStatKind],damage:estimate.baseDamage};
       });
       return {key,rows,damage:Math.max(...rows.map(x=>x.damage))};
     });
     expect(results[0]!.damage).toBeGreaterThanOrEqual(results[1]!.damage);
     expect(results[0]!.damage).toBeGreaterThanOrEqual(results[2]!.damage);
     expect(results[1]!.damage).toBeGreaterThanOrEqual(results[3]!.damage);
     expect(results[2]!.damage).toBeGreaterThanOrEqual(results[3]!.damage);
     console.log("WEAPON_MINUS_TWO "+JSON.stringify({missionNumber,difficulty,label,results}));
   }
 }
});