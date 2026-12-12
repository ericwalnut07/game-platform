import { disrupted } from '../../src/games/monster-wars/battle-state';
import { layerName, name, type Unit } from '../../src/games/monster-wars/battle-state';
import { modelFor } from '../../src/games/monster-wars/catalog';
import { cellsOf } from '../../src/games/monster-wars/grid';
import { arrows, project, screenX, screenY } from './projection';
import { esc } from './presentation';

const zoomStep=1.28;
const maxCell=80;
type Point=readonly [number,number];

export const unitLayer=(u:Unit)=>modelFor(u.model).airCells?'地上・空中':layerName(modelFor(u.model).layer);
export const unitStatus=(u:Unit,round:number)=>[
  (u.electronicStop?.through??0)>=round?(u.electronicStop?.reduced?'電子停止軽減':'電子停止'):'',disrupted(u,round)?'電磁障害':'',
  u.guarding?'防御':'',u.overwatch?'迎撃':'',u.burn?'燃焼':'',u.chill?'冷却':'',u.bound?.frozen&&u.bound.through>=round?'凍結':'',u.shellBreak?'外殻破損':'',u.armorBreak?'装甲破壊':'',u.regenerationSuppressed?'再生抑制':'',
].filter(Boolean).join('・');
export const hpGauge=(u:Unit)=>'<progress class="roster-hp" aria-label="'+esc(name(u))+' 現在HP" value="'+u.hp+'" max="'+u.maxHp+'"></progress>';

export function roster(title:string,units:Unit[],selected:string,round:number,actionable?:number){
  return '<section class="roster '+(actionable===undefined?'enemy-roster':'ally-roster')+'"><h2>'+title+
    ' <small>'+units.length+'隊'+(actionable===undefined?'':'・行動可 '+actionable)+'</small></h2>'+
    '<div class="roster-scroll" data-scroll="'+(actionable===undefined?'enemy':'ally')+'">'+units.map(u=>{
      const own=u.side==='player'&&u.model!=='facility';
      const state=own?((u.move||u.main?'行動可':'行動済')+'・'+(u.automatic?'オート':'手動')):'';
      return '<button type="button" class="roster-unit" data-a="unit" data-value="'+esc(u.id)+'" aria-pressed="'+(u.id===selected)+'">'+
        '<span class="roster-name">'+esc(name(u))+'</span><span class="roster-hp-text">'+u.hp+'/'+u.maxHp+'</span>'+
        hpGauge(u)+'<span class="roster-state">'+unitLayer(u)+(modelFor(u.model).facing?' '+arrows[u.facing]:'')+
        (state?'・'+state:'')+(unitStatus(u,round)?'・'+unitStatus(u,round):'')+'</span></button>';
    }).join('')+'</div></section>';
}

export class BattleCamera {
  cell=0;
  private nextFit=false;
  private nextScale=1;
  private focusPoint:Point|undefined;

  reset(){this.cell=0;this.nextScale=1;this.focusPoint=undefined;this.nextFit=true;}
  start(){this.reset();this.nextScale=zoomStep**2;}
  overview(){this.reset();}
  zoom(direction:number){this.nextScale=direction>0?zoomStep:1/zoomStep;}
  focus(u:Unit,size:number){
    const at=cellsOf(u).filter(c=>c.layer===modelFor(u.model).layer).map(c=>c.at);
    const center=(values:number[])=>(Math.min(...values)+Math.max(...values)+1)/2;
    this.focusPoint=project(center(at.map(c=>c[0])),center(at.map(c=>c[1])),size);
  }

  read(root:HTMLElement):Point|undefined{
    const pane=root.querySelector('.battle-field .board-scroller'),board=pane?.querySelector('.board');
    if(!pane||!board||!this.cell)return;
    const viewport=pane.getBoundingClientRect(),map=board.getBoundingClientRect();
    return [(viewport.left+pane.clientLeft+pane.clientWidth/2-map.left)/this.cell,
      (viewport.top+pane.clientTop+pane.clientHeight/2-map.top)/this.cell];
  }

  private fit(pane:HTMLElement,width:number,height:number){
    return Math.max(1,Math.floor(Math.min((pane.clientWidth-2)/(width+1.20),
      (pane.clientHeight-2)/(height+2.73))));
  }

  pinch(pane:HTMLElement,scale:number,from:Point,to:Point){
    const frame=pane.querySelector<HTMLElement>('.board-frame'),board=frame?.querySelector('.board');
    if(!frame||!board||!this.cell||!Number.isFinite(scale)||scale<=0)return;
    const before=board.getBoundingClientRect();
    const fit=this.fit(pane,Number(frame.style.getPropertyValue('--board-width')),Number(frame.style.getPropertyValue('--board-height')));
    const [x,y]=[(from[0]-before.left)/this.cell,(from[1]-before.top)/this.cell];
    this.cell=Math.max(fit,Math.min(Math.max(fit,maxCell),this.cell*scale));
    frame.style.setProperty('--cell',this.cell+'px');
    const after=board.getBoundingClientRect();
    pane.scrollLeft+=after.left+x*this.cell-to[0];
    pane.scrollTop+=after.top+y*this.cell-to[1];
  }

  restore(root:HTMLElement,size:number,previous:Point|undefined){
    const pane=root.querySelector<HTMLElement>('.battle-field .board-scroller');
    const frame=pane?.querySelector<HTMLElement>('.board-frame'),board=frame?.querySelector('.board');
    if(!pane||!frame||!board)return;
    // Include the artwork overhang reserved by the shared board frame.
    const fit=this.fit(pane,2*size*screenX,2*size*screenY);
    if(this.nextFit||!this.cell)this.cell=this.nextScale===1?fit:Math.max(fit,Math.min(maxCell,fit*this.nextScale));
    else if(this.nextScale!==1)this.cell=Math.max(Math.min(this.cell,fit),Math.min(maxCell,this.cell*this.nextScale));
    frame.style.setProperty('--cell',this.cell+'px');
    const point=this.focusPoint??(this.nextFit?undefined:previous)??project(size/2,size/2,size);
    const viewport=pane.getBoundingClientRect(),map=board.getBoundingClientRect();
    pane.scrollLeft+=map.left-viewport.left-pane.clientLeft+point[0]*this.cell-pane.clientWidth/2;
    pane.scrollTop+=map.top-viewport.top-pane.clientTop+point[1]*this.cell-pane.clientHeight/2;
    this.nextFit=false;
    this.nextScale=1;
    this.focusPoint=undefined;
  }
}
