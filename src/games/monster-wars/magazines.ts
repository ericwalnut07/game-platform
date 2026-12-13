import { compatible, models, weaponFor, weapons } from './catalog';
import type { Weapon } from './types';

export const magazines = {
  MG01: {name:'穿甲', effect:'2発目以降のDEF適用率 −15pt/発（下限20%）', mission:4},
  MG02: {name:'高威力', effect:'武装威力 ×1.15', mission:0},
  MG03: {name:'制圧射撃', effect:'同一対象に4ヒット以上で牽制15%', mission:8},
  MG04: {name:'部位破砕', effect:'部位ダメージ補正 +30pt', mission:10},
  MG05: {name:'高速給弾', effect:'基礎4連射以上でヒット数 +1', mission:6},
  MG06: {name:'長距離射撃', effect:'最大射程 +1', mission:12},
  MG07: {name:'精密射撃', effect:'部位ダメージ補正 +15pt', mission:14},
  MG08: {name:'狙撃用制圧', effect:'命中で牽制10%', mission:16},
  MG09: {name:'対装甲', effect:'基礎2連射以上の銃撃：発数−1、1発の威力×1.15、DEF無視＋60pt（合計上限100%）', mission:18},
} as const;
export type MagazineId = keyof typeof magazines;
export const magazineIds = Object.keys(magazines) as MagazineId[];

const modelMagazines: Readonly<Record<string, readonly MagazineId[]>> = {
  infantry: ['MG01', 'MG02', 'MG06'],
  assault: ['MG02', 'MG03', 'MG05'],
  heavyInfantry: ['MG01', 'MG02', 'MG06'],
  specialOps: ['MG01', 'MG03', 'MG06'],
  machineGun: ['MG01', 'MG03', 'MG05', 'MG06'],
  sniper: ['MG07', 'MG08'],
  mobileSniper: ['MG06', 'MG08'],
  specialSniper: ['MG07', 'MG08'],
  engineer: ['MG02', 'MG06'],
  fortEngineer: ['MG02', 'MG06'],
  specialEngineer: ['MG01', 'MG02'],
  combatEngineer: ['MG01', 'MG02', 'MG04'],
  apc: ['MG01', 'MG02', 'MG06'],
  armoredCar: ['MG01', 'MG02', 'MG06'],
  fireSupportCar: ['MG01', 'MG03', 'MG04', 'MG05'],
  scoutCar: ['MG02', 'MG03', 'MG06'],
  aa: ['MG01', 'MG03', 'MG05', 'MG06'],
  combinedAA: ['MG01', 'MG03', 'MG04', 'MG05'],
  helicopter: ['MG01', 'MG02', 'MG03', 'MG05'],
  lightHeli: ['MG02', 'MG05', 'MG06'],
  heavyHeli: ['MG01', 'MG03', 'MG04', 'MG05'],
  fighter: ['MG01', 'MG02', 'MG05'],
  multirole: ['MG01', 'MG03', 'MG04', 'MG06'],
  attackDrone: ['MG02', 'MG03', 'MG05'],
  barrierCar: ['MG02', 'MG06'],
};
const optionalWeaponMagazines: Readonly<Record<string, readonly MagazineId[]>> = {
  W01: ['MG01', 'MG02', 'MG04', 'MG06'],
  W02: ['MG01', 'MG02', 'MG03', 'MG04', 'MG05'],
  W03: ['MG01', 'MG02', 'MG03', 'MG04', 'MG05', 'MG06'],
  W04: ['MG01', 'MG02', 'MG03', 'MG04', 'MG05', 'MG06'],
  W05: ['MG06', 'MG07', 'MG08'],
  W06: ['MG06', 'MG07', 'MG08'],
  W07: ['MG01', 'MG02', 'MG03', 'MG04', 'MG05'],
  W08: ['MG01', 'MG02', 'MG03', 'MG04', 'MG05', 'MG06'],
};
function supportsAntiArmor(w:Weapon){
  return w.attribute==='gun'&&!w.kind&&!w.telegraph&&!w.corePending&&(w.hits??1)>=2;
}
const antiArmorOptions=Object.keys(weapons).filter(id=>/^W\d+$/.test(id)&&supportsAntiArmor(weapons[id]!));
export function compatibleMagazines(model:string):readonly MagazineId[]{
  const current=Object.hasOwn(modelMagazines,model)?modelMagazines[model]!:[];
  const m=Object.hasOwn(models,model)?models[model]:undefined;
  return m?.slots&&!m.corePending&&(m.weapons.some(id=>supportsAntiArmor(weaponFor(model,id)))||
    antiArmorOptions.some(id=>compatible(model,id,'official')))?[...current,'MG09']:current;
}
type MagazineCarrier={model:string; side?:string; magazine?:MagazineId|undefined};
export function magazineForWeapon(unit:MagazineCarrier, id:string, weapon:Weapon) {
  const { magazine } = unit;
  if (!magazine || unit.side==='enemy' || weapon.attribute!=='gun' || weapon.kind || weapon.telegraph) return undefined;
  // MG09 follows actual equipped attack eligibility, not the hard-coded lists for earlier magazines.
  if(magazine==='MG09'){
    const m=Object.hasOwn(models,unit.model)?models[unit.model]:undefined;
    return supportsAntiArmor(weapon)&&m?.slots&&!m.corePending&&
      (m.weapons.includes(id)||antiArmorOptions.includes(id)&&compatible(unit.model,id,'official'))?magazine:undefined;
  }
  if(!compatibleMagazines(unit.model).includes(magazine))return undefined;
  if (/^W\d+$/.test(id) && !optionalWeaponMagazines[id]?.includes(magazine)) return undefined;
  const hits = weapon.hits ?? 1;
  const minimum = magazine==='MG03'||magazine==='MG05'?4:magazine==='MG06'||magazine==='MG07'||magazine==='MG08'?1:2;
  if (hits<minimum || ((magazine==='MG07'||magazine==='MG08')&&hits!==1)) return undefined;
  return magazine;
}

export function magazineWeapon(unit:MagazineCarrier,id:string,weapon:Weapon):Weapon {
  switch(magazineForWeapon(unit,id,weapon)){
    case 'MG02':return {...weapon,power:weapon.power*1.15};
    case 'MG05':return {...weapon,hits:(weapon.hits??1)+1};
    case 'MG06':return {...weapon,range:[weapon.range[0],weapon.range[1]+1]};
    case 'MG09':return {...weapon,hits:(weapon.hits??1)-1,power:weapon.power*1.15,pierce:(weapon.pierce??0)+60};
    default:return weapon;
  }
}

export function suppressionOnHit(magazine:MagazineId|undefined,strikes:number):10|15|undefined {
  if(magazine==='MG03'&&strikes>=4)return 15;
  if(magazine==='MG08')return 10;
}
export const ownedMagazines = (wins:Readonly<Record<string,number>>, unlocked:readonly string[]=[]) => magazineIds.filter(id=>{
  const mission=magazines[id].mission;
  return unlocked.includes(id) || mission===0 || (wins['normal:M'+String(mission).padStart(2,'0')]??0)>0;
});

export function directMagazineRights(mission:number,difficulty:string):MagazineId[] {
  const cleared=difficulty==='normal'?mission-1:difficulty==='hard'?mission:40;
  return magazineIds.filter(id=>magazines[id].mission<=cleared);
}
