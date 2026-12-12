import type { Battle, Unit } from './battle-state';

// Normal weapon power only. Keep the unit's stats, part rules, statuses and action count intact.
const normalBossPower:Readonly<Record<string,Readonly<Record<string,number>>>>={
  R18:{titanShoulder:.80,titanAntiAir:.85},
  R17:{fortressAA:.85},
  B03:{nexaGun:.78},
  K23:{K23Beam:.83},
  K26:{K26Heat:.78,K26Tail:.86,K26Spines:.78},
  R20:{omniSword:.75},
  B04:{genesionHeat:.65,genesionShockwave:.72,genesionClaw:.78},
};

export function bossWeaponPower(
  battle:Pick<Battle,'bossBalance'|'mission'|'stage'>,
  attacker:Pick<Unit,'side'|'model'|'genesionForm'>,
  weapon:string,
  telegraph?:boolean,
):number {
  if(battle.bossBalance!==1||attacker.side!=='enemy'||telegraph)return 1;
  if(attacker.model==='B04'&&(battle.mission!=='M40'||battle.stage!==2||attacker.genesionForm==='complete-fusion'))return 1;
  return normalBossPower[attacker.model]?.[weapon]??1;
}


// Keep EMP splash damage, but reserve the disable for the impact cell.
// Legacy campaign saves and Complete Fusion retain the original behavior.
export function bossStopIsCenterOnly(
  battle:Pick<Battle,'campaignBalance'|'mission'|'stage'>,
  attacker:Pick<Unit,'side'|'model'|'genesionForm'>,
  weapon:string,
):boolean {
  return !!battle.campaignBalance&&battle.mission==='M40'&&battle.stage===2&&
    attacker.side==='enemy'&&attacker.model==='B04'&&weapon==='genesionEmp'&&
    attacker.genesionForm!=='complete-fusion';
}

// Complete Fusion is deliberately harder in new Inferno M40 sorties only.
function hasFullFusionArmor(b:Pick<Battle,'mission'|'stage'|'difficulty'|'campaignBalance'>, u:Pick<Unit,'side'|'model'|'genesionForm'>){
  return b.mission==='M40'&&b.stage===2&&b.difficulty==='inferno'&&b.campaignBalance===54&&
    u.side==='enemy'&&u.model==='B04'&&u.genesionForm==='complete-fusion';
}
const fullFusionRatio=55/100;
export function fusionEntryHpFloor(b:Parameters<typeof hasFullFusionArmor>[0],u:Parameters<typeof hasFullFusionArmor>[1],maxHp:number){
  return hasFullFusionArmor(b,u)?Math.ceil(maxHp*fullFusionRatio):0;
}
export function fusionBodyDamageFactor(b:Parameters<typeof hasFullFusionArmor>[0],u:Parameters<typeof hasFullFusionArmor>[1],part?:string){
  return !part&&hasFullFusionArmor(b,u)?fullFusionRatio:1;
}
