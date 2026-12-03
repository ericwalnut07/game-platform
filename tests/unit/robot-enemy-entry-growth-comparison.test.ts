import { expect,it } from "vitest";
import { getRobotExpansionEnemyPlan,getRobotExpansionEnemyWeaponLevel } from "../../src/games/robot-tactics/expansionEnemyPresets";
import { getRobotWeaponDamageEstimate } from "../../src/games/robot-tactics/combatMath";

// Candidate starts and per-mission growth apply ONLY to melee/ranged.
// Existing weapons, defense, HP and all other stats are frozen.
const profiles={
 original:{hardestStart:1.08,hardestGrowth:1.008,infernoStart:1.05,infernoGrowth:1.005},
 gentler:{hardestStart:0.92,hardestGrowth:1.006,infernoStart:0.96,infernoGrowth:1.004},
 balanced:{hardestStart:0.90,hardestGrowth:1.008,infernoStart:0.96,infernoGrowth:1.004},
 lowOpening:{hardestStart:0.86,hardestGrowth:1.008,infernoStart:0.92,infernoGrowth:1.005}
} as const;

function candidateMultiplier(p:typeof profiles[keyof typeof profiles],difficulty:"hardest"|"inferno",mission:number){
 const h=p.hardestStart/1.08*(p.hardestGrowth/1.008)**(difficulty==="hardest"?mission-1:29);
 return difficulty==="hardest"?h:h*p.infernoStart/1.05*(p.infernoGrowth/1.005)**(mission-1);
}
it("compares entry multiplier vs growth coefficient across early, middle and late enemies with weapons unchanged",()=>{
 for(const missionNumber of [1,5,8,15,22,29] as const)for(const difficulty of ["hardest","inferno"] as const){
  const samples=[{kind:"light" as const,chassis:"mobile" as const,model:"A" as const},
   {kind:"solo" as const,modelId:"medium-ranged-B"}];
  for(const model of samples){
   const old=getRobotExpansionEnemyPlan({missionNumber,difficulty},model);
   const weapon=old.weapons[0]!;
   const original= getRobotWeaponDamageEstimate({weaponId:weapon.id,weaponLevel:weapon.level,
       attackStats:{melee:old.stats.melee,ranged:old.stats.ranged},targetDef:32,mode:"normal"});
   const results=Object.entries(profiles).map(([name,p])=>{
    const factor=candidateMultiplier(p,difficulty,missionNumber);
    const stats={
      melee:Math.round(old.baseStats.melee*factor)+(old.stats.melee-old.baseStats.melee),
      ranged:Math.round(old.baseStats.ranged*factor)+(old.stats.ranged-old.baseStats.ranged)
    };
    const attack=getRobotWeaponDamageEstimate({weaponId:weapon.id,weaponLevel:weapon.level,attackStats:stats,targetDef:32,mode:"normal"});
    return {name,factor:+factor.toFixed(4),stat:stats[attack.attackStatKind],damage:attack.baseDamage,damagePct:+(attack.baseDamage/original.baseDamage*100).toFixed(1)};
   });
   console.log("SLOPE_COMPARISON "+JSON.stringify({missionNumber,difficulty,unit:model.kind==="light"?"mobile-light-A":"medium-ranged-B",weapon:weapon.id,level:weapon.level,oldStat:old.stats[original.attackStatKind],oldDamage:original.baseDamage,results}));
   expect(results[0]!.damage).toBe(original.baseDamage);
   expect(results.slice(1).every(x=>x.damage<=original.baseDamage)).toBe(true);
   expect(old.weapons[0]!.level).toBe(getRobotExpansionEnemyWeaponLevel({missionNumber,difficulty}));
  }
 }
});
