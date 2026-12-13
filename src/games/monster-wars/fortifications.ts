import type { Battle, Unit } from './battle-state';
import { cellsOf, inside, terrainAt } from './grid';
import type { Cell, Layer } from './types';

export const legacyFortMaxHp=300;
export const fortConstructionHp=(baseAttack:number)=>baseAttack*7;
// Earlier 1×1 and 2×2 forts do not store their maximum (both used 300 HP).
export type Fortification = {source:string; side:Unit['side']; percent:number; size?:2; hp?:number; maxHp?:number};

export function fortificationDurability(fort:Fortification){
  const maxHp=fort.maxHp??legacyFortMaxHp;
  return {hp:fort.hp??maxHp,maxHp};
}

export function fortificationCells([x,y]:Cell,size:1|2=2):Cell[]{
  return size===1?[[x,y]]:[[x,y],[x+1,y],[x,y+1],[x+1,y+1]];
}

export function fortificationEntryAt(b:Pick<Battle,'fortifications'>,[x,y]:Cell){
  const forts=b.fortifications;
  if(!forts)return undefined;
  const key=x+','+y;
  if(forts[key])return {key,fort:forts[key]};
  for(const candidate of [(x-1)+','+y,x+','+(y-1),(x-1)+','+(y-1)]){
    const fort=forts[candidate];
    if(fort?.size===2)return {key:candidate,fort};
  }
}

export function canConstructFortification(b:Battle,source:Unit,at:Cell){
  const cells=fortificationCells(at);
  const occupied=new Set(b.units.filter(u=>u.hp>0&&(u.side!==source.side||u.model==='facility'||u.model==='transport'))
    .flatMap(u=>cellsOf(u).filter(c=>c.layer==='ground').map(c=>String(c.at))));
  return cells.every(cell=>inside(cell,b.size)&&['plain','road'].includes(terrainAt(b,cell))&&
    !fortificationEntryAt(b,cell)&&!occupied.has(String(cell)));
}

export function coveredFortification(b:Battle,target:Unit,at:Cell,layer:Layer){
  if(layer!=='ground'||target.model==='facility'||target.model==='transport')return undefined;
  const entry=fortificationEntryAt(b,at);
  return entry?.fort.side===target.side?entry:undefined;
}

export function fortificationAt(b:Battle,target:Unit,at:Cell,layer:Layer){
  return coveredFortification(b,target,at,layer)?.fort;
}
