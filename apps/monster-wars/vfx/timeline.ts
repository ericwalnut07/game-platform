import { bodyLayer } from '../unit-art-pose';
import type { Battle, BattleEvent, Unit } from '../../../src/games/monster-wars/battle-state';
import { weaponFor } from '../../../src/games/monster-wars/catalog';
import type { Layer } from '../../../src/games/monster-wars/types';
import { weaponEffects, type Pattern } from './weapons';
import { actionArtworkFacing, artworkFacings, type ArtworkFacings } from '../art-facing';
import { damageMark, type DamageMark } from '../damage-numbers';
import { hitPoint, launchPoint, projectedCell, unitCenter, type Point } from './anchors';

export const modes=['normal','fast','simple','off'] as const;
export type Mode=typeof modes[number];
export const modeLabels:Record<Mode,string>={normal:'標準',fast:'高速',simple:'簡易',off:'OFF'};

export type Picture='VFX01'|'VFX01-M'|'VFX02'|'VFX04'|'VFX05'|'VFX09'|'VFX11'|'VFX13'|'VFX14';
export const durations:Record<Picture,number>={'VFX01':120,'VFX01-M':120,'VFX02':120,'VFX04':600,'VFX05':160,'VFX09':200,'VFX11':480,'VFX13':240,'VFX14':600};
export type Effect={
  id:string; kind:'sheet'|'rocket'|'line'|'ring'|'particles'|'text'|'tile'|'fan'; start:number; duration:number;
  from:Point; to?:Point; layer:Layer; color?:string; asset?:Picture; size:number; angle?:number; arc?:number; text?:string;
};
export type Body={
  id:string; entity:string; start:number; duration:number; from:Point; to:Point;
  motion:'move'|'turn'|'recoil'|'lunge'|'glow'|'shake'|'brace'|'support'|'fall'|'appear';
  unit:Unit; facing?:Unit['facing'];
};
export type ArtTurn={unit:Unit;facing:Unit['facing'];start:number};
type Attack=Extract<BattleEvent,{kind:'attack'}>;
const zero:Point=[0,0];
const delta=(a:Point,b:Point):Point=>[b[0]-a[0],b[1]-a[1]];
const heading=(a:Point,b:Point)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
const statusStyle={freeze:['凍結','#91e9ff'],bound:['拘束','#dfb4ff'],armorBreak:['装甲破壊','#ffc88a'],regenerationSuppressed:['再生抑制','#ffc88a'],shellBreak:['外殻破損','#ffc88a'],burn:['燃焼','#ff8441'],chill:['冷却','#91e9ff'],flightBlock:['離陸阻害','#a7dcff'],electronicStop:['電子停止','#b3a8ff'],reducedStop:['電子停止軽減','#b3a8ff'],disruption:['電磁障害','#9ddcff']} as const;

export type DamageCue=DamageMark&{start:number};
export function timeline(before:Battle,after:Battle,mode:Mode,artwork?:ArtworkFacings,damageCues?:DamageCue[]){
  const effects:Effect[]=[],bodies:Body[]=[],attacks:{weapon:string;pattern:Pattern}[]=[];
  const artTurns:ArtTurn[]=[],headings=new Map(artwork);
  const arrivals=artwork?artworkFacings(after.units):undefined;
  function face(event:BattleEvent,u:Unit,start:number){
    if(!artwork)return;
    const current=headings.get(u.id)??u.facing,heading=actionArtworkFacing(event,current,u);
    if(heading===undefined||heading===current)return;
    headings.set(u.id,heading);
    artTurns.push({unit:u,facing:heading,start});
  }
  const units=new Map(before.units.map(u=>[u.id,u]));
  const originals=new Map(units);
  let clock=0, end=0;
  let attack:{event:Attack;pattern?:Pattern;from:Point;to:Point;impact:number;end:number}|undefined;
  if(mode==='off')return {effects,bodies,attacks,...(artwork?{artTurns}:{}),duration:0};
  const simple=mode==='simple',size=before.size;
  function fx(id:Effect['id'],kind:Effect['kind'],from:Point,layer:Layer,start:number,duration:number,extent:number,extra:Partial<Effect>={}){
    if(effects.length>=96)return;
    effects.push({id,kind,from,layer,start,duration,size:extent,...extra});
    end=Math.max(end,start+duration);
  }
  function sheet(id:string,asset:Picture,at:Point,layer:Layer,start:number,extent:number,angle=0,duration=durations[asset]){
    fx(id,'sheet',at,layer,start,simple?Math.min(175,duration):duration,extent,{asset,angle});
  }
  function body(id:string,motion:Body['motion'],u:Unit,start:number,duration:number,from:Point=zero,to:Point=zero,facing?:Unit['facing']){
    if(simple&&['recoil','lunge','glow','support'].includes(motion))return;
    bodies.push({id,motion,entity:u.id,unit:u,start,duration:simple?Math.min(145,duration):duration,from,to,...(facing===undefined?{}:{facing})});
    end=Math.max(end,start+duration);
  }
  function ground(at:Point,layer:Layer,start:number,extent:number){
    if(layer!=='ground'||simple)return;
    fx('EF12','ring',at,layer,start,270,extent,{color:'#d7ad69'});
    sheet('EF13','VFX14',at,layer,start,extent*1.6,0,360);
  }
  const events=after.events??[];
  for(const [index,event] of events.entries()){
    if(event.kind==='attack'){
      const u=units.get(event.source);
      if(!u)continue;
      const rule=Object.hasOwn(weaponEffects,event.weapon)?weaponEffects[event.weapon]:undefined;
      const strength=rule?.strength??1;
      const start=Math.max(clock,attack?.end??0),w=weaponFor(u.model,event.weapon);
      face(event,u,start);
      const from=launchPoint(u,size,event.origin,event.sourceLayer,event.weapon,headings.get(u.id));
      const contacts=events.slice(index+1);
      const boundary=contacts.findIndex(e=>e.kind==='attack');
      const results=boundary<0?contacts:contacts.slice(0,boundary);
      const damage=results.filter((e):e is Extract<BattleEvent,{amount:number}>=>e.kind==='damage'&&e.layer===event.layer);
      const partContact=(event.weapon==='W06'||event.weapon==='W16')
        ?damage.find(e=>'part' in e&&e.part):undefined;
      const target=partContact??damage.find(e=>'at' in e&&e.at&&String(e.at)===String(event.aim));
      const targetUnit=target?.kind==='damage'?units.get(target.target):undefined;
      const to=targetUnit?hitPoint(targetUnit,size,partContact?.at??event.aim,event.layer,partContact?.part,headings.get(targetUnit.id)):projectedCell(event.aim,size,event.layer);
      const duration=simple?175:rule?.duration??(w.kind?340:300);
      const impact=start+(simple?0:rule?.impact??(rule?.pattern==='P05'?310:rule?.pattern==='P11'?195:rule?.pattern==='P03'?160:rule?.pattern==='P09'?125:105));
      attack={event,from,to,impact,end:start+duration,...(rule?{pattern:rule.pattern}:{})};
      const direction=heading(from,to),axis:Point=[Math.cos(direction),Math.sin(direction)];
      if(rule)attacks.push({weapon:event.weapon,pattern:rule.pattern});
      if(w.kind==='analysis'||w.kind==='barrier'){
        const analysis=w.kind==='analysis';
        const color=analysis?'#ffda8c':'#91e9ff';
        body('M08','support',u,start,240);
        fx('EF16','ring',to,event.layer,impact,220,1,{color});
        fx('EF16','text',to,event.layer,impact,260,.5,{text:analysis?'解析':'障壁',color});
      }
      if(w.kind==='fortify'){
        body('M08','support',u,start,240);
        fx('EF16','ring',to,'ground',impact,250,1,{color:'#ffda8c'});
        fx('EF16','text',to,'ground',impact,280,.5,{text:'陣地構築',color:'#ffda8c'});
      }
      if(w.kind==='command')for(const at of event.area){
        const point=projectedCell(at,size,event.layer);
        fx('EF16','ring',point,event.layer,impact,220,1,{color:'#ffda8c'});
        fx('EF16','text',point,event.layer,impact,260,.5,{text:'指揮',color:'#ffda8c'});
      }
      if(w.electronicEffect){
        const stop=w.electronicEffect==='stop';
        const color=stop?'#b3a8ff':'#9ddcff';
        if(!simple)fx('EF04','line',from,event.layer,start,105,.06,{to,color});
        for(const cell of event.area)fx('EF16','ring',projectedCell(cell,size,event.layer),event.layer,impact,190,stop?1.3:.85,{color});
      }
      if(event.reaction)fx('EF16','ring',from,event.sourceLayer,start,180,.8,{color:'#ffe78e'});
      if(!simple&&rule){
        if(rule.muzzle){
          body('M03','recoil',u,start,165,zero,[-axis[0]*.20*strength,-axis[1]*.20*strength]);
          const flash=rule.pattern==='P01'?.90:rule.pattern==='P02'?.82:1.6;
          sheet('EF01',rule.muzzle,from,event.sourceLayer,start,flash*strength,direction,rule.pattern==='P02'?78:120);
        }
        switch(rule.pattern){
          case 'P01':
            for(let i=0;i<event.strikes;i++){
              const t=start+i*39;
              fx('EF04','line',from,event.layer,t,105,.045*strength,{to,color:'#ffe099'});
              sheet('EF08','VFX09',to,event.layer,t+85,.65*strength,direction,100);
            }
            break;
          case 'P02':
            fx('EF04','line',from,event.layer,start+20,90,.076,{to,color:'#fff5b6'});
            sheet('EF08','VFX09',to,event.layer,impact,1.12*strength,direction);
            break;
          case 'P03':case 'P05':
            if(rule.muzzle)sheet('EF02','VFX04',from,event.sourceLayer,start+70,1.36*strength,direction,330);
            fx('EF05','sheet',from,event.layer,start+40,impact-start-40,.52,{to,asset:'VFX05',arc:rule.arc??(rule.pattern==='P05'?1.85:0)});
            break;
          case 'P04':
            sheet('EF02','VFX04',from,event.sourceLayer,start+15,1.15,direction,270);
            fx('EF05','rocket',from,event.layer,start+32,impact-start-32,.65,{to,arc:rule.arc??0,color:'#ffeaa4'});
            sheet('EF10','VFX11',to,event.layer,impact,1.36*strength,0,320);
            ground(projectedCell(event.aim,size,event.layer),event.layer,impact,1.05);
            break;
          case 'P06':
            fx('EF07','fan',from,event.layer,start,255,1,{to,color:'#ff914e'});
            for(const [i,at] of event.area.entries())
              fx('EF07','particles',projectedCell(at,size,event.layer),event.layer,impact+i*18,250,.95,{color:i%2?'#ffd36c':'#ff713a'});
            break;
          case 'P07':
            fx('EF04','line',from,event.layer,start+30,100,.09,{to,color:'#d1f6ff'});
            fx('EF07','particles',to,event.layer,impact,315,.99,{color:'#91e9ff'});
            sheet('EF08','VFX09',to,event.layer,impact,.78,direction);
            break;
          case 'P08':
            body('M04','lunge',u,start,245,zero,[axis[0]*.46*strength,axis[1]*.40*strength]);
            sheet('EF11','VFX13',to,event.layer,impact,strength,direction);
            if(event.weapon==='gClaw')ground(projectedCell(event.aim,size,event.layer),event.layer,impact,1.15);
            break;
          case 'P09': {
            const dive=event.weapon==='dive'||event.weapon==='skyraDive';
            body('M04','lunge',u,start,300,zero,[axis[0]*.70,axis[1]*.55+(dive?.65:0)]);
            if(dive)fx('EF11','fan',from,event.layer,start+40,150,.65,{to,color:'#fcf0da'});
            break;
          }
          case 'P10':
            body('M04','lunge',u,start,240,zero,event.weapon==='stomp'?[0,-.48]:[axis[0]*.35,axis[1]*.25]);
            if(event.weapon==='stomp')ground(projectedCell(event.aim,size,event.layer),event.layer,impact,1.5);
            else if(event.weapon==='W43')fx('EF16','ring',from,event.layer,impact,255,1.65,{color:'#fff0ca'});
            else fx('EF11','fan',from,event.layer,impact,180,1,{to,color:'#fff0ca'});
            sheet('EF11','VFX13',to,event.layer,impact,strength,direction);
            break;
          case 'P11': {
            body('M05','glow',u,start,425);
            fx('EF03','particles',from,event.sourceLayer,start,255,.55,{color:'#baffb9'});
            const endpoints=w.both?(['ground','air'] as const):[event.layer];
            const far=event.area.reduce((a,p)=>Math.hypot(...delta(from,projectedCell(p,size,event.layer)))>
              Math.hypot(...delta(from,projectedCell(a,size,event.layer)))?p:a,event.aim);
            for(const layer of endpoints)fx('EF06','line',from,layer,impact-15,250,rule.beam??.21,
              {to:layer===event.layer&&!w.both?to:projectedCell(far,size,layer),color:'#87ff9e'});
            break;
          }
          case 'P12':
            body('M08','support',u,start,240);
            break;
        }
      }
      if(rule?.pattern==='P03'||rule?.pattern==='P05'){
        for(const effectLayer of event.weapon==='W25'?(['ground','air'] as const):[event.layer])
        for(const [i,at] of (event.weapon==='W24'?event.area:event.area.slice(0,9)).entries()){
          const contact=projectedCell(at,size,effectLayer);
          const burst=['W20','W24'].includes(event.weapon)?impact+i*18:impact;
          if(rule.breakArmor)fx('EF09','particles',contact,effectLayer,burst,255,1.08,{color:'#ffce92'});
          else sheet('EF10','VFX11',contact,effectLayer,burst,(rule.pattern==='P03'?1.55:1.20)*strength,0,330);
          ground(contact,effectLayer,burst,1.05*strength);
        }
      }
      if(event.weapon==='W40'||event.weapon==='W43')for(const at of event.area){
        const point=projectedCell(at,size,event.layer);
        fx('EF16','ring',point,event.layer,impact,175,.42,
          {color:event.weapon==='W40'?'#87ff9e':'#fff0ca'});
      }
      if(simple&&(rule?.pattern==='P08'||rule?.pattern==='P10'))sheet('EF11','VFX13',to,event.layer,impact,strength,direction);
      if(rule?.pattern==='P09'){
        sheet('EF11','VFX13',to,event.layer,impact,1.65,direction);
        ground(projectedCell(event.aim,size,event.layer),event.layer,impact,1.28);
      }
      end=Math.max(end,start+duration);
    }else if(event.kind==='move'){
      const u=units.get(event.entity),original=originals.get(event.entity);
      if(!u||!original)continue;
      const moved={...u,at:event.to,facing:event.facing??u.facing};
      const start=Math.max(clock,attack?(event.forced?attack.impact+95:attack.end):0);
      face(event,u,start);
      const base=unitCenter(original,size);
      const to=delta(base,unitCenter(moved,size)),from=delta(base,unitCenter(u,size));
      const turned=moved.facing!==u.facing;
      const translated=String(event.from)!==String(event.to);
      if(translated||turned)body(translated?'M01':'M02',translated?'move':'turn',moved,start,translated?92:105,from,to,artwork?undefined:moved.facing);
      units.set(u.id,moved);clock=start+(simple?65:translated?92:105);
      if(!event.forced)attack=undefined;
    }else if(event.kind==='terrain-break'){
      const point=projectedCell(event.at,size),start=Math.max(0,clock-22);
      sheet('EF18','VFX11',point,'ground',start,1.42,0,280);
      ground(point,'ground',start,1.22);
    }else if(event.kind==='warning'){
      const u=units.get(event.source);
      if(!u)continue;
      const silhouette=launchPoint(u,size,u.at,event.layer,event.weapon,headings.get(u.id));
      body('M05','glow',u,clock,420);
      fx('EF03','particles',silhouette,event.layer,clock,320,.75,{color:'#faff8e'});
      for(const at of event.area)fx('EF17','tile',projectedCell(at,size),event.layer,clock,390,1,{color:'#fe754d'});
    }else if(event.kind==='stance'||event.kind==='spawn'){
      const u=units.get(event.entity)??after.units.find(v=>v.id===event.entity);
      if(!u)continue;
      const layer=bodyLayer(u),point=projectedCell(u.at,size,layer);
      const spawn=event.kind==='spawn';
      body(spawn?'M10':'M07',spawn?'appear':'brace',u,clock,spawn?400:235);
      fx(spawn?'EF14':'EF16','ring',point,layer,clock,250,1.2,{color:spawn?'#b1ffa9':'#f6df82'});
      if(spawn){
        if(artwork){units.set(u.id,u);originals.set(u.id,u);}
        const heading=arrivals?.get(u.id);
        if(heading!==undefined)headings.set(u.id,heading);
        ground(point,layer,clock,1);
      }
      else fx('EF16','text',point,layer,clock,220,.5,{text:event.stance==='watch'?'迎撃':'防御',color:'#ffe38a'});
    }else{
      const u=units.get(event.target);
      if(!u)continue;
      const layer=('layer' in event&&event.layer)||bodyLayer(u);
      const start=attack?.impact??clock;
      const at=('at' in event&&event.at)||u.at;
      const point=hitPoint(u,size,at,layer,'part' in event?event.part:undefined,headings.get(u.id));
      if(event.kind==='damage'){
        if(!event.part)body('M06','shake',u,start,155);
        if(event.cause==='burn')fx('EF07','particles',point,layer,start,230,.75,{color:statusStyle.burn[1]});
        if(event.part)fx('EF09','particles',point,layer,start,230,.72,{color:'#fff4c1'});
        if(attack?.pattern!=='P01'||simple)sheet('EF08','VFX09',point,layer,start,.80);
        if(damageCues){
          const mark=damageMark(event,u);
          if(mark)damageCues.push({...mark,start});
          if(event.broken)fx('EF14','text',point,layer,start,260,.51,{text:'部位破壊',color:'#ffac92'});
        }else fx('EF14','text',point,layer,start,260,.51,{text:event.broken?'部位破壊':'−'+event.amount,color:'#ffac92'});
      }else if(event.kind==='defeat'){
        const delay=start+90;
        body('M09','fall',u,delay,u.model==='K21'?1000:360);
        sheet('EF18','VFX11',point,layer,delay,u.model==='K21'?3.2:1.64);
        ground(projectedCell(at,size,layer),layer,delay,1.45);
      }else if(event.kind==='status'){
        const [label,color]=statusStyle[event.status];
        if(!event.cleared)fx('EF07','particles',point,layer,start,270,.83,{color});
        fx('EF14','text',point,layer,event.cleared?start:start+130,220,.48,{text:event.cleared?label+' 解除':label,color});
      }else{
        const weapon=attack?.event.weapon;
        const source=attack&&units.get(attack.event.source);
        const kind=source&&weapon?weaponFor(source.model,weapon).kind:undefined;
        const [label,color]=kind==='medic'?['✚ 救護 HP ＋','#aaff91']:event.kind==='heal'?['⚙ 修理 HP ＋','#85ffbd']:['▣ 補給 ＋','#a7dcff'];
        if(kind==='repair'&&!simple)sheet('EF08','VFX09',point,layer,start,.55);
        fx('EF15','particles',point,layer,start,260,.82*(weapon?weaponEffects[weapon]?.strength??1:1),{color});
        fx('EF15','text',point,layer,start,290,.49,{text:label+event.amount,color});
      }
    }
  }
  return {effects,bodies,attacks,...(artwork?{artTurns}:{}),duration:Math.max(clock,end)};
}
