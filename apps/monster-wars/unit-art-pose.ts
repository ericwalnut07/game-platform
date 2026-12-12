import type { Unit } from '../../src/games/monster-wars/battle-state';
import { modelFor } from '../../src/games/monster-wars/catalog';
import { cellsOf } from '../../src/games/monster-wars/grid';

export const airArtLift=.75;
export const bodyLayer=(u:Unit)=>u.flightLayer??modelFor(u.model).layer;
export const bodyCells=(u:Unit)=>cellsOf(u).filter(c=>c.layer===bodyLayer(u)).map(c=>c.at);
export const unitArtLift=(u:Unit,base=0)=>modelFor(u.model).airMove
  ?bodyLayer(u)==='air'?(base||airArtLift):0
  :base;
