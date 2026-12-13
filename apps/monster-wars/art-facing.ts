import type { Battle, BattleEvent, Unit } from '../../src/games/monster-wars/battle-state';
import { weaponFor } from '../../src/games/monster-wars/catalog';
import { bodyCells } from './unit-art-pose';
import type { Direction } from '../../src/games/monster-wars/types';

type Point = readonly [number, number];
export type ArtworkFacings = ReadonlyMap<string, Direction>;

export function directionToward(from:Point,to:Point,preferred:Direction):Direction {
  const dx=to[0]-from[0],dy=to[1]-from[1];
  if(!dx&&!dy)return preferred;
  const x:Direction=dx>0?1:3,y:Direction=dy>0?2:0;
  return Math.abs(dx)>Math.abs(dy)?x:Math.abs(dx)<Math.abs(dy)?y:preferred===y?y:x;
}

// Keep the drawing aligned with the pose that governs weapon legality and the escort route.
export function usesBattleFacing(u:Pick<Unit,'model'|'weapons'>):boolean {
  return u.model==='transport'||u.weapons.some(id=>{
    const w=weaponFor(u.model,id);
    return !!w.directed||w.shape==='cone'&&!w.aimCone&&w.status!=='burn';
  });
}

export function actionArtworkFacing(event:BattleEvent,current:Direction,u?:Unit) {
  if(u&&usesBattleFacing(u)){
    return event.kind==='move'&&!event.forced?event.facing:undefined;
  }
  if(event.kind==='attack')return directionToward(event.origin,event.aim,current);
  if(event.kind!=='move'||event.forced)return undefined;
  return event.from[0]===event.to[0]&&event.from[1]===event.to[1]
    ?event.facing:directionToward(event.from,event.to,current);
}

export function artworkFacings(units:readonly Unit[],recent?:ArtworkFacings):Map<string,Direction> {
  const positions=units.filter(u=>u.hp>0&&u.model!=='facility').map(u=>{
    const cells=bodyCells(u);
    const n=cells.length;
    const at:Point=n?[cells.reduce((sum,c)=>sum+c[0],0)/n,cells.reduce((sum,c)=>sum+c[1],0)/n]:u.at;
    return {u,at};
  });
  const result=new Map<string,Direction>();
  for(const {u,at} of positions){
    if(usesBattleFacing(u)){result.set(u.id,u.facing);continue;}
    const remembered=recent?.get(u.id);
    if(remembered!==undefined){result.set(u.id,remembered);continue;}
    let nearest:Point|undefined,distance=Infinity;
    for(const other of positions){
      if(other.u.side===u.side)continue;
      const dx=at[0]-other.at[0],dy=at[1]-other.at[1],d=dx*dx+dy*dy;
      if(d>0&&d<distance){distance=d;nearest=other.at;}
    }
    result.set(u.id,nearest?directionToward(at,nearest,u.facing):u.facing);
  }
  return result;
}

// Presentation only. Never store these headings in a battle or change its footprints.
export class ArtworkFacingMemory {
  private encounter:Pick<Battle,'id'|'stage'|'round'|'revision'>|undefined;
  private recent=new Map<string,Direction>();
  clear(){this.encounter=undefined;this.recent.clear();}
  forBattle(b:Battle):ArtworkFacings {
    const same=this.encounter?.id===b.id&&this.encounter.stage===b.stage&&
      this.encounter.round===b.round&&this.encounter.revision===b.revision;
    return artworkFacings(b.units,same?this.recent:undefined);
  }
  advance(before:Battle,after:Battle){
    const initial=this.forBattle(before);
    if(this.encounter?.id!==before.id||this.encounter.stage!==before.stage||
      this.encounter.round!==before.round||this.encounter.revision!==before.revision||before.round!==after.round)this.clear();
    this.encounter=after;
    const afterFacings=artworkFacings(after.units);
    const units=new Map(after.units.filter(u=>u.hp>0).map(u=>[u.id,u]));
    for(const id of this.recent.keys())if(!units.has(id))this.recent.delete(id);
    for(const event of after.events??[]){
      const id=event.kind==='attack'?event.source:event.kind==='move'?event.entity:undefined;
      const u=id===undefined?undefined:units.get(id);
      if(!u||usesBattleFacing(u))continue;
      const heading=actionArtworkFacing(event,this.recent.get(u.id)??initial.get(u.id)??afterFacings.get(u.id)??u.facing);
      if(heading!==undefined)this.recent.set(u.id,heading);
    }
  }
}
