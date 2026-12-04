import type { Battle, Unit } from './battle-state';
import { cellsOf, inside, same, terrainAt } from './grid';
import type { Cell, Layer } from './types';

export type Fortification = {source:string; side:Unit['side']; percent:number};

export function canConstructFortification(b:Battle,source:Unit,at:Cell){
  return inside(at,b.size)&&['plain','road'].includes(terrainAt(b,at))&&!b.fortifications?.[String(at)]&&
    !b.units.some(u=>u.hp>0&&(u.side!==source.side||u.model==='facility'||u.model==='transport')&&
      cellsOf(u).some(cell=>same(cell.at,at)));
}

export function fortificationAt(b:Battle,target:Unit,at:Cell,layer:Layer){
  const fort=b.fortifications?.[String(at)];
  return layer==='ground'&&fort?.side===target.side&&target.model!=='facility'&&target.model!=='transport'?fort:undefined;
}
