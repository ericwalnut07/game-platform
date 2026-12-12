import type { Battle, BattleEvent } from '../../src/games/monster-wars/battle-state';
import type { Cell, Layer } from '../../src/games/monster-wars/types';
import { modelFor } from '../../src/games/monster-wars/catalog';
import { projectedCell } from './vfx/anchors';
import type { LayerView } from './board';

type DamageEvent = Extract<BattleEvent,{amount:number}>;
export type DamageMark={target:string;at:Cell;layer:Layer;amount:number};
export function damageMark(e:DamageEvent,unit:Battle['units'][number]):DamageMark|undefined{
  if(e.kind!=='damage'||e.part||e.cause==='burn'||e.amount<=0)return;
  return {target:e.target,at:e.at??unit.at,layer:e.layer??unit.flightLayer??modelFor(unit.model).layer,amount:e.amount};
}
const duration=600;
const scope=(battle:Battle)=>battle.id+':'+(battle.stage??1);
type NumberFrame=DamageMark&{id:number;scope:string;until:number};
export class DamageNumbers{
  private serial=0;
  private active:NumberFrame[]=[];
  clear(root:HTMLElement){
    this.active=[];
    root.querySelectorAll('.damage-number').forEach(el=>el.remove());
  }
  show(root:HTMLElement,battle:Battle,view:LayerView,marks:readonly DamageMark[]){
    if(!marks.length)return;
    const until=performance.now()+duration;
    const batch=marks.map(mark=>({...mark,id:++this.serial,scope:scope(battle),until}));
    this.active.push(...batch);
    this.paint(root,battle,view);
    window.setTimeout(()=>{
      const ids=new Set(batch.map(mark=>mark.id));
      this.active=this.active.filter(mark=>!ids.has(mark.id));
      for(const mark of batch)root.querySelector('[data-damage-number="'+mark.id+'"]')?.remove();
    },duration);
  }
  paint(root:HTMLElement,battle:Battle,view:LayerView){
    const plane=root.querySelector<HTMLElement>('.battle-field .effect-plane');
    if(!plane)return;
    const now=performance.now();
    const groups=new Map<string,number>();
    this.active=this.active.filter(mark=>mark.until>now);
    for(const mark of this.active){
      if(mark.scope!==scope(battle)||view!=='both'&&view!==mark.layer)continue;
      const key=mark.layer+':'+mark.at,stack=groups.get(key)??0;
      groups.set(key,stack+1);
      if(plane.querySelector('[data-damage-number="'+mark.id+'"]'))continue;
      const [x,y]=projectedCell(mark.at,battle.size,mark.layer);
      const badge=document.createElement('span');
      badge.className='damage-number';
      badge.dataset.damageNumber=String(mark.id);
      badge.dataset.target=mark.target;
      badge.dataset.cell=String(mark.at);
      badge.textContent='−'+mark.amount;
      badge.style.setProperty('--x',String(x));badge.style.setProperty('--y',String(y));
      badge.style.setProperty('--damage-stack',String(stack));
      badge.style.animationDelay=Math.min(0,mark.until-now-duration)+'ms';
      plane.append(badge);
    }
  }
  remaining(battle:Battle){
    const now=performance.now();
    return Math.max(0,...this.active.filter(mark=>mark.scope===scope(battle)).map(mark=>mark.until-now));
  }
}
