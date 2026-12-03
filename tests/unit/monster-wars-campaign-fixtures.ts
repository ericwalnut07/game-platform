import type { Battle } from '../../src/games/monster-wars/battle-state';
import { act, command, type Action } from '../../src/games/monster-wars/battle';
import type { Cell, RosterEntry } from '../../src/games/monster-wars/types';

export const entry=(model:string,weapons:string[]=[],equipment:string[]=[]):RosterEntry=>({model,weapons,equipment});
export const rosters={
  MVP01:[entry('tank',['W09'],['P09']),entry('tank',['W09']),entry('apc'),entry('apc'),entry('infantry',['W01']),entry('infantry',['W45'])],
  easy02:[entry('tank'),entry('aa',['W14']),entry('helicopter'),entry('repair'),entry('apc'),entry('infantry',['W13']),entry('infantry',['W45'])],
  normal02:[entry('tank',['W09']),entry('aa',['W14']),entry('aa',['W14']),entry('repair'),entry('apc'),entry('infantry',['W13']),entry('infantry',['W45'])],
  easy03:[entry('heavyArt',[],['P03']),entry('tank',['W11']),entry('lightArt'),entry('apc',['W04']),entry('infantry',['W13']),entry('infantry',['W26'])],
  normal03:[entry('heavyArt',['W20'],['P03']),entry('tank',['W11']),entry('lightArt'),entry('repair'),entry('infantry',['W13']),entry('infantry',['W26']),entry('infantry',['W45'])],
};
export const formations:Cell[][]=[
  [[7,12],[8,12],[6,12],[9,12],[5,12],[10,12]],
  [[8,14],[9,14],[10,14],[8,15],[6,14],[11,14],[10,15]],
  [[7,15],[9,15],[11,15],[14,15],[8,16],[12,16],[14,17]],
];
export function advance(b:Battle,a:Action){
  const next=act(b,command(b,a));
  if(!next)throw Error(b.mission+' R'+b.round+' rejected '+JSON.stringify(a));
  return next;
}
