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
export const compatibleMagazines = (model:string) => Object.hasOwn(modelMagazines,model)?modelMagazines[model]!:[];
type MagazineCarrier={model:string; side?:string; magazine?:MagazineId|undefined};
export function magazineForWeapon(unit:MagazineCarrier, id:string, weapon:Weapon) {
  const { magazine } = unit;
  if (!magazine || unit.side==='enemy' || !compatibleMagazines(unit.model).includes(magazine) ||
    weapon.attribute!=='gun' || weapon.kind || weapon.telegraph) return undefined;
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
