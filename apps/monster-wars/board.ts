import { battleMission, controllableUnit, layerName, name, type Battle, type Unit } from '../../src/games/monster-wars/battle-state';
import { fortificationEntryAt, fortificationDurability } from '../../src/games/monster-wars/fortifications';
import { modelFor } from '../../src/games/monster-wars/catalog';
import { cellsOf, inRect, rotate, same, terrainAt } from '../../src/games/monster-wars/grid';
import type { Cell, Layer } from '../../src/games/monster-wars/types';
import { arrows, controlModeClass, esc, icons } from './presentation';
import { artDrop, battleSprite, bossPartArt, groundArt, objectArt, watchSprite, type DisplayTerrain } from './art';
import { bodyCells, bodyLayer, unitArtLift } from './unit-art-pose';
import type { ArtworkFacings } from './art-facing';
import { project, screenFacing, screenX, screenY } from './projection';

export type LayerView='both'|Layer;
const terrainLabels:Record<DisplayTerrain,string>={plain:'平地',road:'道路',forest:'森林',rubble:'瓦礫',building:'建物',mountain:'山岳',water:'水域',defensive_position:'防御陣地'};
const center=(values:number[])=>(Math.min(...values)+Math.max(...values)+1)/2;
export function renderBoard(b:Battle,view:LayerView,cellSize:number,selected:string|undefined,setup:boolean,
  ranges:{moves:Set<string>; targets:Set<string>; route:Cell[]; area:Cell[]; origin?:Cell; guardPoint?:Cell},displayTerrain?:readonly DisplayTerrain[],artwork?:ArtworkFacings,tapUnits=false,confirmation?:Cell,showModes=false){
  const anchor=(x:number,y:number)=>{const [left,top]=project(x,y,b.size);return '--x:'+left+';--y:'+top;};
  const marks=new Map<string,{unit:Unit;layer:Layer}[]>();
  const selectedUnit=b.units.find(u=>u.id===selected&&u.hp>0&&u.side==='player'&&u.model!=='facility');
  const selectionMode=selectedUnit?controlModeClass(selectedUnit.automatic):'';
  const shadows:string[]=[],figures:string[]=[],hud:string[]=[],outlines:string[]=[];
  const matches=(layer:Layer)=>view==='both'||view===layer;
  const mission=battleMission(b),zone=mission.zone;
  const escortRoute=new Set(mission.escort?.route.map(p=>String(p.at)));
  const live=b.units.filter(u=>u.hp>0).map(u=>({u,footprint:cellsOf(u)}));
  const groundCells=new Set(live.flatMap(({u,footprint})=>u.model==='facility'?[]:footprint.filter(c=>c.layer==='ground').map(c=>String(c.at))));
  for(const {u,footprint} of live){
    const model=modelFor(u.model);
    const cells=footprint.filter(c=>matches(c.layer));
    if(!cells.length)continue;
    for(const c of cells){
      const key=String(c.at),list=marks.get(key)??[];
      list.push({unit:u,layer:c.layer});marks.set(key,list);
    }

    const artFacing=artwork?.get(u.id)??u.facing;
    const image=battleSprite(u.model,artFacing,u.genesionForm,!!artwork);
    const art=u.model==='facility'?'object-facility':image?.key;
    const baseLayer=bodyLayer(u),occupied=bodyCells(u);
    const x=center(occupied.map(c=>c[0])),y=center(occupied.map(c=>c[1]));
    const front=Math.max(...occupied.map(c=>c[0]+c[1]))+1;
    const airborne=baseLayer==='air';
    const lift=unitArtLift(u,image?.sprite.elevation);
    const layerDepth=b.size*4+2;
    const tap=tapUnits?' data-a="map-actor" data-value="'+esc(u.id)+'"':'';
    const entity=' data-entity="'+esc(u.id)+'"';
    const hold=showModes&&u.side==='player'&&controllableUnit(u)?' data-hold-unit="'+esc(u.id)+'"':'';
    if(art){
      watchSprite(art,image?.sprite??objectArt.facility!);
      const depth=front*2+(airborne?layerDepth:0);
      figures.push('<span class="battle-art art-'+art+(model.airCells&&view==='air'?' art-ghost':'')+'"'+entity+tap+hold+
        ' data-model="'+esc(u.model)+'" data-facing="'+screenFacing(u.facing)+'" data-art-facing="'+screenFacing(artFacing)+
        '"'+(image?.mirrored?' data-art-flip':'')+' style="'+anchor(x,y)+';--depth:'+depth+';--lift:'+lift+';--art-drop:'+artDrop(lift)+'"></span>');
      if(airborne)shadows.push('<span class="air-shadow board-anchor"'+entity+' style="'+anchor(x,y)+'"></span>');
    }

    const direction=model.facing&&(u.id===selected||!image||image.key===u.model||artFacing!==u.facing)?arrows[u.facing]:'';
    const conditions=[u.burn?'燃':'',u.chill?'冷':'',u.shellBreak?'殻':'',(u.flightBlock?.through??0)>=b.round?'離陸不可':''].join('');
    const actions=u.side==='player'&&u.model!=='facility'?(u.move||u.main?'':'✓'):'';
    const hp='<span class="unit-hp" role="meter" aria-label="'+esc(name(u))+' HP" aria-valuemin="0" aria-valuenow="'+u.hp+
      '" aria-valuemax="'+u.maxHp+'"><i style="width:'+(100*u.hp/u.maxHp)+'%"></i></span>';
    const levels=(['ground','air'] as const).filter(l=>cells.some(c=>c.layer===l));
    for(const layer of levels){
      const primary=layer===(levels.includes(baseLayer)?baseLayer:levels[0]);
      const layerCells=cells.filter(c=>c.layer===layer);
      const skyUnit=!!art&&airborne;
      const labelX=layer===baseLayer?(skyUnit?x+.55:x):center(layerCells.map(c=>c.at[0]));
      const labelY=layer===baseLayer?y:center(layerCells.map(c=>c.at[1]));
      const groundOffset=art&&layer==='ground'?(front-x-y)*screenY+.13+artDrop():0;
      hud.push('<div class="sprite '+layer+(art?' illustrated':'')+(skyUnit?' sky-unit':'')+(model.size!==1?' large':'')+'"'+entity+tap+hold+
        ' style="'+anchor(labelX,labelY)+';--hud-offset:'+groundOffset+';--depth:'+(Math.floor((labelX+labelY)*2)+(layer==='air'?layerDepth:0))+'">'+
        (layer==='air'&&!art?'<span class="air-shadow"></span>':'')+
        '<span class="marker '+u.side+' '+layer+(u.id===selected?' selected-unit '+selectionMode:'')+'">'+'<span class="unit-glyph'+(art?' glyph-'+art:'')+'">'+esc(icons[u.model]??'？')+'</span>'+
        (art?'<span class="faction-mark" aria-label="'+(u.side==='player'?'自軍':'敵軍')+'">'+(u.side==='player'?'●':'◆')+'</span>':'')+
        (primary&&direction?'<span class="facing-marker" aria-label="戦闘上の向き '+direction+'">'+direction+'</span>':'')+
        (layer==='air'?'<small aria-label="空中">◇</small>':'')+
        (primary&&(actions||conditions)?'<small>'+actions+conditions+'</small>':'')+'</span>'+
        (primary?hp:'')+'</div>');
    }
    if(u.model==='K21'&&image&&u.id===selected){
      const [left,top]=project(x,y,b.size);
      const {width,aspect,anchor:origin}=image.sprite;
      for(const part of model.parts??[]){
        const point=bossPartArt[image.artDirection][part.id];
        if(!point||!matches(part.layer))continue;
        hud.push('<span class="part-pin visual-part board-anchor'+(u.parts[part.id]===0?' destroyed':'')+
          '" aria-hidden="true" data-part="'+esc(part.id)+'" style="--x:'+(left+(point[0]-origin[0])*width*(image.mirrored?-1:1))+
          ';--y:'+(top+(point[1]-origin[1])*width/aspect+artDrop(image.sprite.elevation))+'">'+esc(part.label)+'</span>');
      }
    }
    if(art&&model.airCells&&typeof model.size==='number'&&matches('air')){
      const size=model.size;
      for(const part of model.parts??[]){
        for(const offset of part.layer==='air'?part.cells:part.airCells??[]){
          const [px,py]=rotate(u.at,offset,u.facing,size);
          hud.push('<span class="part-pin board-anchor'+(u.parts[part.id]===0?' destroyed':'')+'"'+entity+
            ' title="'+esc(part.label)+'" style="'+anchor(px+.84,py+.20)+'">'+esc(part.label[0])+'</span>');
        }
      }
    }
  }
  const renderCell=(at:Cell)=>{
    const key=String(at),terrain=displayTerrain?.[at[1]*b.size+at[0]]??terrainAt(b,at),placed=marks.get(key)??[];
    const t=terrain==='fort'?'defensive_position':terrain;
    const entry=fortificationEntryAt(b,at);
    const fort=entry?.fort,fortAnchor=entry?.key===key;
    const durability=fort?fortificationDurability(fort):undefined, fortSize=fort?.size??1;
    if(fort&&durability&&fortAnchor&&matches('ground')){
      outlines.push('<span class="board-outline fort-perimeter" data-fort="'+key+'" style="'+anchor(...at)+';--fort-size:'+fortSize+'"></span>');
      hud.push('<span class="board-anchor fort-hp" style="'+anchor(...at)+'" aria-hidden="true">陣地 '+durability.hp+'/'+durability.maxHp+'</span>');
    }
    const objectType=fortAnchor?'defensive_position':t;
    const object=objectArt[objectType];
    const covered=groundCells.has(key);
    if(object)figures.push('<span class="battle-art terrain-object art-object-'+objectType+(covered?' occupied-object':'')+
      '" data-object="'+objectType+'" style="'+anchor(at[0]+.5,at[1]+.5)+';--depth:'+((at[0]+at[1]+1)*2-1)+'"></span>');
    const guardPoint=!!ranges.guardPoint&&same(ranges.guardPoint,at);
    const css=['cell',t,guardPoint?'guard-point':'',placed.some(m=>m.unit.id===selected)?'selected':'',setup&&inRect(at,zone)?'zone':'',ranges.moves.has(key)?'move':'',confirmation&&same(at,confirmation)?'tap-confirm':'',
      escortRoute.has(key)?'escort-route':'',mission.escort&&inRect(at,mission.escort.exit)?'escort-exit':'',ranges.targets.has(key)?'target':'',ranges.route.some(c=>same(c,at))?'path':'',
      b.warning?.cells.some(c=>same(c,at))?'warning':'',ranges.area.some(c=>same(c,at))?'area':'',ranges.origin&&same(ranges.origin,at)?'ray':'',
      placed.some(m=>m.layer==='ground')?'occupied-ground':'',placed.some(m=>m.unit.side==='enemy')?'enemy-cell':'',placed.some(m=>m.layer==='air')?'occupied-air':''];
    const own=showModes?placed.filter(m=>m.unit.side==='player'&&controllableUnit(m.unit)):[];
    const holding=own.find(m=>m.unit.id===selected)??own[0];
    const modeClasses=own.map(m=>'mode-'+m.layer+'-'+(m.unit.automatic?'auto':'manual'));
    css.push(...modeClasses);
    const label=(at[0]+1)+','+(at[1]+1)+' '+terrainLabels[t]+(fort&&durability&&matches('ground')?' 構築陣地 '+fortSize+'×'+fortSize+' 軽減'+fort.percent+'% HP '+durability.hp+'/'+durability.maxHp:'')+(guardPoint?' 護衛地点':'')+' '+placed.map(m=>name(m.unit)+' '+layerName(m.layer)).join(' ');
    const highlight=css.filter(c=>c.startsWith('mode-')||['guard-point','move','target','path','warning','area','ray','selected','occupied-ground','occupied-air','enemy-cell','escort-route','escort-exit','tap-confirm'].includes(c));
    if(selectionMode&&highlight.includes('selected')){
      css.push(selectionMode);
      highlight.push(selectionMode);
    }
    if(highlight.length)outlines.push('<span class="board-outline '+highlight.join(' ')+'" style="'+anchor(at[0],at[1])+'"></span>');
    return '<button type="button" aria-label="'+esc(label)+'" title="'+esc(label)+'" class="'+css.join(' ')+' ground-'+groundArt[t]+'" style="'+anchor(...at)+'" data-a="map" data-value="'+at+'"'+(holding?' data-hold-unit="'+esc(holding.unit.id)+'"':'')+'>'+
      '</button>';
  };
  const tiles=Array.from({length:b.size*b.size},(_,i)=>renderCell([i%b.size,Math.floor(i/b.size)])).join('');
  return '<div class="board-scroller"><div class="board-frame" style="--cell:'+cellSize+'px;--board-width:'+(2*b.size*screenX)+';--board-height:'+(2*b.size*screenY)+'"><div class="board">'+
    tiles+'<div class="board-shadows" aria-hidden="true">'+shadows.join('')+'</div><div class="board-figures" aria-hidden="true">'+figures.join('')+
    '</div><div class="board-outlines" aria-hidden="true">'+outlines.join('')+'</div><div class="sprites">'+hud.join('')+
    '</div><div class="effect-plane" aria-hidden="true"></div></div></div></div>';
}
type TouchPoint=readonly [number,number];
type Pinch=(pane:HTMLElement,scale:number,from:TouchPoint,to:TouchPoint)=>void;

type HoldStart=(element:HTMLElement)=>(()=>boolean)|undefined;
export function installPan(root:HTMLElement,onPinch?:Pinch,onHold?:HoldStart,onGesture?:()=>void){
  let drag:{board:HTMLElement;x:number;y:number;left:number;top:number;id:number;moved:boolean}|undefined;
  const touches=new Map<number,TouchPoint>();
  let pane:HTMLElement|undefined;
  let pinching=false,swallow=false;
  let holdTimer:number|undefined;
  const cancelHold=()=>{window.clearTimeout(holdTimer);holdTimer=undefined;};
  const pair=()=>{
    const [a,b]=touches.values();
    return a&&b?{distance:Math.hypot(a[0]-b[0],a[1]-b[1]),center:[(a[0]+b[0])/2,(a[1]+b[1])/2] as const}:undefined;
  };
  const capture=(element:HTMLElement,id:number)=>{
    if(element.isConnected)element.setPointerCapture(id);
  };
  root.addEventListener('pointerdown',ev=>{
    const board=(ev.target as HTMLElement).closest<HTMLElement>('.board-scroller');
    if(ev.isPrimary&&ev.button===0&&!touches.size)swallow=false;
    if(!board||ev.button!==0)return;
    if(ev.pointerType==='touch'&&onPinch){
      if(!pane?.isConnected){pane=undefined;touches.clear();pinching=false;}
      if(!pane)pane=board;
      if(board===pane){
        touches.set(ev.pointerId,[ev.clientX,ev.clientY]);
        if(touches.size>1){
          cancelHold();onGesture?.();
          pinching=swallow=true;
          drag=undefined;
          for(const id of touches.keys())capture(board,id);
          return;
        }
      }
    }
    if(ev.isPrimary){
      drag={board,x:ev.clientX,y:ev.clientY,left:board.scrollLeft,top:board.scrollTop,id:ev.pointerId,moved:false};
      cancelHold();
      const commit=onHold?.(ev.target as HTMLElement);
      if(commit)holdTimer=window.setTimeout(()=>{
        holdTimer=undefined;
        if(commit()){onGesture?.();swallow=true;drag=undefined;}
      },1000);
    }
  });
  root.addEventListener('pointermove',ev=>{
    if(touches.has(ev.pointerId)){
      const previous=pair();
      touches.set(ev.pointerId,[ev.clientX,ev.clientY]);
      if(pinching){
        const next=pair();
        if(pane?.isConnected&&previous&&next&&previous.distance>=4&&next.distance>=4){
          onPinch?.(pane,next.distance/previous.distance,previous.center,next.center);
        }
        return;
      }
    }
    if(!drag||drag.id!==ev.pointerId||!drag.board.isConnected)return;
    const dx=ev.clientX-drag.x,dy=ev.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)>6){cancelHold();onGesture?.();drag.moved=true;capture(drag.board,ev.pointerId);}
    if(drag.moved){drag.board.scrollLeft=drag.left-dx;drag.board.scrollTop=drag.top-dy;}
  });
  // Do not leave a synthetic tap behind when either a pinch or drag ends.
  root.addEventListener('touchmove',ev=>{if((pinching||drag?.moved)&&ev.cancelable)ev.preventDefault();},{passive:false});
  const end=(ev:PointerEvent)=>{
    if(touches.delete(ev.pointerId)&&!touches.size){pane=undefined;pinching=false;}
    if(drag?.id===ev.pointerId){
      cancelHold();
      swallow ||= drag.moved;
      drag=undefined;
    }
  };
  // Capture releases outside the map too, including a touch canceled by the OS.
  window.addEventListener('pointerup',end);
  window.addEventListener('pointercancel',end);
  window.addEventListener('blur',cancelHold);
  root.addEventListener('contextmenu',ev=>{
    if((holdTimer!==undefined||swallow)&&(ev.target as HTMLElement).closest('[data-hold-unit]'))ev.preventDefault();
  });
  root.addEventListener('click',ev=>{
    if(swallow&&ev.detail!==0&&(ev.target as HTMLElement).closest('.board-scroller')){
      ev.preventDefault();ev.stopImmediatePropagation();
    }
  },true);
}
