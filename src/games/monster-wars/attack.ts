import { weaponFor, modelFor, isInfantry } from './catalog';
import { genesionEvolutionBonus, recordGenesionDamage, updateGenesionAdaptation, advanceGenesionForm, genesionFormOf, applyElectronicStop, disrupted, nexaComplement, reducedElectronicStop, usesFusionElectronics, effectiveAttack, electronicallyStopped, addLog, name, opposed, record, emit, recordDefeat, type Battle, type Target, type Unit } from './battle-state';
import { add, blocked, cellsOf, distance, includes, inside, lineOfSight, rotate, same, terrainAt, tryForcedLanding, vector } from './grid';
import type { Attribute, Cell, Layer, Weapon } from './types';

type SupportCredit = { analysis?:{source:string; bonus:number; damage:number}; barrier?:{source:string; reduction:number} };
export type Hit = { credit?:SupportCredit[]; id:string; damage:number; parts:Record<string,number>; layer:Layer; front:boolean; affinity:number;at:Cell };
export type Plan = { weapon:Weapon; origin:Cell; area:Cell[]; hits:Hit[]; aim:Target; sourceLayer:Layer; reaction:boolean; flightBlock?:{id:string; through:number}; support?:{id:string; amount:number; ammo?:string}; command?:{ids:string[];ready:number}; barrierGroup?:{ids:string[];reduction:number}; tactic?:{id:string; kind:'barrier'|'analysis'; bonus:number;part?:string} };
const shapeOffsets:Cell[]=[[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
const major=(u:Unit)=>{
  const size=modelFor(u.model).size;
  return typeof size==='number'&&size>=2;
};
const dot=(a:Cell,b:Cell)=>a[0]*b[0]+a[1]*b[1];
const sub=(a:Cell,b:Cell):Cell=>[a[0]-b[0],a[1]-b[1]];
const frontal=(a:Unit,at:Cell,origin:Cell)=>{
  const delta=sub(origin,at),face=dot(delta,vector[a.facing]),side=dot(delta,vector[((a.facing+1)%4) as Unit['facing']]);
  return !!modelFor(a.model).facing&&face>0&&face>=Math.abs(side);
};
const partCells=(u:Unit,id:string)=>modelFor(u.model).parts?.find(p=>p.id===id)?.cells.map(c=>rotate(u.at,c,u.facing,Number(modelFor(u.model).size)))??[];
function genesionWeaponFactor(u:Unit,w:Weapon){
  const form=genesionFormOf(u);
  if(!form)return 100;
  if(w.name===weaponFor('B04','genesionNova').name)return u.genesionForm==='complete-fusion'?100:0;
  return w.operation==='biological'?form.organic:w.operation==='mechanical'?form.mechanical:form.fusion;
}
export function genesionOrgan(u:Unit,id:string){
  if(u.model!=='B04')return undefined;
  if(id==='genesionWing')return 'wings';
  return weaponFor(u.model,id).parts?.[0];
}
export function canArm(b:Battle,u:Unit,id:string,reserved=false){
  if(electronicallyStopped(b,u)||!u.weapons.includes(id)||u.hp<=0||(!reserved&&u.ammo[id]===0)||(u.cooldown[id]??0)>b.round)return false;
  const w=weaponFor(u.model,id);
  const organ=genesionOrgan(u,id);
  if(organ&&(!reserved&&u.usedOrgans?.includes(organ)||
    organ==='chest'&&!reserved&&b.warning?.source===u.id&&b.warning.weapon==='genesionNova'))return false;
  return !w.corePending&&genesionWeaponFactor(u,w)>0&&!(usesFusionElectronics(u)&&u.model!=='B03'&&u.model!=='B04'&&w.operation==='mechanical'&&reducedElectronicStop(u,b.round))&&(!w.sourceLayer||w.sourceLayer===(u.flightLayer??modelFor(u.model).layer))&&!(w.stationary&&u.usedMovement)&&(!w.parts||w.parts.every(p=>(u.parts[p]??0)>0))&&(!w.anyPart||w.anyPart.some(p=>(u.parts[p]??0)>0));
}
const partLayer=(u:Unit,p:NonNullable<ReturnType<typeof modelFor>['parts']>[number])=>p.followsFlight?(u.flightLayer??p.layer):p.layer;
function origins(u:Unit,w:Weapon){
  if(w.originCell){
    const {at,layer}=w.originCell;
    return [{at:rotate(u.at,at,u.facing,Number(modelFor(u.model).size)),layer}];
  }
  if(w.origin&&w.origin!=='front'){
    const part=modelFor(u.model).parts?.find(p=>p.id===w.origin);
    return partCells(u,w.origin).map(at=>({at,layer:partLayer(u,part!)}));
  }
  const cells=cellsOf(u).filter(c=>c.layer===(u.flightLayer??modelFor(u.model).layer));
  const v=vector[u.facing],front=Math.max(...cells.map(c=>dot(c.at,v)));
  return w.origin==='front'?cells.filter(c=>dot(c.at,v)===front):cells;
}
function directionValid(u:Unit,w:Weapon,origin:Cell,at:Cell){
  const d=sub(at,origin),f=dot(d,vector[u.facing]),side=dot(d,vector[((u.facing+1)%4) as Unit['facing']]);
  if(w.directed==='right')return side>=0;
  if(w.directed==='frontRight')return f>=0&&side>=0;
  if(w.directed==='rearCone')return f<0&&Math.abs(side)<=-f;
  if(w.directed==='cardinal')return f>0&&side===0;
  if(w.shape==='cone')return f>0&&Math.abs(side)<=f;
  return w.directed!=='front'||f>=0;
}
function directionFor(u:Unit,w:Weapon,origin:Cell,target:Cell):Unit {
  // Infantry may aim the flamethrower in any of the four cardinal directions.
  if(w.status!=='burn'||w.shape!=='cone'||w.directed)return u;
  const [dx,dy]=sub(target,origin);
  return {...u,facing:Math.abs(dx)>=Math.abs(dy)?(dx>0?1:3):(dy>0?2:0)};
}
function titanChestArea(b:Battle,u:Unit,origin:Cell){
  const [dx,dy]=vector[u.facing],cells:Cell[]=[];
  for(const offset of [-1,0,1])for(let depth=1;depth<=8;depth++){
    const cell:Cell=[origin[0]+dx*depth-dy*offset,origin[1]+dy*depth+dx*offset];
    if(!inside(cell,b.size)||blocked(b,cell))break;
    if(depth>=2)cells.push(cell);
  }
  return cells;
}
function areaOf(b:Battle,u:Unit,w:Weapon,origin:Cell,target:Cell,layer:Layer){
  const aim=directionFor(u,w,origin,target);
  if(w.shape==='line'){
    const cells:Cell[]=[],[dx,dy]=vector[u.facing];
    for(let i=1;i<=w.range[1];i++){
      const at:Cell=[origin[0]+dx*i,origin[1]+dy*i];
      if(!inside(at,b.size))break;
      if(i>=w.range[0])cells.push(at);
      if(blocked(b,at)&&(!w.groundSight||layer==='ground'))break;
    }
    return cells;
  }
  if(w.shape==='perimeter'){
    const occupied=origins(u,w);
    const cells:Cell[]=[];
    for(let y=0;y<b.size;y++)for(let x=0;x<b.size;x++){
      const at:Cell=[x,y],d=Math.min(...occupied.map(cell=>distance(cell.at,at)));
      if(d>=w.range[0]&&d<=w.range[1])cells.push(at);
    }
    return cells;
  }
  if(w.shape==='cone'){
    const cells:Cell[]=[];
    for(let y=0;y<b.size;y++)for(let x=0;x<b.size;x++){
      const at:Cell=[x,y],d=distance(at,origin);
      if(d>=w.range[0]&&d<=w.range[1]&&directionValid(aim,w,origin,at)&&(w.status!=='burn'||lineOfSight(b,origin,at)))cells.push(at);
    }
    return cells;
  }
  const count=w.shape==='square'?9:w.shape==='cross'?5:1;
  return shapeOffsets.slice(0,count).map(c=>add(c,target)).filter(c=>inside(c,b.size));
}
const affinityArmor:Partial<Record<Attribute,readonly [string,number]>>={
  heat:['P10',20],cold:['P11',20],beam:['P13',25],
};
const genesionPartKinds:Readonly<Record<string,'biological'|'mechanical'>>={
  bioHead:'biological',bioArm:'biological',bioShell:'biological',bioTail:'biological',
  evolutionCore:'biological',regenOrgan:'biological',
  mechHead:'mechanical',mechArm:'mechanical',mechArmor:'mechanical',mechTail:'mechanical',
  adaptationCore:'mechanical',reactor:'mechanical',
};
export function effectiveAffinity(b:Battle,u:Unit,attr:Attribute,part?:string){
  const base=b.rules===1&&isInfantry(u.model)?100:(genesionFormOf(u)?.affinity[attr]??modelFor(u.model).affinity?.[attr]??100);
  const armor=affinityArmor[attr];
  const reduction=(armor&&u.equipment.includes(armor[0])?armor[1]:0)+20*Number(attr==='electric'&&u.equipment.includes('P12'));
  const robotAdaptation=!part&&(u.robotAdaptation?.attribute===attr||u.resistAdaptations?.some(entry=>entry.attribute===attr))?25:0;
  const adaptation=!part&&u.parts.adaptationCore&&!reducedElectronicStop(u,b.round)&&
    u.genesionAdaptation?.some(e=>e.attribute===attr)?(genesionFormOf(u)?.adaptationReduction??0):0;
  const chimeraWeakPart=u.model==='B02'&&part&&(['bioShell','regenOrgan'].includes(part)?
    attr==='heat'||attr==='cold':attr==='shell'||attr==='electric');
  const kind=part&&u.model==='B04'?(genesionPartKinds[part]??'fusion'):
    part&&u.model==='B03'?(['control','reactor','mechArm','mechHead'].includes(part)?'mechanical':part==='chest'||part==='belly'?'fusion':'biological'):undefined;
  const weakPart=kind==='biological'?(attr==='heat'||attr==='cold'):
    kind==='mechanical'?(attr==='shell'||attr==='electric'):kind==='fusion'&&attr==='beam';
  return Math.max(25,Math.min(200,base+25*Number(weakPart||!!chimeraWeakPart)-reduction-adaptation-robotAdaptation+(u.shellBreak&&attr==='gun'?50:u.armorBreak&&!u.shellBreak&&(attr==='gun'||attr==='blast')?25:0)+(u.chill&&attr==='heat'?25:0)));
}
export function effectiveDefense(u:Unit){
  const m=modelFor(u.model);
  return Math.max(0,(u.facilityDef??genesionFormOf(u)?.defense??(u.model==='B02'?(u.chimeraMode?.biological?30:50):u.model==='R18'?(u.titanMode?.melee?35:55):m.def))+genesionEvolutionBonus(u,'armor',10,15)-(m.parts??[]).reduce((total,p)=>total+(u.parts[p.id]===0?(p.defense??0):0),0))*(u.shellBreak?0.5:u.armorBreak?0.75:1);
}
function stationaryFire(u:Unit,w:Weapon,reaction:boolean){
  return !reaction&&!w.kind&&!u.usedMovement&&u.equipment.includes('P32');
}
function hitAmount(b:Battle,u:Unit,v:Unit,w:Weapon,origin:Cell,at:Cell,layer:Layer,reaction:boolean,part?:string){
  const m=modelFor(v.model),attr=w.attribute!,gear=u.equipment,rank=u.ranks[2]??0;
  const affinity=effectiveAffinity(b,v,attr,part);
  const pierce=(w.pierce??0)+(gear.includes('P02')&&['gun','shell','beam'].includes(attr)?15:0);
  const def=effectiveDefense(v)*(100-Math.min(100,pierce))/100;
  const group=u.model==='K01'&&b.units.some(v=>v.id!==u.id&&v.model==='K01'&&v.hp>0&&distance(u.at,v.at)<=2)?110:100;
  const movementPenalty=u.usedMovement?100-(w.afterMove??100):0;
  const movementPower=100-movementPenalty*(gear.includes('P22')?0.5:1);
  const electronicPower=usesFusionElectronics(u)&&w.operation!=='biological'?
    (disrupted(u,b.round)?0.8:1)*(reducedElectronicStop(u,b.round)?0.7:1):1;
  const complementPower=u.model==='B03'&&w===weaponFor(u.model,'nexaFusion')&&!nexaComplement(b,u)?0.75:1;
  const evolutionPower=w.operation==='biological'?1+genesionEvolutionBonus(u,'biological',20,30)/100:1;
  const accelerated=!reaction&&u.usedMovement&&u.moved>=4&&
    ((u.model==='R03'&&w===weaponFor(u.model,'rapidoBlade'))||(u.model==='K27'&&w===weaponFor(u.model,'velzaStrike')));
  const brokenOrganPower=u.model==='B04'?100-15*Number(u.parts.belly===0)
    -30*Number(w.operation==='mechanical'&&u.parts.reactor===0)
    -30*Number(w.operation==='fusion'&&u.parts.fusionCore===0):100;
  const wingPower=u.model==='B04'&&w===weaponFor(u.model,'genesionWing')&&
    (u.parts.wingL===0||u.parts.wingR===0)?0.7:1;
  const chimeraPower=u.model==='B02'?
    (100+20*Number(w.operation===(u.chimeraMode?.biological?'biological':'mechanical'))
      -30*Number(w.operation==='mechanical'&&u.parts.reactor===0))/100:1;
  const power=effectiveAttack(b,u)*chimeraPower*(brokenOrganPower/100)*wingPower*w.power*(genesionWeaponFactor(u,w)/100)*electronicPower*evolutionPower*complementPower*movementPower*(reaction?80:100)*group*(accelerated?1.2:1)/1e8;
  const base=Math.max(1,Math.floor(power-def+1e-9));
  const area=!!w.shape&&w.shape!=='single';
  let bonus=strongestSupport(b,u.side,Object.entries(u.commands??{}))?.[1]??0;
  if(b.units.some(ally=>ally.id!==u.id&&ally.side===u.side&&ally.hp>0&&ally.equipment.includes('P38')&&
    cellsOf(ally).some(a=>cellsOf(u).some(cell=>distance(a.at,cell.at)<=2))))bonus+=5;
  if(affinity>=125&&gear.includes('P07'))bonus+=20;
  if(w.uses!==undefined&&gear.includes('P08'))bonus+=25;
  if(stationaryFire(u,w,reaction))bonus+=15;
  if(gear.includes('P33')&&(v.burn||v.chill||v.shellBreak||v.armorBreak||v.regenerationSuppressed||(v.flightBlock?.through??0)>=b.round))bonus+=15;
  if(reaction&&gear.includes('P29'))bonus+=20;
  if(!reaction&&u.moved>=3&&gear.includes('P31'))bonus+=15;
  if(layer==='air'&&gear.includes('P34'))bonus+=15;
  if((w.hits??1)>=2&&gear.includes('P04'))bonus+=15;
  if(!area&&gear.includes('P01'))bonus+=10;
  if(area&&gear.includes('P05'))bonus+=12;
  if(major(v))bonus+=(w.largeBonus??0)+(gear.includes('P03')?15:0);
  if(part)bonus+=(w.partBonus??0)+(gear.includes('P06')?25:0);
  const metric=modelFor(u.model).merits?.[2];
  if(metric&&((metric.metric==='gun'&&attr==='gun')||(metric.metric==='shell'&&attr==='shell')||
    (metric.metric==='ground'&&layer==='ground')||((metric.metric==='airKills'||metric.metric==='airDamage')&&layer==='air')||
    (metric.metric==='longRangeDamage'&&distance(at,origin)>=7)||(metric.metric==='antiAirGun'&&layer==='air'&&attr==='gun')||
    (metric.metric==='moved'&&u.moved>0)||(metric.metric==='movedThree'&&u.moved>=3)||
    (metric.metric==='flankDamage'&&m.facing&&!frontal(v,at,origin))||(metric.metric==='robotElectric'&&m.group==='ロボット'&&attr==='electric')||(metric.metric==='movedFour'&&u.moved>=4)||(metric.metric==='multiHit'&&(w.hits??1)>=2)||(metric.metric==='area'&&area)||(metric.metric==='large'&&major(v))))bonus+=metric.amount*rank;
  const guard=v.guarding?(v.equipment.includes('P16')?45:(m.defense??30)):0;
  const forest=layer==='ground'&&['forest','rubble'].includes(terrainAt(b,at))&&['一般歩兵','狙撃兵'].includes(m.group);
  const isFront=frontal(v,at,origin);
  let arc=100;
  if((m.frontArmor||v.model==='R04')&&!same(origin,at)){
    const rear=frontal({...v,facing:((v.facing+2)%4) as Unit['facing']},at,origin);
    arc=v.model==='R04'?(isFront?75:rear?125:100):(isFront?100:rear?130:115);
  }
  if(v.model==='B02'&&isFront&&!v.chimeraMode?.biological&&v.parts.mechArmor)arc*=0.8;
  if(u.model==='bioJaguar'&&w.operation==='biological'&&m.facing&&!isFront){
    const rear=frontal({...v,facing:((v.facing+2)%4) as Unit['facing']},at,origin);
    arc*=rear?1.5:1.25;
  }
  const frontMerit=isFront&&m.frontArmor?100-4*(v.ranks[2]??0):100;
  const armorMultiplier=((attr==='impact'&&v.equipment.includes('P14'))||(attr==='blast'&&v.equipment.includes('P15')))?0.8:1;
  const evolutionReduction=area&&!w.indirect?genesionEvolutionBonus(v,'area',20,30):0;
  return (analysis:number,barrier:number)=>(100-evolutionReduction)/100*(100-barrier)/100*armorMultiplier*base*(100+bonus+analysis)/100*affinity/100*arc/100*(100-guard)/100*(forest?0.8:1)*frontMerit/100;
}
function aggregate(values:number[],hits:number){
  const sorted=values.sort((a,b)=>b-a);
  const [first,...rest]=sorted;
  return first===undefined?0:Math.max(1,Math.floor(first+0.3*rest.reduce((a,b)=>a+b,0)+1e-9))*hits;
}
function strongestSupport(b:Battle,side:Unit['side'],effects:[string,number][]):[string,number]|undefined {
  return effects.filter(([id])=>b.units.some(u=>u.id===id&&u.hp>0&&u.side===side))
    .sort(([id,a],[other,z])=>z-a||(id<other?-1:id>other?1:0))[0];
}
export function resupplyAmount(source:Unit, supply:Weapon, target:Unit, id:string):number {
  const weapon=weaponFor(target.model,id);
  if(supply.kind!=='supply'||weapon.kind||weapon.uses===undefined)return 0;
  const missing=(target.capacity[id]??0)-(target.ammo[id]??0);
  const points=supply.power+Number(source.equipment.includes('P36'));
  return Math.max(0,Math.min(missing,Math.floor(points/(weapon.supplyPoints??1))));
}
export function planAttack(b:Battle,u:Unit,id:string,target:Target, options:{ reaction?:boolean; prepare?:boolean; fixed?:Cell[] }={}):Plan|null {
  const reserved=options.fixed!==undefined&&b.warning?.source===u.id&&b.warning.weapon===id;
  if(!canArm(b,u,id,reserved)||!inside(target.at,b.size))return null;
  if(u.model==='B04'&&id==='genesionNova'&&(u.attacksLeft??1)!==1)return null;
  const base=weaponFor(u.model,id);
  const rangeEquipment=base.kind?'P37':'P28';
  const shooting=u.model==='R18'&&['titanRail','titanShoulder','titanAntiAir'].includes(id)&&!u.titanMode?.melee;
  const melee=u.model==='R18'&&['titanStomp','titanSword','titanSweep'].includes(id)&&u.titanMode?.melee;
  const extend=Number(shooting)+Number(u.equipment.includes(rangeEquipment)&&u.equipmentTargets?.[rangeEquipment]===id);
  const w:Weapon=shooting||melee||extend||id==='titanShoulder'?{...base,
    power:base.power*(shooting?1.2:melee?1.25:1),range:[base.range[0],base.range[1]+extend],
    ...(id==='titanShoulder'?{hits:2*(Number(!!u.parts.shoulderL)+Number(!!u.parts.shoulderR))}:{}),
  }:base;
  if(!w.layers.includes(target.layer)||w.sameLayer&&target.layer!==(u.flightLayer??modelFor(u.model).layer))return null;
  if(w.telegraph&&!options.fixed&&(!options.prepare||b.round<3||b.warning))return null;
  const origin=origins(u,w).filter(o=>{
    const d=distance(o.at,target.at);
    if(id==='titanChest')return (!target.origin||same(o.at,target.origin))&&
      (!!options.fixed||includes(titanChestArea(b,u,o.at),target.at));
    return (!target.origin||same(o.at,target.origin))&&
      (options.fixed||d>=w.range[0]&&d<=w.range[1]&&directionValid(directionFor(u,w,o.at,target.at),w,o.at,target.at)&&
      (w.indirect||(w.attribute!=='beam'&&(target.layer==='air'||!w.groundSight&&o.layer==='air'))||lineOfSight(b,o.at,target.at)));
  }).sort((a,z)=>distance(a.at,target.at)-distance(z.at,target.at)||a.at[1]-z.at[1]||a.at[0]-z.at[0])[0];
  if(!origin)return null;
  const visual={aim:target,sourceLayer:origin.layer,reaction:!!options.reaction};
  if(w.kind==='flightBlock'){
    const victim=opposed(b,u).find(v=>modelFor(v.model).airMove&&
      (v.flightBlock?.immuneThrough??0)<b.round&&cellsOf(v).some(c=>c.layer===target.layer&&same(c.at,target.at)));
    if(!victim)return null;
    const first=b.round+Number(b.side!==victim.side&&victim.side==='player');
    return {...visual,weapon:w,origin:origin.at,area:[target.at],hits:[],
      flightBlock:{id:victim.id,through:first+(w.effectRounds??1)-1}};
  }
  if(id==='commanderSupport'||id==='shieldronBarrier'){
    if(id==='shieldronBarrier'&&reducedElectronicStop(u,b.round))return null;
    const receivers=b.units.filter(v=>v.hp>0&&v.id!==u.id&&v.side===u.side&&modelFor(v.model).group==='ロボット'&&
      cellsOf(v).some(cell=>w.layers.includes(cell.layer)&&origins(u,w).some(o=>{
        const range=distance(o.at,cell.at);
        return range>=w.range[0]&&range<=w.range[1];
      })));
    const selected=receivers.find(v=>cellsOf(v).some(cell=>cell.layer===target.layer&&same(cell.at,target.at)));
    if(!selected)return null;
    if(id==='shieldronBarrier'){
      const reduction=(ally:Unit)=>{
        const existing=strongestSupport(b,u.side,Object.entries(ally.barriers??{}))?.[1]??0;
        if(existing>=w.power)return 0;
        const protectedBoard={...b,units:b.units.map(unit=>unit===ally?{...ally,barriers:{...ally.barriers,[u.id]:w.power}}:unit)};
        const hit=(board:Battle,foe:Unit,id:string,cell:Target)=>
          planAttack(board,foe,id,cell)?.hits.find(hit=>hit.id===ally.id)?.damage??0;
        let prevented=0;
        for(const foe of opposed(b,u)){
          const source={...foe,moved:0,usedMovement:false};
          let highest=0,gain=0;
          for(const key of source.weapons){
            const attack=weaponFor(source.model,key);
            if(attack.kind||attack.indirect||attack.telegraph)continue;
            for(const cell of cellsOf(ally)){
              const damage=hit(b,source,key,cell);
              if(damage<=highest)continue;
              highest=damage;
              gain=Math.min(ally.hp,damage)-Math.min(ally.hp,hit(protectedBoard,source,key,cell));
            }
          }
          prevented+=gain;
        }
        return prevented;
      };
      const chosen=receivers.map(unit=>({unit,reduction:reduction(unit)})).sort((a,b)=>
        Number(b.unit===selected)-Number(a.unit===selected)||b.reduction-a.reduction||a.unit.id.localeCompare(b.unit.id)).slice(0,w.maxTargets??1);
      return {...visual,weapon:w,origin:origin.at,area:chosen.map(({unit})=>unit.at),hits:[],
        barrierGroup:{ids:chosen.map(({unit})=>unit.id),reduction:chosen.reduce((sum,ally)=>sum+ally.reduction,0)}};
    }
    const ready=(ally:Unit)=>ally.main&&ally.weapons.some(id=>!weaponFor(ally.model,id).kind&&
      opposed(b,ally).some(foe=>cellsOf(foe).some(cell=>planAttack(b,ally,id,cell)!==null)));
    const ranked=receivers.map(unit=>({unit,ready:ready(unit)})).sort((a,b)=>
      Number(b.unit===selected)-Number(a.unit===selected)||Number(b.ready)-Number(a.ready)||a.unit.id.localeCompare(b.unit.id));
    const chosen=ranked.slice(0,w.maxTargets??1);
    return {...visual,weapon:w,origin:origin.at,area:chosen.map(({unit})=>unit.at),hits:[],
      command:{ids:chosen.map(({unit})=>unit.id),ready:chosen.filter(unit=>unit.ready).length}};
  }
  if(w.kind==='analysis'||w.kind==='barrier'){
    const kind=w.kind;
    const candidates=kind==='analysis'?opposed(b,u):b.units.filter(v=>v.side===u.side&&v.id!==u.id&&v.hp>0);
    const victim=candidates.find(v=>cellsOf(v).some(c=>c.layer===target.layer&&same(c.at,target.at)));
    if(!victim||victim.model==='facility')return null;
    if(target.part!==undefined){
      const part=modelFor(victim.model).parts?.find(p=>p.id===target.part);
      if(kind!=='analysis'||!part||!victim.parts[part.id]||partLayer(victim,part)!==target.layer||
        !includes(partCells(victim,part.id),target.at))return null;
    }
    const bonus=w.power+10*Number(u.equipment.includes(kind==='analysis'?'P40':'P39'));
    return {...visual,weapon:w,origin:origin.at,area:[target.at],hits:[],
      tactic:{id:victim.id,kind,bonus,...(target.part!==undefined?{part:target.part}:{})}};
  }
  if(w.kind){
    const v=b.units.find(v=>v.side===u.side&&v.id!==u.id&&v.hp>0&&cellsOf(v).some(m=>m.layer===target.layer&&same(m.at,target.at)));
    if(!v)return null;
    if(w.kind==='repair'||w.kind==='medic'){
      if(id==='repairedRepair'&&modelFor(v.model).group!=='ロボット')return null;
      if(w.kind==='medic'?!isInfantry(v.model):isInfantry(v.model)||v.model==='facility'&&!w.facility)return null;
      const bonus=u.model==='repair'||u.model==='engineer'?3*(u.ranks[0]??0)+6*(u.ranks[2]??0):0;
      const facilityFactor=w.kind==='repair'&&v.model==='facility'&&['M02','M06','M08','M12','M31'].includes(b.mission)?0.5:1;
      const amount=Math.min(v.maxHp-v.hp,Math.floor(effectiveAttack(b,u)*w.power*(100+bonus+(u.equipment.includes('P35')?25:0))*facilityFactor/10000));
      return amount>0?{...visual,weapon:w,origin:origin.at,area:[target.at],hits:[],support:{id:v.id,amount}}:null;
    }
    if(w.kind!=='supply')return null;
    const ammo=v.weapons.find(id=>(!target.ammo||id===target.ammo)&&resupplyAmount(u,w,v,id)>0);
    const amount=ammo?resupplyAmount(u,w,v,ammo):0;
    return ammo&&amount>0?{...visual,weapon:w,origin:origin.at,area:[target.at],hits:[],support:{id:v.id,amount,ammo}}:null;
  }
  const chestArea=id==='titanChest'?titanChestArea(b,u,origin.at):undefined;
  const area=chestArea?(options.fixed?options.fixed.filter(cell=>includes(chestArea,cell)):chestArea):options.fixed?options.fixed.filter(c=>w.indirect||w.shape==='perimeter'||lineOfSight(b,origin.at,c)):areaOf(b,u,w,origin.at,target.at,target.layer);
  const hits:Hit[]=[];
  for(const v of opposed(b,u)){
    if(v.model==='facility'){
      const allowed=b.mission==='M31'&&u.side==='enemy'?
        ['armSoldoGun','armSoldoRocket','B01Gun','B01Claw','demolisherCannon'].includes(id):w.facility;
      if(!allowed)continue;
    }
    const groups=new Map<string|undefined,Map<string,ReturnType<typeof hitAmount>>>();
    const body=new Map<string,ReturnType<typeof hitAmount>>();
    groups.set(undefined,body);
    let at=target.at,layer=target.layer,front=false,highest=-1;
    const intrinsicBarrier=v.model==='B03'&&!w.indirect&&v.parts.reactor&&!reducedElectronicStop(v,b.round)?
      (nexaComplement(b,v)?30:15):
      v.model==='B04'&&v.parts.reactor&&!reducedElectronicStop(v,b.round)?(genesionFormOf(v)?.barrier??0):0;
    const issuedBarrier=strongestSupport(b,v.side,Object.entries(v.barriers??{}).filter(([source])=>
      !w.indirect||!b.units.some(unit=>unit.id===source&&unit.model==='shieldron')));
    const barrier=issuedBarrier&&issuedBarrier[1]>intrinsicBarrier?issuedBarrier:undefined;
    const barrierPercent=barrier?.[1]??intrinsicBarrier;
    const bodyAnalysis=strongestSupport(b,u.side,Object.entries(v.analysis??{}).filter(([,e])=>e.part===undefined).map(([id,e])=>[id,e.bonus]));
    for(const m of cellsOf(v)){
      if((!w.both&&m.layer!==target.layer)||!includes(area,m.at))continue;
      const weapon=chestArea&&dot(sub(m.at,origin.at),vector[((u.facing+1)%4) as Unit['facing']])!==0?{...w,power:180}:w;
      const damage=hitAmount(b,u,v,weapon,origin.at,m.at,m.layer,!!options.reaction);
      const amount=damage(bodyAnalysis?.[1]??0,barrierPercent);
      if(amount>highest){highest=amount;at=m.at;layer=m.layer;front=frontal(v,m.at,origin.at);}
      const key=m.at.join(',');
      if(amount>(body.get(key)?.(bodyAnalysis?.[1]??0,barrierPercent)??-1))body.set(key,damage);
      for(const part of modelFor(v.model).parts??[]){
        if(partLayer(v,part)!==m.layer||!v.parts[part.id]||!includes(partCells(v,part.id),m.at))continue;
        const values=groups.get(part.id)??new Map<string,ReturnType<typeof hitAmount>>();
        values.set(key,hitAmount(b,u,v,weapon,origin.at,m.at,m.layer,!!options.reaction,part.id));
        groups.set(part.id,values);
      }
    }
    if(!body.size)continue;
    const hit:Hit={at,id:v.id,damage:0,parts:{},layer,front,affinity:effectiveAffinity(b,v,w.attribute!)};
    for(const [part,values] of groups){
      const analysis=part===undefined?bodyAnalysis:strongestSupport(b,u.side,Object.entries(v.analysis??{}).filter(([,e])=>e.part===part).map(([id,e])=>[id,e.bonus]));
      const total=(a:number,d:number)=>aggregate(Array.from(values.values(),value=>value(a,d)),w.hits??1);
      const amount=total(analysis?.[1]??0,barrierPercent);
      if(part===undefined)hit.damage=amount;else hit.parts[part]=amount;
      if(!analysis&&!barrier)continue;
      const hp=part===undefined?v.hp:v.parts[part]??0;
      const actual=Math.min(hp,amount);
      const credit:SupportCredit={};
      if(analysis)credit.analysis={source:analysis[0],bonus:actual-Math.min(hp,total(0,barrierPercent)),damage:actual};
      if(barrier)credit.barrier={source:barrier[0],reduction:Math.min(hp,total(analysis?.[1]??0,intrinsicBarrier))-actual};
      (hit.credit??=[]).push(credit);
    }
    hits.push(hit);
  }
  return hits.length||options.fixed?{...visual,weapon:w,origin:origin.at,area,hits}:null;
}
export function resolveAttack(b:Battle,u:Unit,id:string,plan:Plan,consume=true){
  const w=plan.weapon;
  if(stationaryFire(u,w,plan.reaction))u.move=false;
  emit(b,{kind:'attack',source:u.id,weapon:id,origin:plan.origin,area:plan.area,aim:plan.aim.at,layer:plan.aim.layer,sourceLayer:plan.sourceLayer,strikes:w.kind?1:w.hits??1,reaction:plan.reaction});
  const hitEvent=plan.support;
  const ammo=u.ammo[id];
  if(consume&&ammo!==undefined)u.ammo[id]=ammo-1;
  if(w.cooldown)u.cooldown[id]=b.round+w.cooldown;
  if(plan.flightBlock){
    const {id,through}=plan.flightBlock;
    const target=b.units.find(v=>v.id===id)!;
    target.flightBlock={through,immuneThrough:through+1};
    emit(b,{kind:'status',target:id,status:'flightBlock',at:plan.aim.at,layer:plan.aim.layer});
    addLog(b,name(u)+' → '+name(target)+' 離陸阻害');
  }
  if(plan.barrierGroup){
    delete u.creditedSupport?.barrier;
    for(const target of b.units.filter(v=>plan.barrierGroup!.ids.includes(v.id))){
      (target.barriers??={})[u.id]=w.power;
      addLog(b,name(u)+' → '+name(target)+' '+w.name);
    }
  }
  if(plan.command)for(const target of b.units.filter(v=>plan.command!.ids.includes(v.id))){
    (target.commands??={})[u.id]=w.power;
    addLog(b,name(u)+' → '+name(target)+' '+w.name);
  }
  if(plan.tactic){
    const effect=plan.tactic;
    const target=b.units.find(v=>v.id===effect.id)!;
    if(u.creditedSupport)delete u.creditedSupport[effect.kind];
    if(effect.kind==='barrier')(target.barriers??={})[u.id]=effect.bonus;
    else (target.analysis??={})[u.id]={bonus:effect.bonus,...(effect.part===undefined?{}:{part:effect.part})};
    addLog(b,name(u)+' → '+name(target)+' '+w.name);
  }
  if(hitEvent){
    const v=b.units.find(v=>v.id===hitEvent.id)!;
    if(hitEvent.ammo){v.ammo[hitEvent.ammo]=(v.ammo[hitEvent.ammo]??0)+hitEvent.amount;record(b,u,'supplied',hitEvent.amount);record(b,u,'supply',1);}
    else {v.hp+=hitEvent.amount;record(b,u,'healed',hitEvent.amount);record(b,u,'repair',1);}
    emit(b,{kind:hitEvent.ammo?'supply':'heal',target:v.id,amount:hitEvent.amount,at:plan.aim.at,layer:plan.aim.layer});
    addLog(b,name(u)+' → '+name(v)+' '+w.name+' '+hitEvent.amount);
  }
  for(const h of plan.hits){
    for(const credit of h.credit??[]){
      if(credit.analysis){
        const source=b.units.find(v=>v.id===credit.analysis!.source)!;
        if(credit.analysis.damage&&!source.creditedSupport?.analysis){
          (source.creditedSupport??={}).analysis=true;
          record(b,source,'analysisCount',1);
        }
        record(b,source,'analysisBonus',credit.analysis.bonus);
        record(b,source,'analysedDamage',credit.analysis.damage);
      }
      if(credit.barrier){
        const source=b.units.find(v=>v.id===credit.barrier!.source)!;
        if(credit.barrier.reduction&&!source.creditedSupport?.barrier){
          (source.creditedSupport??={}).barrier=true;
          record(b,source,'effectiveBarrier',1);
        }
        record(b,source,'barrierReduction',credit.barrier.reduction);
      }
    }
    const v=b.units.find(v=>v.id===h.id)!,actual=Math.min(v.hp,h.damage);
    v.hp-=actual;
    emit(b,{kind:'damage',target:v.id,amount:actual,at:h.at,layer:h.layer});
    addLog(b,name(u)+' → '+name(v)+' '+w.name+' −'+actual+(v.hp?'':' 撃破'));
    record(b,u,'damage',actual);
    if(!v.hp){recordDefeat(b,u,v);v.move=false;v.main=false;}
    if(w.attribute==='gun')record(b,u,'gun',actual);
    if(w.attribute==='shell')record(b,u,'shell',actual);
    if(w.attribute==='gun'&&h.layer==='air')record(b,u,'antiAirGun',actual);
    if(h.layer==='ground')record(b,u,'ground',actual);
    if(h.layer==='air')record(b,u,'airDamage',actual);
    if(!v.hp&&actual>0&&(v.flightLayer??modelFor(v.model).layer)==='air')record(b,u,'airKills',1);
    if(distance(h.at,plan.origin)>=7)record(b,u,'longRangeDamage',actual);
    if(major(v))record(b,u,'large',actual);
    if(w.shape&&w.shape!=='single')record(b,u,'area',actual);
    if(u.moved)record(b,u,'moved',actual);
    if(u.moved>=3)record(b,u,'movedThree',actual);
    if(modelFor(v.model).facing&&!h.front)record(b,u,'flankDamage',actual);
    if(w.attribute==='electric'&&modelFor(v.model).group==='ロボット')record(b,u,'robotElectric',actual);
    if(u.moved>=4)record(b,u,'movedFour',actual);
    if((w.hits??1)>1&&h.damage>0)record(b,u,'multiHit',Math.ceil(actual/(h.damage/(w.hits??1))));
    if(h.front)record(b,v,'frontal',actual);
    for(const [part,damage] of Object.entries(h.parts)){
      const reduction=Math.min(v.parts[part]??0,damage);
      v.parts[part]=(v.parts[part]??0)-reduction;
      if(reduction)emit(b,{kind:'damage',target:v.id,amount:reduction,part,at:h.at,layer:partLayer(v,modelFor(v.model).parts!.find(p=>p.id===part)!),broken:!v.parts[part]});
      if(!v.parts[part])addLog(b,name(v)+' '+modelFor(v.model).parts!.find(p=>p.id===part)!.label+'破壊');
    }
    advanceGenesionForm(v);
    if(tryForcedLanding(b,v))addLog(b,name(v)+' 強制着地');
    if(v.hp&&actual){
      const previous=w.status&&v[w.status];
      const extension=Number(u.equipment.includes('P30')&&u.equipmentTargets?.P30===id);
      if(w.status==='shellBreak'&&v.model!=='B01'&&v.model!=='bioJaguar'&&v.model!=='shieldron'&&!['airMedulla','bioPillar','cyberWyvern'].includes(v.model)){
        v.shellBreak=Math.max(v.shellBreak??0,3+extension);
        if(v.armorBreak){delete v.armorBreak;emit(b,{kind:'status',target:v.id,status:'armorBreak',at:h.at,layer:h.layer,cleared:true});}
      }
      if(w.status==='bound'&&b.round>(v.bound?.immuneThrough??0)){
        const through=b.round+Number(b.side==='enemy'||v.side===b.side);
        v.bound={source:u.id,through,immuneThrough:through+1};
      }
      if(w.status==='armorBreak'&&!v.shellBreak&&v.model!=='facility'&&modelFor(v.model).group!=='怪獣')
        v.armorBreak=Math.max(v.armorBreak??0,(w.effectRounds??3)+extension);
      if(w.suppressionRounds&&((modelFor(v.model).regeneration??0)>0||['B02','B03','B04'].includes(v.model))){
        const remaining=w.suppressionRounds+extension;
        if((v.regenerationSuppressed??0)<remaining){
          v.regenerationSuppressed=remaining;
          emit(b,{kind:'status',target:v.id,status:'regenerationSuppressed',at:h.at,layer:h.layer});
        }
      }
      if(w.status==='burn'&&(v.burn?.remaining??0)<3+extension)v.burn={source:u.id,remaining:3+extension};
      if(w.status==='chill'){
        const through=b.round+1+Number(b.side==='enemy'||v.side==='player')+extension;
        if((v.chill?.through??0)<through)v.chill={source:u.id,through};
      }
      if(usesFusionElectronics(v)||modelFor(v.model).group==='ロボット'||v.side==='player'&&v.model!=='facility'&&!isInfantry(v.model)){
        if(w.electronicEffect==='stop'&&applyElectronicStop(b,v)){
          const reduced=v.electronicStop?.reduced;
          emit(b,{kind:'status',target:v.id,status:reduced?'reducedStop':'electronicStop',at:h.at,layer:h.layer});
          addLog(b,name(v)+(reduced?' 電子停止軽減':' 電子停止'));
        }
        if(w.electronicEffect==='disruption'){
          v.disruptionThrough=b.round+Number(b.side==='enemy')+(w.effectRounds??2)-1;
          emit(b,{kind:'status',target:v.id,status:'disruption',at:h.at,layer:h.layer});
          addLog(b,name(v)+' 電磁障害');
        }
      }
      if(w.attribute){
        if(b.side==='player'&&u.side==='player'&&!w.indirect)recordGenesionDamage(v,w.attribute,actual);
        updateGenesionAdaptation(b,v,w.attribute);
        if(v.model==='resistStriker'&&!w.indirect&&!reducedElectronicStop(v,b.round)){
          const attribute=w.attribute;
          const previous=v.resistAdaptations??[];
          const until=b.round+2+Number(b.side==='enemy');
          v.resistAdaptations=[...previous.filter(entry=>entry.attribute!==attribute),{attribute,until}].slice(-2);
        }
        if(v.model==='R16'&&!w.indirect&&!reducedElectronicStop(v,b.round))
          v.robotAdaptation={attribute:w.attribute,until:b.round+2+Number(b.side==='enemy')};
      }
      if(w.status&&v[w.status]!==previous)emit(b,{kind:'status',target:v.id,status:w.status,at:h.at,layer:h.layer});
    }
  }
  const warned=b.warning&&b.units.find(v=>v.id===b.warning?.source);
  if(warned&&b.warning&&!canArm(b,warned,b.warning.weapon,true)){
    warned.cooldown[b.warning.weapon]=b.round+(weaponFor(warned.model,b.warning.weapon).cooldown??0);
    delete b.warning;
    addLog(b,'予告攻撃を中断');
  }
}
