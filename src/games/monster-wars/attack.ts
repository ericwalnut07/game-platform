import { magazineForWeapon, magazineWeapon, suppressionOnHit } from './magazines';
import { adaptOmnicron, advanceOmnicron, omnicronBarrier, omnicronCommand, omnicronDefense, omnicronOrgan, omnicronPhase, omnicronResistance } from './omnicron';
import { extensionDesignation, weaponFor, modelFor, isInfantry } from './catalog';
import { genesionEvolutionBonus, recordGenesionDamage, updateGenesionAdaptation, advanceGenesionForm, genesionFormOf, applyElectronicStop, clearIssuedTactic, disrupted, nexaComplement, reducedElectronicStop, usesFusionElectronics, effectiveAttack, electronicallyStopped, addLog, name, opposed, record, emit, recordDefeat, type Battle, type Target, type Unit } from './battle-state';
import { add, blocked, cellsOf, distance, includes, inside, lineOfSight, rotate, same, terrainAt, tryForcedLanding, vector } from './grid';
import { canConstructFortification, coveredFortification, fortificationAt, fortificationCells, fortificationDurability, fortConstructionHp } from './fortifications';
import { bossStopIsCenterOnly, bossWeaponPower, fusionBodyDamageFactor } from './boss-balance';
import { campaignEnemyStats } from './campaign-balance';
import type { Attribute, Cell, Layer, Weapon } from './types';

type SupportCredit = { command?:{source:string;target:string;bonus:number;damage:number}; analysis?:{source:string; bonus:number; damage:number}; barrier?:{source:string; reduction:number}; fort?:{source:string;reduction:number} };
export type Hit = { forts?:string[]; blastCells?:number; credit?:SupportCredit[]; id:string; damage:number; parts:Record<string,number>; layer:Layer; front:boolean; affinity:number;at:Cell };
export type Plan = { suppression?:10|15; weapon:Weapon; origin:Cell; area:Cell[]; hits:Hit[]; aim:Target; sourceLayer:Layer; reaction:boolean; flightBlock?:{id:string; through:number}; support?:{id:string; amount:number; ammo?:string}; repairGroup?:{id:string;amount:number}[]; command?:{ids:string[];ready:number;power:number}; barrierGroup?:{ids:string[];reduction:number;power:number}; construct?:{at:Cell;percent:number;hp:number}; tactic?:{id:string; kind:'barrier'|'analysis'; bonus:number;part?:string} };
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
  if(u.model==='R20')return omnicronOrgan(id);
  if(u.model==='R19')return id;
  if(u.model!=='B04')return undefined;
  if(id==='genesionWing')return 'wings';
  return weaponFor(u.model,id).parts?.[0];
}
const trigenosLegs=['foreL','foreR','hindL','hindR'] as const;
export const trigenosImmobile=(u:Unit)=>u.model==='K23'&&trigenosLegs.every(part=>u.parts[part]===0);
function trigenosOrgans(b:Battle,u:Unit,w:Weapon,reserved=false):string[]{
  const held=b.warning?.source===u.id?weaponFor(u.model,b.warning.weapon).parts?.[0]:undefined;
  const options=w.anyPart?.includes('heatHead')?w.anyPart:w.parts?.[0]?.endsWith('Head')?[w.parts[0]]:['body'];
  return options.filter(part=>(part==='body'||!!u.parts[part])&&(reserved||!u.usedOrgans?.includes(part)&&part!==held));
}
export function trigenosOrgan(b:Battle,u:Unit,w:Weapon,origin:Cell,reserved:boolean){
  if(u.model!=='K23')return undefined;
  return trigenosOrgans(b,u,w,reserved).find(part=>part==='body'||partCells(u,part).some(cell=>same(cell,origin)));
}
export const apocalypseLivingLegs=(u:Unit)=>trigenosLegs.filter(part=>!!u.parts[part]).length;
export const apocalypseImmobile=(u:Unit)=>u.model==='K26'&&!apocalypseLivingLegs(u);
export function apocalypseOrgan(u:Unit,weapon:string){
  if(u.model!=='K26')return undefined;
  if(weapon==='K26Horn'||weapon==='K26Bite')return 'headHorn';
  if(weapon==='K26Heat'||weapon==='K26FinalHeat')return 'heatOrgan';
  if(weapon==='K26Stomp'||weapon==='K26Quake')return 'legs';
  if(weapon==='K26Tail'||weapon==='K26Spines')return 'tailSpines';
  return undefined;
}
export function fortressOrgans(u:Unit,w:Weapon):string[]{
  if(u.model!=='R17')return [];
  return w.anyPart?w.anyPart.filter(part=>!!u.parts[part]):w.parts?.slice(0,1)??[];
}
export function fortressImmobile(u:Unit){
  return u.model==='R17'&&u.parts.trackL===0&&u.parts.trackR===0;
}
export function canArm(b:Battle,u:Unit,id:string,reserved=false){
  if(electronicallyStopped(b,u)||!u.weapons.includes(id)||u.hp<=0||(!reserved&&u.ammo[id]===0)||(u.cooldown[id]??0)>b.round)return false;
  const w=weaponFor(u.model,id);
  if(u.model==='R20'&&(id==='omniBurst'&&omnicronPhase(u)!==3||!reserved&&omnicronOrgan(id)==='combatCore'&&b.warning?.source===u.id))return false;
  if(u.model==='K23'&&!trigenosOrgans(b,u,w,reserved).length)return false;
  if((u.model==='R19'&&w.kind||id==='W49')&&reducedElectronicStop(u,b.round))return false;
  const apocalypse=apocalypseOrgan(u,id);
  if(apocalypse&&(!reserved&&u.usedOrgans?.includes(apocalypse)||
    !reserved&&b.warning?.source===u.id&&apocalypseOrgan(u,b.warning.weapon)===apocalypse||
    id==='K26Quake'&&apocalypseLivingLegs(u)<2))return false;
  const turrets=fortressOrgans(u,w);
  if(u.model==='R17'&&(!turrets.length||turrets.some(turret=>u.usedOrgans?.includes(turret))||
    (!reserved&&turrets.includes('mainTurret')&&b.warning?.source===u.id)))return false;
  const organ=genesionOrgan(u,id);
  if(organ&&(!reserved&&u.usedOrgans?.includes(organ)||
    organ==='chest'&&!reserved&&b.warning?.source===u.id&&b.warning.weapon==='genesionNova'))return false;
  return !w.corePending&&genesionWeaponFactor(u,w)>0&&!(usesFusionElectronics(u)&&u.model!=='B03'&&u.model!=='B04'&&w.operation==='mechanical'&&reducedElectronicStop(u,b.round))&&(!w.sourceLayer||w.sourceLayer===(u.flightLayer??modelFor(u.model).layer))&&!(w.stationary&&u.usedMovement&&!u.turnedInPlace)&&(!w.parts||w.parts.every(p=>(u.parts[p]??0)>0))&&(!w.anyPart||w.anyPart.some(p=>(u.parts[p]??0)>0));
}
const partLayer=(u:Unit,p:NonNullable<ReturnType<typeof modelFor>['parts']>[number])=>p.followsFlight?(u.flightLayer??p.layer):p.layer;
function origins(u:Unit,w:Weapon){
  if(u.model==='R19'&&w===weaponFor(u.model,'carrierMissile'))
    return ['gunL','gunR'].filter(id=>u.parts[id]).flatMap(id=>partCells(u,id).map(at=>({at,layer:'air' as const})));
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
  if(w.directed==='left')return side<=0;
  if(w.directed==='frontRight')return f>=0&&side>=0;
  if(w.directed==='frontLeft')return f>=0&&side<=0;
  if(w.directed==='frontRightCone')return f>0&&side>=0&&side<=f;
  if(w.directed==='rear')return f<0;
  if(w.directed==='frontCone')return f>0&&Math.abs(side)<=f;
  if(w.directed==='rearCone')return f<0&&Math.abs(side)<=-f;
  if(w.directed==='cardinal')return f>0&&side===0;
  if(w.shape==='cone')return f>0&&Math.abs(side)<=f;
  return w.directed!=='front'||f>=0;
}
function directionFor(u:Unit,w:Weapon,origin:Cell,target:Cell):Unit {
  // Freely aimed cones choose one of the four cardinal axes, independent of facing.
  if(w.shape!=='cone'||w.directed||!w.aimCone&&w.status!=='burn')return u;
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
export function bombStripOffsets(u:Pick<Unit,'facing'>,strip:NonNullable<Target['strip']>):Cell[]{
  const [fx,fy]=vector[u.facing],side=strip==='left'?-1:1,offsets:Cell[]=[];
  for(let depth=0;depth<5;depth++)for(const width of [0,side])
    offsets.push([fx*depth-fy*width,fy*depth+fx*width]);
  return offsets;
}
export function wideBlastOffsets(u:Pick<Unit,'facing'>,shape:Weapon['shape']):Cell[]|undefined{
  if(shape!=='carpet'&&shape!=='diamond')return undefined;
  const normal=vector[u.facing],lateral=vector[((u.facing+1)%4) as Unit['facing']],offsets:Cell[]=[];
  for(let y=-2;y<=2;y++)for(let x=-2;x<=2;x++){
    if(shape==='diamond'&&Math.abs(x)+Math.abs(y)<=2)offsets.push([x,y]);
    if(shape==='carpet'&&Math.abs(x)<=1)offsets.push([lateral[0]*x+normal[0]*y,lateral[1]*x+normal[1]*y]);
  }
  return offsets;
}
function areaOf(b:Battle,u:Unit,w:Weapon,origin:Cell,target:Cell,layer:Layer){
  const largeArea=wideBlastOffsets(u,w.shape);
  if(largeArea)return largeArea.map(offset=>add(target,offset)).filter(at=>inside(at,b.size));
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
      if(d>=w.range[0]&&d<=w.range[1]){
        const side=u.model==='R17'&&w.anyPart?fortressOrgans(u,w):[];
        const lateral=vector[((u.facing+1)%4) as Unit['facing']];
        const boundary=side.length===1?partCells(u,side[0]!)[0]:undefined;
        if(!boundary||(side[0]==='turretL'?dot(sub(at,boundary),lateral)<=0:dot(sub(at,boundary),lateral)>=0))cells.push(at);
      }
    }
    return cells;
  }
  if(w.shape==='cone'){
    const cells:Cell[]=[];
    for(let y=0;y<b.size;y++)for(let x=0;x<b.size;x++){
      const at:Cell=[x,y],d=distance(at,origin);
      if(d>=w.range[0]&&d<=w.range[1]&&directionValid(aim,w,origin,at)&&((!w.aimCone&&w.status!=='burn')||w.indirect||lineOfSight(b,origin,at)))cells.push(at);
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
const mechanicalPart=(u:Unit,part:string)=>modelFor(u.model).group==='ロボット'||
  modelFor(u.model).group==='融合'&&(u.model==='B04'?genesionPartKinds[part]==='mechanical':
    u.model==='B03'?['control','reactor','mechArm','mechHead'].includes(part):
    u.model==='B02'&&!['bioShell','regenOrgan'].includes(part));
export function effectiveAffinity(b:Battle,u:Unit,attr:Attribute,part?:string){
  const trigenosPart:Partial<Record<Attribute,number>>|undefined=u.model==='K23'&&part?
    (part==='heatHead'?{heat:50,cold:150}:part==='coldHead'?{heat:150,cold:50}:part==='beamHead'?{shell:125,beam:75,heat:100,cold:100}:{heat:100,cold:100}):undefined;
  const apocalypsePart:Partial<Record<Attribute,number>>|undefined=u.model==='K26'&&part?
    (trigenosLegs.some(leg=>leg===part)?{gun:75,shell:150,heat:100,cold:150}:
      ['shellL','shellR','backShell'].includes(part)?{cold:100,impact:150}:
      part==='heatOrgan'?{gun:75,heat:50,cold:150,beam:125}:{heat:100,cold:150}):undefined;
  const base=b.rules===1&&isInfantry(u.model)?100:(apocalypsePart?.[attr]??trigenosPart?.[attr]??genesionFormOf(u)?.affinity[attr]??modelFor(u.model).affinity?.[attr]??100);
  const armor=affinityArmor[attr];
  const reduction=(armor&&u.equipment.includes(armor[0])?armor[1]:0)+20*Number(attr==='electric'&&u.equipment.includes('P12'));
  const omni=u.model==='R20'?(part?25*Number(attr==='shell'||attr==='electric'):-omnicronResistance(b,u,attr)):0;
  const robotAdaptation=!part&&(u.robotAdaptation?.attribute===attr||u.resistAdaptations?.some(entry=>entry.attribute===attr))?25:0;
  const adaptation=!part&&u.parts.adaptationCore&&!reducedElectronicStop(u,b.round)&&
    u.genesionAdaptation?.some(e=>e.attribute===attr)?(genesionFormOf(u)?.adaptationReduction??0):0;
  const chimeraWeakPart=u.model==='B02'&&part&&(['bioShell','regenOrgan'].includes(part)?
    attr==='heat'||attr==='cold':attr==='shell'||attr==='electric');
  const kind=part&&u.model==='B04'?(genesionPartKinds[part]??'fusion'):
    part&&u.model==='B03'?(['control','reactor','mechArm','mechHead'].includes(part)?'mechanical':part==='chest'||part==='belly'?'fusion':'biological'):undefined;
  const carrierWeakPart=['R17','R19'].includes(u.model)&&part&&(attr==='shell'||attr==='electric');
  const weakPart=kind==='biological'?(attr==='heat'||attr==='cold'):
    kind==='mechanical'?(attr==='shell'||attr==='electric'):kind==='fusion'&&attr==='beam';
  return Math.max(25,Math.min(200,base+omni+25*Number(weakPart||!!chimeraWeakPart||!!carrierWeakPart)-reduction-adaptation-robotAdaptation+(u.shellBreak&&attr==='gun'?50:u.armorBreak&&!u.shellBreak&&(attr==='gun'||attr==='blast')?25:0)+(u.chill&&attr==='heat'?25:0)));
}
export function effectiveDefense(u:Unit,b?:Pick<Battle,'mission'|'difficulty'|'campaignBalance'>){
  const m=modelFor(u.model);
  const statusDefense=Math.max(0,(u.facilityDef??(u.model==='R20'?omnicronDefense(u):undefined)??genesionFormOf(u)?.defense??(u.model==='B02'?(u.chimeraMode?.biological?30:50):u.model==='R18'?(u.titanMode?.melee?35:55):m.def))+genesionEvolutionBonus(u,'armor',10,15)-(m.parts??[]).reduce((total,p)=>total+(u.parts[p.id]===0?(p.defense??0):0),0))*(u.shellBreak?0.5:u.armorBreak?0.75:1);
  const tuning=b&&u.side==='enemy'&&u.id.startsWith(b.mission+'-')&&u.genesionForm!=='complete-fusion'?campaignEnemyStats(u,b.difficulty,b.campaignBalance):undefined;
  return Math.max(0,statusDefense-(tuning?.defenseReduction??0));
}
function stationaryFire(u:Unit,w:Weapon,reaction:boolean){
  return !reaction&&!w.kind&&!u.usedMovement&&u.equipment.includes('P32');
}
const weakened=(v:Unit,round:number)=>(v.burn?.remaining??0)>0||(v.chill?.through??0)>=round||
  (v.shellBreak??0)>0||(v.armorBreak??0)>0||(v.regenerationSuppressed??0)>0||
  (v.flightBlock?.through??0)>=round||(v.bound?.through??0)>=round||
  (v.electronicStop?.through??0)>=round||disrupted(v,round);
const fixedAttack=(u:Unit,id:string)=>modelFor(u.model).weapons.includes(id);
function hitAmount(b:Battle,u:Unit,v:Unit,id:string,w:Weapon,origin:Cell,at:Cell,layer:Layer,reaction:boolean,part?:string,magazine?:Unit['magazine']){
  const m=modelFor(v.model),attr=w.attribute!,gear=u.equipment,rank=u.ranks[2]??0;
  const affinity=effectiveAffinity(b,v,attr,part);
  const pierce=(w.pierce??0)+(gear.includes('P02')&&['gun','shell','beam'].includes(attr)?15:0);
  const def=effectiveDefense(v,b)*(100-Math.min(100,pierce))/100;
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
    -30*Number(w.operation==='fusion'&&u.parts.fusionCore===0):u.model==='K23'&&u.parts.chest===0?85:u.model==='K26'?100-15*Number(u.parts.chest===0)-10*Number(u.parts.belly===0):u.model==='R19'&&u.parts.reactor===0?80:100;
  const wingPower=u.model==='B04'&&w===weaponFor(u.model,'genesionWing')&&
    (u.parts.wingL===0||u.parts.wingR===0)?0.7:1;
  const chimeraPower=u.model==='B02'?
    (100+20*Number(w.operation===(u.chimeraMode?.biological?'biological':'mechanical'))
      -30*Number(w.operation==='mechanical'&&u.parts.reactor===0))/100:1;
  const power=effectiveAttack(b,u)*chimeraPower*(brokenOrganPower/100)*wingPower*w.power*(genesionWeaponFactor(u,w)/100)*electronicPower*evolutionPower*complementPower*movementPower*(reaction?80:100)*group*(accelerated?1.2:1)/1e8;
  const powerAfterBoss=power*bossWeaponPower(b,u,id,w.telegraph);
  const attackAfterDefense=(rate:number)=>Math.max(1,Math.floor(powerAfterBoss-def*rate+1e-9));
  const base=attackAfterDefense(1);
  const suppression=w.telegraph||!u.suppression?1:(100-u.suppression.percent)/100;
  const area=!!w.shape&&w.shape!=='single';
  const activeCommand=strongestSupport(b,u.side,Object.entries(u.commands??{}))?.[1]??0;
  const intrinsicCommand=omnicronCommand(b,u);
  const communication=b.units.some(ally=>ally.id!==u.id&&ally.side===u.side&&ally.hp>0&&
    !electronicallyStopped(b,ally)&&ally.equipment.includes('P38')&&
    cellsOf(ally).some(a=>cellsOf(u).some(cell=>distance(a.at,cell.at)<=3)))?5:0;
  let bonus=0;
  if(affinity>=125&&gear.includes('P07'))bonus+=20;
  if(w.uses!==undefined&&gear.includes('P08'))bonus+=25;
  if(stationaryFire(u,w,reaction))bonus+=15;
  if(gear.includes('P33')&&weakened(v,b.round))bonus+=15;
  if(reaction&&gear.includes('P29'))bonus+=20;
  if(!reaction&&u.moved>=3&&gear.includes('P31'))bonus+=15;
  if(!reaction&&u.model==='scoutCar'&&(u.scoutDistance??0)>=4)bonus+=6*rank;
  if(layer==='air'&&gear.includes('P34'))bonus+=15;
  if((w.hits??1)>=2&&gear.includes('P04'))bonus+=15;
  if(!area&&gear.includes('P01'))bonus+=10;
  if(area&&gear.includes('P05'))bonus+=12;
  if(major(v))bonus+=(w.largeBonus??0)+(gear.includes('P03')?15:0);
  if(part)bonus+=(magazine==='MG04'?30:magazine==='MG07'?15:0)+(w.partBonus??0)+(gear.includes('P06')?25:0)+
    (id==='largeEmCannon'&&mechanicalPart(v,part)?30:0);
  const metric=modelFor(u.model).merits?.[2];
  if(metric&&((metric.metric==='gun'&&attr==='gun')||(metric.metric==='shell'&&attr==='shell')||
    (metric.metric==='ground'&&layer==='ground')||((metric.metric==='airKills'||metric.metric==='airDamage')&&layer==='air')||
    (metric.metric==='longRangeDamage'&&distance(at,origin)>=7)||(metric.metric==='antiAirGun'&&layer==='air'&&attr==='gun')||
    (metric.metric==='moved'&&u.moved>0)||(metric.metric==='movedThree'&&u.moved>=3)||
    (metric.metric==='flankDamage'&&m.facing&&!frontal(v,at,origin))||(metric.metric==='robotElectric'&&attr==='electric'&&(u.model==='emCannonCar'||m.group==='ロボット'))||
    (metric.metric==='effectiveDisruption'&&attr==='electric'&&['jamDrone','emJamCar'].includes(u.model))||(metric.metric==='movedFour'&&u.moved>=4)||(metric.metric==='multiHit'&&(w.hits??1)>=2)||(metric.metric==='area'&&area)||(metric.metric==='large'&&major(v))||
    (metric.metric==='longRangeAir'&&layer==='air'&&distance(at,origin)>=6)||
    (metric.metric==='selectedDamage'&&!fixedAttack(u,id))||
    (metric.metric==='largeBlast'&&attr==='blast'&&major(v))||
    (metric.metric==='blastDamage'&&attr==='blast')||(metric.metric==='partDamage'&&!!part)||
    (metric.metric==='aaReactionDamage'&&layer==='air'&&reaction)||
    (metric.metric==='weakenedDamage'&&weakened(v,b.round))||
    (metric.metric==='effectiveChillFreeze'&&attr==='cold')||
    (metric.metric==='piercingDamage'&&attr==='beam')||
    (metric.metric==='multiEntityDamage'&&area)||(metric.metric==='blastCells'&&attr==='blast')||
    (metric.metric==='airPartBodyDamage'&&layer==='air'&&m.parts?.some(p=>
      v.parts[p.id]&&partLayer(v,p)==='air'&&includes(partCells(v,p.id),at)))||
    (u.model==='attackDrone'&&fixedAttack(u,id))))bonus+=metric.amount*rank;
  const guard=v.guarding?(v.equipment.includes('P16')?45:(m.defense??30)):0;
  const forest=layer==='ground'&&['forest','rubble'].includes(terrainAt(b,at))&&['一般歩兵','狙撃兵'].includes(m.group);
  const isFront=frontal(v,at,origin);
  let arc=100;
  if((m.frontArmor||v.model==='R04'||v.model==='R17')&&!same(origin,at)){
    const rear=frontal({...v,facing:((v.facing+2)%4) as Unit['facing']},at,origin);
    arc=v.model==='R17'?(isFront?65+15*(Number(v.parts.frontL===0)+Number(v.parts.frontR===0)):rear?130:90):
      v.model==='R04'?(isFront?75:rear?125:100):(isFront?100:rear?130:115);
  }
  if(v.model==='B02'&&isFront&&!v.chimeraMode?.biological&&v.parts.mechArmor)arc*=0.8;
  if(u.model==='bioJaguar'&&w.operation==='biological'&&m.facing&&!isFront){
    const rear=frontal({...v,facing:((v.facing+2)%4) as Unit['facing']},at,origin);
    arc*=rear?1.5:1.25;
  }
  const frontMerit=isFront&&m.frontArmor?100-4*(v.ranks[2]??0):100;
  const damageMerit=v.model==='bindCar'||v.model==='fortEngineer'?100-2*(v.ranks[1]??0):m.merits?.[2]?.metric==='damageTaken'?100-m.merits[2].amount*(v.ranks[2]??0):100;
  const armorMultiplier=((attr==='impact'&&v.equipment.includes('P14'))||(attr==='blast'&&v.equipment.includes('P15')))?0.8:1;
  const evolutionReduction=area&&!w.indirect?genesionEvolutionBonus(v,'area',20,30):0;
  const fort=fortificationAt(b,v,at,layer);
  return (analysis:number,barrier:number,command=true,p38=true,covered:ReadonlySet<string>|undefined=undefined,strike=0)=>(100-(fort&&(covered===undefined||covered.has(fort.source))?fort.percent:0))/100*(100-evolutionReduction)/100*(100-barrier)/100*armorMultiplier*(strike?attackAfterDefense(Math.max(0.2,1-0.15*strike)):base)*(100+bonus+analysis+Math.max(command?activeCommand:0,intrinsicCommand)+(p38?communication:0))/100*affinity/100*arc/100*(100-guard)/100*(forest?0.8:1)*frontMerit/100*damageMerit/100*suppression*fusionBodyDamageFactor(b,v,part);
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
// Core 05/06: suppression reduces both passive regeneration and external healing.
const suppressionImmune=new Set(['K23','K26','R11','R12','R16','R17','R19','R20','shieldron','resistStriker','bioPillar','cyberWyvern']);
export const canSuppressRecovery=(u:Unit)=>!suppressionImmune.has(u.model)&&
  (u.side==='player'||modelFor(u.model).group==='ロボット'||(modelFor(u.model).regeneration??0)>0||['B02','B03','B04'].includes(u.model));
const externalRecoveryFactor=(u:Unit)=>u.regenerationSuppressed?(modelFor(u.model).parts?.length?0.5:0.25):1;

// Estimate only the preventable part of a legal direct attack, not overkill or
// indirect attacks that bypass a barrier. Use next-turn movement/action flags.
export function forecastBarrierReduction(b:Battle,u:Unit,ally:Unit,power:number):number {
  const existing=strongestSupport(b,u.side,Object.entries(ally.barriers??{}))?.[1]??0;
  if(existing>=power)return 0;
  const protectedBoard={...b,units:b.units.map(unit=>unit===ally?{...ally,barriers:{...ally.barriers,[u.id]:power}}:unit)};
  const hit=(board:Battle,foe:Unit,id:string,cell:Target)=>
    planAttack(board,foe,id,cell)?.hits.find(hit=>hit.id===ally.id)?.damage??0;
  let prevented=0;
  for(const foe of opposed(b,u)){
    const source={...foe,main:u.side==='player'||foe.main,moved:0,usedMovement:false};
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
}
export function resupplyAmount(source:Unit, supply:Weapon, target:Unit, id:string):number {
  const weapon=weaponFor(target.model,id);
  if(supply.kind!=='supply'||weapon.kind||weapon.uses===undefined)return 0;
  const missing=(target.capacity[id]??0)-(target.ammo[id]??0);
  const extra=2*Number(source.equipment.includes('P36')), cost=weapon.supplyPoints??1;
  if(source.model==='supportDrone'&&supply.layers.includes('air')){
    if((target.flightLayer??modelFor(target.model).layer)!=='air')return 0;
    return Math.max(0,Math.min(missing,supply.power+Math.floor(extra/cost),Math.floor((source.ammo.droneSupply??0)/cost)));
  }
  return Math.max(0,Math.min(missing,Math.floor((supply.power+extra)/cost)));
}
export function planAttack(b:Battle,u:Unit,id:string,target:Target, options:{ reaction?:boolean; prepare?:boolean; fixed?:Cell[] }={}):Plan|null {
  const reserved=options.fixed!==undefined&&b.warning?.source===u.id&&b.warning.weapon===id;
  if(!canArm(b,u,id,reserved)||!inside(target.at,b.size))return null;
  if(u.model==='B04'&&id==='genesionNova'&&(u.attacksLeft??1)!==1)return null;
  const original=weaponFor(u.model,id);
  const magazine=magazineForWeapon(u,id,original);
  const base=magazineWeapon(u,id,original);
  const rangeEquipment=base.kind?'P37':'P28';
  const shooting=u.model==='R18'&&['titanRail','titanShoulder','titanAntiAir'].includes(id)&&!u.titanMode?.melee;
  const melee=u.model==='R18'&&['titanStomp','titanSword','titanSweep'].includes(id)&&u.titanMode?.melee;
  const extend=Number(shooting)+Number(u.equipment.includes(rangeEquipment)&&u.equipmentTargets?.[rangeEquipment]===id);
  const damagedPerimeter=u.model==='R17'&&id==='fortressDefenseGun'&&fortressOrgans(u,base).length===1;
  const omniPropulsion=id==='omniPropulsion'&&(!u.parts.driveL||!u.parts.driveR);
  const w:Weapon=shooting||melee||extend||id==='titanShoulder'||id==='K26Spines'||damagedPerimeter||omniPropulsion?{...base,
    power:base.power*(shooting?1.2:melee?1.25:omniPropulsion?0.7:1),range:[base.range[0],base.range[1]+extend],
    ...(id==='titanShoulder'?{hits:2*(Number(!!u.parts.shoulderL)+Number(!!u.parts.shoulderR))}:damagedPerimeter?{hits:3}:{}),
    ...(id==='K26Spines'?{hits:u.parts.spineL&&u.parts.spineR?5:3}:{}),
  }:base;
  if(w.shape==='bombStrip'?(target.strip!=='left'&&target.strip!=='right'):target.strip!==undefined)return null;
  if(!w.layers.includes(target.layer)||w.sameLayer&&target.layer!==(u.flightLayer??modelFor(u.model).layer))return null;
  if(w.telegraph&&!options.fixed&&(!options.prepare||b.round<3||b.warning))return null;
  const variablePartOrigins=(u.model==='K23'&&(id==='K23Bite'||id==='K23Stomp'))||(u.model==='K26'&&(id==='K26Stomp'||id==='K26Spines'))?
    (w.anyPart??[]).filter(part=>u.parts[part]&&(id!=='K23Bite'||trigenosOrgans(b,u,w,reserved).includes(part)))
      .flatMap(part=>origins(u,{...w,origin:part})):undefined;
  const omniStomp=id==='omniStomp'?(w.anyPart??[]).filter(part=>u.parts[part]).flatMap(part=>origins(u,{...w,origin:part})):undefined;
  const origin=(omniStomp??variablePartOrigins??origins(u,w)).filter(o=>{
    const d=distance(o.at,target.at);
    if(id==='titanChest')return (!target.origin||same(o.at,target.origin))&&
      (!!options.fixed||includes(titanChestArea(b,u,o.at),target.at));
    return (!target.origin||same(o.at,target.origin))&&
      (options.fixed||d>=w.range[0]&&d<=w.range[1]&&directionValid(directionFor(u,w,o.at,target.at),w,o.at,target.at)&&
      (w.indirect||(id!=='K26FinalHeat'&&w.attribute!=='beam'&&(target.layer==='air'||!w.groundSight&&o.layer==='air'))||lineOfSight(b,o.at,target.at)));
  }).sort((a,z)=>distance(a.at,target.at)-distance(z.at,target.at)||a.at[1]-z.at[1]||a.at[0]-z.at[0])[0];
  if(!origin)return null;
  const visual={aim:target,sourceLayer:origin.layer,reaction:!!options.reaction};
  if(w.kind==='fortify'){
    const hp=fortConstructionHp(u.atk);
    if(target.layer!=='ground'||options.reaction||!Number.isSafeInteger(hp)||hp<1||!canConstructFortification(b,u,target.at))return null;
    return {...visual,weapon:w,origin:origin.at,area:fortificationCells(target.at),hits:[],
      construct:{at:target.at,percent:Math.min(40,w.power+2*(u.ranks[2]??0)),hp}};
  }
  if(w.kind==='flightBlock'){
    const victim=opposed(b,u).find(v=>modelFor(v.model).airMove&&
      (v.flightBlock?.immuneThrough??0)<b.round&&cellsOf(v).some(c=>c.layer===target.layer&&same(c.at,target.at)));
    if(!victim)return null;
    const first=b.round+Number(b.side!==victim.side&&victim.side==='player');
    return {...visual,weapon:w,origin:origin.at,area:[target.at],hits:[],
      flightBlock:{id:victim.id,through:first+(w.effectRounds??1)-1}};
  }
  if(['commandSupport','barrierField','commanderSupport','shieldronBarrier','carrierRepair','carrierBarrier','carrierCommand'].includes(id)){
    const playerSupport=id==='commandSupport'||id==='barrierField';
    const barrier=['shieldronBarrier','carrierBarrier','barrierField'].includes(id);
    const power=id==='commandSupport'?Math.min(30,w.power+(u.ranks[0]??0)+2*(u.ranks[2]??0)):
      id==='barrierField'?Math.min(40,w.power+(u.ranks[0]??0)+2*(u.ranks[2]??0))+10*Number(u.equipment.includes('P39')):w.power;
    if(barrier&&reducedElectronicStop(u,b.round))return null;
    const receivers=b.units.filter(v=>v.hp>0&&(v.id!==u.id||id==='carrierBarrier')&&v.side===u.side&&(playerSupport?!['facility','transport'].includes(v.model):modelFor(v.model).group==='ロボット')&&
      cellsOf(v).some(cell=>w.layers.includes(cell.layer)&&origins(u,w).some(o=>{
        const range=distance(o.at,cell.at);
        return range>=w.range[0]&&range<=w.range[1];
      })));
    const selected=receivers.find(v=>cellsOf(v).some(cell=>cell.layer===target.layer&&same(cell.at,target.at)));
    if(!selected)return null;
    if(id==='carrierRepair'){
      const cap=effectiveAttack(b,u)*w.power/100;
      const damaged=receivers.map(unit=>({unit,amount:Math.min(unit.maxHp-unit.hp,Math.max(1,Math.floor(cap*externalRecoveryFactor(unit))))})).filter(x=>x.amount>0);
      if(!damaged.some(x=>x.unit===selected))return null;
      const chosen=damaged.sort((a,z)=>Number(z.unit===selected)-Number(a.unit===selected)||z.amount-a.amount||
        a.unit.id.localeCompare(z.unit.id)).slice(0,w.maxTargets??1);
      return {...visual,weapon:w,origin:origin.at,area:chosen.map(x=>x.unit.at),hits:[],
        repairGroup:chosen.map(x=>({id:x.unit.id,amount:x.amount}))};
    }
    if(barrier){
      const chosen=receivers.map(unit=>({unit,reduction:forecastBarrierReduction(b,u,unit,power)})).sort((a,b)=>
        Number(b.unit===selected)-Number(a.unit===selected)||b.reduction-a.reduction||a.unit.id.localeCompare(b.unit.id)).slice(0,w.maxTargets??1);
      return {...visual,weapon:w,origin:origin.at,area:chosen.map(({unit})=>unit.at),hits:[],
        barrierGroup:{ids:chosen.map(({unit})=>unit.id),power,reduction:chosen.reduce((sum,ally)=>sum+ally.reduction,0)}};
    }
    const ready=(ally:Unit)=>ally.main&&ally.weapons.some(id=>!weaponFor(ally.model,id).kind&&
      opposed(b,ally).some(foe=>cellsOf(foe).some(cell=>planAttack(b,ally,id,cell)!==null)));
    const ranked=receivers.map(unit=>({unit,ready:ready(unit)})).sort((a,b)=>
      Number(b.unit===selected)-Number(a.unit===selected)||Number(b.ready)-Number(a.ready)||a.unit.id.localeCompare(b.unit.id));
    const chosen=ranked.slice(0,w.maxTargets??1);
    return {...visual,weapon:w,origin:origin.at,area:chosen.map(({unit})=>unit.at),hits:[],
      command:{ids:chosen.map(({unit})=>unit.id),power,ready:chosen.filter(unit=>unit.ready).length}};
  }
  if(w.kind==='analysis'||w.kind==='barrier'){
    const kind=w.kind;
    const candidates=kind==='analysis'?opposed(b,u):b.units.filter(v=>v.side===u.side&&v.id!==u.id&&v.hp>0);
    const victim=candidates.find(v=>cellsOf(v).some(c=>c.layer===target.layer&&same(c.at,target.at)));
    if(!victim||victim.model==='facility'||kind==='barrier'&&victim.model==='transport'||id==='W48'&&target.part===undefined)return null;
    if(target.part!==undefined){
      const part=modelFor(victim.model).parts?.find(p=>p.id===target.part);
      if(kind!=='analysis'||!part||!victim.parts[part.id]||partLayer(victim,part)!==target.layer||
        !includes(partCells(victim,part.id),target.at))return null;
    }
    const merit=kind==='analysis'&&u.model==='reconDrone'?(u.ranks[0]??0)+2*(u.ranks[2]??0)*Number(id==='reconAnalysis'):
      kind==='barrier'&&u.model==='barrierCar'?(u.ranks[0]??0):0;
    const bonus=Math.min(kind==='analysis'?30:40,w.power+merit)+10*Number(u.equipment.includes(kind==='analysis'?'P40':'P39'));
    return {...visual,weapon:w,origin:origin.at,area:[target.at],hits:[],
      tactic:{id:victim.id,kind,bonus,...(target.part!==undefined?{part:target.part}:{})}};
  }
  if(w.kind){
    const v=b.units.find(v=>v.side===u.side&&v.id!==u.id&&v.hp>0&&cellsOf(v).some(m=>m.layer===target.layer&&same(m.at,target.at)));
    if(!v)return null;
    if(w.kind==='repair'||w.kind==='medic'){
      if(id==='repairedRepair'&&modelFor(v.model).group!=='ロボット')return null;
      if(w.kind==='medic'?!isInfantry(v.model):isInfantry(v.model)||v.model==='facility'&&!w.facility)return null;
      const bonus=u.model==='repair'||u.model==='engineer'?3*(u.ranks[0]??0)+6*(u.ranks[2]??0):
        u.model==='combinedSupport'?3*(u.ranks[0]??0)+4*(u.ranks[2]??0):
        u.model==='combatEngineer'?4*(u.ranks[2]??0):
        u.model==='supportDrone'?3*(u.ranks[0]??0)+5*(u.ranks[2]??0):0;
      const facilityFactor=w.kind==='repair'&&v.model==='facility'&&['M02','M06','M08','M12','M31'].includes(b.mission)?0.5:1;
      const amount=Math.min(v.maxHp-v.hp,Math.max(1,Math.floor(effectiveAttack(b,u)*w.power*(100+bonus+(u.equipment.includes('P35')?25:0))*facilityFactor*externalRecoveryFactor(v)/10000)));
      return amount>0?{...visual,weapon:w,origin:origin.at,area:[target.at],hits:[],support:{id:v.id,amount}}:null;
    }
    if(w.kind!=='supply')return null;
    const ammo=v.weapons.find(id=>(!target.ammo||id===target.ammo)&&resupplyAmount(u,w,v,id)>0);
    const amount=ammo?resupplyAmount(u,w,v,ammo):0;
    return ammo&&amount>0?{...visual,weapon:w,origin:origin.at,area:[target.at],hits:[],support:{id:v.id,amount,ammo}}:null;
  }
  const chestArea=id==='titanChest'?titanChestArea(b,u,origin.at):undefined;
  const area=w.shape==='bombStrip'?bombStripOffsets(u,target.strip!).map(offset=>add(target.at,offset)).filter(at=>inside(at,b.size)):chestArea?(options.fixed?options.fixed.filter(cell=>includes(chestArea,cell)):chestArea):options.fixed?options.fixed.filter(c=>w.indirect||w.shape==='perimeter'||lineOfSight(b,origin.at,c)):areaOf(b,u,w,origin.at,target.at,target.layer);
  const hits:Hit[]=[];
  const strongestCommand=strongestSupport(b,u.side,Object.entries(u.commands??{}));
  const attackCommand=strongestCommand&&b.units.some(ally=>ally.id===strongestCommand[0]&&ally.model==='commandCar')
    ?strongestCommand:undefined;
  for(const v of opposed(b,u)){
    if(v.model==='facility'){
      const allowed=b.mission==='M31'&&u.side==='enemy'?
        ['armSoldoGun','armSoldoRocket','B01Gun','B01Claw','demolisherCannon'].includes(id):w.facility;
      if(!allowed)continue;
    }
    const fortSources=new Set<string>(),fortHits=new Set<string>();
    const groups=new Map<string|undefined,Map<string,ReturnType<typeof hitAmount>>>();
    const body=new Map<string,ReturnType<typeof hitAmount>>();
    groups.set(undefined,body);
    let at=target.at,layer=target.layer,front=false,highest=-1;
    const intrinsicBarrier=v.model==='R20'&&!w.indirect?omnicronBarrier(b,v):v.model==='B03'&&!w.indirect&&v.parts.reactor&&!reducedElectronicStop(v,b.round)?
      (nexaComplement(b,v)?30:15):
      v.model==='B04'&&v.parts.reactor&&!reducedElectronicStop(v,b.round)?(genesionFormOf(v)?.barrier??0):0;
    const issuedBarrier=w.indirect?undefined:strongestSupport(b,v.side,Object.entries(v.barriers??{}));
    const barrier=issuedBarrier&&issuedBarrier[1]>intrinsicBarrier?issuedBarrier:undefined;
    const barrierPercent=barrier?.[1]??intrinsicBarrier;
    const bodyAnalysis=strongestSupport(b,u.side,Object.entries(v.analysis??{}).filter(([,e])=>e.part===undefined).map(([id,e])=>[id,e.bonus]));
    for(const m of cellsOf(v)){
      if((!w.both&&m.layer!==target.layer)||!includes(area,m.at))continue;
      const fort=coveredFortification(b,v,m.at,m.layer);
      if(fort){fortSources.add(fort.fort.source);fortHits.add(fort.key);}
      const weapon=chestArea&&dot(sub(m.at,origin.at),vector[((u.facing+1)%4) as Unit['facing']])!==0?{...w,power:180}:w;
      const damage=hitAmount(b,u,v,id,weapon,origin.at,m.at,m.layer,!!options.reaction,undefined,magazine);
      const amount=damage(bodyAnalysis?.[1]??0,barrierPercent);
      if(amount>highest){highest=amount;at=m.at;layer=m.layer;front=frontal(v,m.at,origin.at);}
      const key=m.at.join(',');
      if(amount>(body.get(key)?.(bodyAnalysis?.[1]??0,barrierPercent)??-1))body.set(key,damage);
      for(const part of modelFor(v.model).parts??[]){
        const shared=part.airCells?.map(c=>rotate(v.at,c,v.facing,Number(modelFor(v.model).size)))??[];
        const covers=partLayer(v,part)===m.layer&&includes(partCells(v,part.id),m.at)||m.layer==='air'&&includes(shared,m.at);
        if(!v.parts[part.id]||!covers)continue;
        const values=groups.get(part.id)??new Map<string,ReturnType<typeof hitAmount>>();
        values.set(key,hitAmount(b,u,v,id,weapon,origin.at,m.at,m.layer,!!options.reaction,part.id,magazine));
        groups.set(part.id,values);
      }
    }
    if(!body.size)continue;
    const hit:Hit={at,id:v.id,damage:0,parts:{},layer,front,affinity:effectiveAffinity(b,v,w.attribute!),
      ...(fortHits.size?{forts:[...fortHits]}:{}),
      ...(u.model==='superMissileCar'&&w.attribute==='blast'?{blastCells:body.size}:{})};
    for(const [part,values] of groups){
      const analysis=part===undefined?bodyAnalysis:strongestSupport(b,u.side,Object.entries(v.analysis??{}).filter(([,e])=>e.part===part).map(([id,e])=>[id,e.bonus]));
      const total=(a:number,d:number,command=true,p38=true,covered?:ReadonlySet<string>)=>{
        const strikes=w.hits??1;
        if(magazine!=='MG01')return aggregate(Array.from(values.values(),value=>value(a,d,command,p38,covered)),strikes);
        let sum=0;
        for(let strike=0;strike<strikes;strike++)
          sum+=aggregate(Array.from(values.values(),value=>value(a,d,command,p38,covered,strike)),1);
        return sum;
      };
      const amount=total(analysis?.[1]??0,barrierPercent);
      if(part===undefined)hit.damage=amount;else hit.parts[part]=amount;
      if(!analysis&&!barrier&&!attackCommand&&!fortSources.size)continue;
      const hp=part===undefined?v.hp:v.parts[part]??0;
      const actual=Math.min(hp,amount);
      const credit:SupportCredit={};
      if(attackCommand&&attackCommand[1]>omnicronCommand(b,u))credit.command={
        source:attackCommand[0],target:u.id,
        bonus:Math.max(0,Math.min(hp,total(0,barrierPercent,true,false))-Math.min(hp,total(0,barrierPercent,false,false))),
        damage:actual,
      };
      const covered=new Set<string>();
      let beforeFort=Math.min(hp,total(analysis?.[1]??0,intrinsicBarrier,true,true,covered));
      for(const source of [...fortSources].sort()){
        covered.add(source);
        const afterFort=Math.min(hp,total(analysis?.[1]??0,intrinsicBarrier,true,true,covered));
        if(afterFort<beforeFort)(hit.credit??=[]).push({fort:{source,reduction:beforeFort-afterFort}});
        beforeFort=afterFort;
      }
      if(analysis)credit.analysis={source:analysis[0],bonus:actual-Math.min(hp,total(0,barrierPercent)),damage:actual};
      if(barrier)credit.barrier={source:barrier[0],reduction:Math.min(hp,total(analysis?.[1]??0,intrinsicBarrier))-actual};
      (hit.credit??=[]).push(credit);
    }
    hits.push(hit);
  }
  const suppression=suppressionOnHit(magazine,w.hits??1);
  return hits.length||options.fixed?{...visual,weapon:w,origin:origin.at,area,hits,...(suppression?{suppression}:{})}:null;
}
export function resolveAttack(b:Battle,u:Unit,id:string,plan:Plan,consume=true){
  const w=plan.weapon;
  const centerOnlyStop=w.electronicEffect==='stop'&&bossStopIsCenterOnly(b,u,id);
  if(stationaryFire(u,w,plan.reaction)||!plan.reaction&&['longRangeAAMissile','W15','W39'].includes(id))u.move=false;
  emit(b,{kind:'attack',source:u.id,weapon:id,origin:plan.origin,area:plan.area,aim:plan.aim.at,layer:plan.aim.layer,sourceLayer:plan.sourceLayer,strikes:w.kind?1:w.hits??1,reaction:plan.reaction});
  if(plan.construct){
    (b.fortifications??={})[String(plan.construct.at)]={source:u.id,side:u.side,percent:plan.construct.percent,size:2,hp:plan.construct.hp,maxHp:plan.construct.hp};
    addLog(b,name(u)+' → '+plan.construct.at.map(n=>n+1).join(',')+' '+w.name+' HP '+plan.construct.hp+'/'+plan.construct.hp);
  }
  const hitEvent=plan.support;
  const ammo=u.ammo[id];
  if(consume&&ammo!==undefined){
    if(id==='droneSupply'&&hitEvent?.ammo){
      const target=b.units.find(v=>v.id===hitEvent.id)!;
      const points=weaponFor(target.model,hitEvent.ammo).supplyPoints??1;
      u.ammo[id]=ammo-hitEvent.amount*points;
    }else u.ammo[id]=ammo-1;
  }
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
      (target.barriers??={})[u.id]=plan.barrierGroup.power;
      addLog(b,name(u)+' → '+name(target)+' '+w.name);
    }
  }
  if(plan.command)delete u.commandCredits;
  if(plan.command)for(const target of b.units.filter(v=>plan.command!.ids.includes(v.id))){
    (target.commands??={})[u.id]=plan.command.power;
    addLog(b,name(u)+' → '+name(target)+' '+w.name);
  }
  if(plan.tactic){
    const effect=plan.tactic;
    const target=b.units.find(v=>v.id===effect.id)!;
    clearIssuedTactic(b,u,effect.kind);
    if(effect.kind==='barrier')(target.barriers??={})[u.id]=effect.bonus;
    else (target.analysis??={})[u.id]={bonus:effect.bonus,...(effect.part===undefined?{}:{part:effect.part})};
    addLog(b,name(u)+' → '+name(target)+' '+w.name);
  }
  if(plan.repairGroup)for(const {id,amount} of plan.repairGroup){
    const target=b.units.find(v=>v.id===id)!;
    target.hp+=amount;
    emit(b,{kind:'heal',target:id,amount,at:target.at,layer:'air'});
    addLog(b,name(u)+' → '+name(target)+' '+w.name+' '+amount);
  }
  if(hitEvent){
    if(['combinedSupport','supportDrone'].includes(u.model))record(b,u,'effectiveSupport',1);
    const v=b.units.find(v=>v.id===hitEvent.id)!;
    if(hitEvent.ammo){v.ammo[hitEvent.ammo]=(v.ammo[hitEvent.ammo]??0)+hitEvent.amount;record(b,u,'supplied',hitEvent.amount);record(b,u,'supply',1);}
    else {v.hp+=hitEvent.amount;record(b,u,'healed',hitEvent.amount);record(b,u,'repair',1);}
    emit(b,{kind:hitEvent.ammo?'supply':'heal',target:v.id,amount:hitEvent.amount,at:plan.aim.at,layer:plan.aim.layer});
    addLog(b,name(u)+' → '+name(v)+' '+w.name+' '+hitEvent.amount);
  }
  if(!plan.reaction&&u.model==='scoutCar'&&u.scoutDistance&&
    (plan.support?.amount||plan.flightBlock||plan.command?.ids.length||plan.barrierGroup?.ids.length||plan.tactic||
      plan.repairGroup?.some(({amount})=>amount>0)||plan.hits.some(h=>h.damage>0&&b.units.some(v=>v.id===h.id&&v.hp>0)))){
    record(b,u,'effectiveMovement',u.scoutDistance);
    delete u.scoutDistance;
  }
  const fortDamage=new Map<string,number>();
  for(const h of plan.hits){
    const usedFort=new Set<string>();
    for(const credit of h.credit??[]){
      if(credit.command){
        const {source:id,target,bonus,damage}=credit.command;
        const source=b.units.find(v=>v.id===id)!;
        if(source.model==='commandCar'){
          if(bonus>0&&!source.commandCredits?.includes(target)){
            (source.commandCredits??=[]).push(target);
            record(b,source,'commandTargets',1);
          }
          record(b,source,'commandBonusDamage',bonus);
          record(b,source,'commandedDamage',damage);
        }
      }
      if(credit.analysis){
        const source=b.units.find(v=>v.id===credit.analysis!.source)!;
        if(credit.analysis.damage&&!source.creditedSupport?.analysis){
          (source.creditedSupport??={}).analysis=true;
          record(b,source,'analysisCount',1);
        }
        record(b,source,'analysisBonus',credit.analysis.bonus);
        record(b,source,'analysedDamage',credit.analysis.damage);
      }
      if(credit.fort){
        const source=b.units.find(v=>v.id===credit.fort!.source);
        if(source){
          if(!usedFort.has(source.id))record(b,source,'fortUses',1);
          usedFort.add(source.id);
          record(b,source,'fortReduction',credit.fort.reduction);
        }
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
    for(const key of h.forts??[])if(actual)fortDamage.set(key,(fortDamage.get(key)??0)+actual);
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
    if(modelFor(v.model).merits?.[2]?.metric==='damageTaken')record(b,v,'damageTaken',actual);
    switch(modelFor(u.model).merits?.[2]?.metric){
      case 'multiEntityDamage': if(plan.hits.filter(hit=>hit.damage>0).length>=2)record(b,u,'multiEntityDamage',actual); break;
      case 'blastCells': if(actual&&h.blastCells)record(b,u,'blastCells',h.blastCells); break;
      case 'longRangeAir': if(h.layer==='air'&&distance(h.at,plan.origin)>=6)record(b,u,'longRangeAir',actual); break;
      case 'selectedDamage': if(!fixedAttack(u,id))record(b,u,'selectedDamage',actual); break;
      case 'largeBlast': if(w.attribute==='blast'&&major(v))record(b,u,'largeBlast',actual); break;
      case 'blastDamage': if(w.attribute==='blast')record(b,u,'blastDamage',actual); break;
      case 'aaReactionDamage': if(h.layer==='air'&&plan.reaction)record(b,u,'aaReactionDamage',actual); break;
      case 'weakenedDamage': if(weakened(v,b.round))record(b,u,'weakenedDamage',actual); break;
      case 'piercingDamage': if((w.pierce??0)>0)record(b,u,'piercingDamage',actual); break;
      case 'airPartBodyDamage': if(Object.keys(h.parts).some(id=>modelFor(v.model).parts?.some(p=>p.id===id&&partLayer(v,p)==='air')))
        record(b,u,'airPartBodyDamage',actual); break;
    }
    for(const [part,damage] of Object.entries(h.parts)){
      const reduction=Math.min(v.parts[part]??0,damage);
      v.parts[part]=(v.parts[part]??0)-reduction;
      if(u.model==='precisionBomber')record(b,u,'partDamage',reduction);
      if(reduction){
        const component=modelFor(v.model).parts!.find(p=>p.id===part)!;
        const layer=component.airCells?.length&&h.layer==='air'?'air':partLayer(v,component);
        emit(b,{kind:'damage',target:v.id,amount:reduction,part,at:h.at,layer,broken:!v.parts[part]});
      }
      if(reduction&&!v.parts[part]&&v.model==='R19'&&(part==='bridge'||part==='barrier')){
        const kind=part==='bridge'?'commands':'barriers';
        for(const ally of b.units)if(ally[kind])delete ally[kind]![v.id];
      }
      if(!v.parts[part])addLog(b,name(v)+' '+modelFor(v.model).parts!.find(p=>p.id===part)!.label+'破壊');
    }
    advanceOmnicron(v);
    if(v.model==='R20'&&!v.parts.adaptation)delete v.omnicronAdaptation;
    advanceGenesionForm(v,b);
    if(tryForcedLanding(b,v)){delete v.turnedInPlace;addLog(b,name(v)+' 強制着地');}
    if(v.hp&&actual&&plan.suppression){
      const percent=plan.suppression===15||v.suppression?.percent===15?15:10;
      v.suppression={percent,through:b.round+Number(b.side===v.side||b.side==='enemy')};
      addLog(b,name(v)+' 牽制 '+percent+'%');
    }
    if(v.hp&&actual){
      const previous=w.status&&v[w.status];
      const extension=(status:Parameters<typeof extensionDesignation>[2])=>
        Number(u.equipment.includes('P30')&&u.equipmentTargets?.P30===extensionDesignation(id,w,status));
      if(w.status==='shellBreak'&&v.model!=='R20'&&v.model!=='R17'&&v.model!=='B01'&&v.model!=='bioJaguar'&&v.model!=='shieldron'&&v.model!=='R19'&&!['airMedulla','bioPillar','cyberWyvern'].includes(v.model)){
        v.shellBreak=Math.max(v.shellBreak??0,(w.effectRounds??3)+extension('shellBreak'));
        if(v.armorBreak){delete v.armorBreak;emit(b,{kind:'status',target:v.id,status:'armorBreak',at:h.at,layer:h.layer,cleared:true});}
      }
      if((w.status==='bound'||w.freeze)&&b.round>(v.bound?.immuneThrough??0)){
        const through=b.round+Number(b.side==='enemy'||v.side===b.side);
        v.bound={source:u.id,through,immuneThrough:through+1,...(w.freeze?{frozen:true}:{})};
        if(w.freeze){
          if(v.chill){delete v.chill;emit(b,{kind:'status',target:v.id,status:'chill',at:h.at,layer:h.layer,cleared:true});}
          if(u.model==='coolingCar')record(b,u,'effectiveChillFreeze',1);
          emit(b,{kind:'status',target:v.id,status:'freeze',at:h.at,layer:h.layer});
        }
      }
      if(w.status==='armorBreak'&&!v.shellBreak&&v.model!=='facility'&&modelFor(v.model).group!=='怪獣')
        v.armorBreak=Math.max(v.armorBreak??0,(w.effectRounds??3)+extension('armorBreak'));
      if(w.suppressionRounds&&canSuppressRecovery(v)){
        const remaining=w.suppressionRounds+extension('regenerationSuppressed');
        if((v.regenerationSuppressed??0)<remaining){
          v.regenerationSuppressed=remaining;
          if(u.model==='specialEngineer')record(b,u,'effectiveDisruption',1);
          emit(b,{kind:'status',target:v.id,status:'regenerationSuppressed',at:h.at,layer:h.layer});
        }
      }
      if(w.status==='burn'){
        const remaining=3+extension('burn');
        if((v.burn?.remaining??0)<remaining)v.burn={source:u.id,remaining};
      }
      if(w.status==='chill'&&!(v.bound?.frozen&&v.bound.through>=b.round)){
        const through=b.round+(w.effectRounds??2)-1+Number(b.side==='enemy'||v.side==='player')+extension('chill');
        if((v.chill?.through??0)<through){
          v.chill={source:u.id,through};
          if(u.model==='coolingCar'){record(b,u,'effectiveChill',1);record(b,u,'effectiveChillFreeze',1);}
        }
      }
      if(usesFusionElectronics(v)||modelFor(v.model).group==='ロボット'||v.side==='player'&&v.model!=='facility'&&!isInfantry(v.model)){
        if(w.electronicEffect==='stop'&&(!centerOnlyStop||cellsOf(v).some(c=>c.layer===h.layer&&same(c.at,plan.aim.at)))&&applyElectronicStop(b,v)){
          if(['jamDrone','emJamCar'].includes(u.model))record(b,u,'effectiveDisruption',1);
          const reduced=v.electronicStop?.reduced;
          emit(b,{kind:'status',target:v.id,status:reduced?'reducedStop':'electronicStop',at:h.at,layer:h.layer});
          addLog(b,name(v)+(reduced?' 電子停止軽減':' 電子停止'));
        }
        if(w.electronicEffect==='disruption'){
          const through=b.round+Number(b.side==='enemy')+(w.effectRounds??2)-1;
          if(u.model==='emJamCar'&&through>(v.disruptionThrough??0))record(b,u,'effectiveDisruption',1);
          v.disruptionThrough=Math.max(v.disruptionThrough??0,through);
          emit(b,{kind:'status',target:v.id,status:'disruption',at:h.at,layer:h.layer});
          addLog(b,name(v)+' 電磁障害');
        }
      }
      if(w.attribute){
        if(b.side==='player'&&u.side==='player'&&!w.indirect)recordGenesionDamage(v,w.attribute,actual);
        adaptOmnicron(b,v,w.attribute);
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
      if(u.model==='bindCar'&&w.status==='bound'&&v.bound?.source===u.id&&!v.bound.frozen&&v.bound!==previous)
        record(b,u,'effectiveBind',1);
      if(w.status&&!(w.freeze&&w.status==='bound')&&v[w.status]!==previous)emit(b,{kind:'status',target:v.id,status:w.status,at:h.at,layer:h.layer});
    }
  }
  const warned=b.warning&&b.units.find(v=>v.id===b.warning?.source);
  if(warned&&b.warning&&!canArm(b,warned,b.warning.weapon,true)){
    warned.cooldown[b.warning.weapon]=b.round+(weaponFor(warned.model,b.warning.weapon).cooldown??0);
    delete b.warning;
    addLog(b,'予告攻撃を中断');
  }
  for(const [key,damage] of fortDamage){
    const fort=b.fortifications?.[key];
    if(!fort)continue;
    const durability=fortificationDurability(fort);
    const hp=Math.max(0,durability.hp-damage);
    const tile=key.split(',').map(n=>Number(n)+1).join(',');
    if(hp){fort.hp=hp;addLog(b,'構築陣地 '+tile+' HP '+hp+'/'+durability.maxHp);}
    else {delete b.fortifications![key];addLog(b,'構築陣地 '+tile+' 破壊');}
  }
}
