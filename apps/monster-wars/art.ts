import infantryBoard from './art/infantry-board.webp?inline';
import infantryBook from './art/infantry-book.webp?inline';
import tankBook from './art/tank-book.webp?inline';
import helicopterBoard from './art/helicopter-board.webp?inline';
import helicopterBook from './art/helicopter-book.webp?inline';
import gardonBook from './art/K06-book.webp?inline';
import balgandBook from './art/K21-book.webp?inline';
import { screenFacing, screenY } from './projection';
import chapterThreeArt from './art/chapter-three.json';
import { chapterFourModelArt } from './chapter-four-art';
import { chapterFiveModelArt, genesionArtAspects } from './chapter-five-art';
import { models } from '../../src/games/monster-wars/catalog';
import type { Direction, GenesionForm } from '../../src/games/monster-wars/types';

type Sprite = {
  src:string;
  aspect:number;
  width:number;
  anchor:readonly [number,number];
  elevation?:number;
  mirrored?:boolean;
};
type ModelArt = {
  battle?:Sprite;
  facings?:Partial<Record<ReturnType<typeof screenFacing>,Sprite>>;
  portrait:string;
};

const bundle=import.meta.glob<string>('./art/formal/*.webp',{eager:true,query:'?inline',import:'default'});
const file=(name:string)=>bundle['./art/formal/'+name+'.webp']!;
const sprite=(name:string,aspect:number,width:number,anchor:Sprite['anchor'],elevation=0):Sprite=>
  ({src:file(name),aspect,width,anchor,elevation});
const model=(id:string,aspect:number,width:number,anchor:Sprite['anchor'],elevation=0):ModelArt=>
  ({battle:sprite(id,aspect,width,anchor,elevation),portrait:file(id)});

const units:Partial<Record<string,ModelArt>>={
  R11:{portrait:file('R11-SE'),facings:{
    SE:sprite('R11-SE',1,1.65,[.50,.62],.75),NE:sprite('R11-NE',1,1.65,[.50,.62],.75),
    SW:sprite('R11-SW',1,1.65,[.50,.62],.75),NW:sprite('R11-NW',1,1.65,[.50,.62],.75),
  }},
  R12:{portrait:file('R12-SE'),facings:{
    SE:sprite('R12-SE',1,2.55,[.50,.78]),NE:sprite('R12-NE',1,2.55,[.50,.78]),
    SW:sprite('R12-SW',1,2.55,[.50,.78]),NW:sprite('R12-NW',1,2.55,[.50,.78]),
  }},
  infantry:{battle:{src:infantryBoard,aspect:160/153,width:1.31,anchor:[.50,.78]},portrait:infantryBook},
  tank:{portrait:tankBook,facings:{NE:sprite('tank-NE',220/186,1.56,[0.48, 0.75]),SE:sprite('tank-SE',220/203,1.56,[0.48, 0.73]),SW:sprite('tank-SW',220/206,1.56,[0.52, 0.73]),NW:sprite('tank-NW',220/186,1.56,[0.52, 0.76])}},
  helicopter:{battle:{src:helicopterBoard,aspect:192/123,width:1.90,anchor:[.53,.60],elevation:.75},portrait:helicopterBook},
  K06:{portrait:gardonBook,facings:{NE:sprite('K06-NE',264/194,2.09,[0.53, 0.76]),SE:sprite('K06-SE',264/245,2.09,[0.52, 0.75]),SW:sprite('K06-SW',264/222,2.09,[0.46, 0.75]),NW:sprite('K06-NW',264/176,2.09,[0.44, 0.75])}},
  K21:{portrait:balgandBook,facings:{NE:sprite('K21-NE',370/380,3.3,[0.64, 0.81]),SE:sprite('K21-SE',376/380,3.3,[0.56, 0.83]),SW:sprite('K21-SW',379/380,3.3,[0.45, 0.83]),NW:sprite('K21-NW',380/369,3.3,[0.39, 0.84])}},
  apc:model('apc',352/324,1.35,[0.5,0.75]),
  heavy:{...model('heavy',352/313,2.12,[0.5,0.75]),facings:{NE:sprite('heavy-NE',256/210,2.12,[.50,.75]),SE:sprite('heavy-SE',256/228,2.12,[.50,.75]),SW:sprite('heavy-SW',256/222,2.12,[.50,.75]),NW:sprite('heavy-NW',256/212,2.12,[.50,.75])}},
  aa:model('aa',350/352,1.35,[0.5,0.76]),
  lightArt:model('lightArt',352/344,1.45,[0.5,0.74]),
  heavyArt:model('heavyArt',352/291,2,[0.5,0.73]),
  repair:model('repair',352/294,1.4,[0.5,0.78]),
  supply:model('supply',352/269,1.4,[0.5,0.75]),
  sniper:model('sniper',351/352,1.18,[0.5,0.77]),
  K01:model('K01',352/326,1.22,[0.5,0.78]),
  K03:model('K03',352/254,1.45,[0.5,0.77]),
  K04:model('K04',352/242,1.63,[0.5,0.62],0.75),
  K11:{...model('K11',352/267,2.6,[0.5,0.77]),facings:{NE:sprite('K11-NE',300/241,2.6,[0.54, 0.75]),SE:sprite('K11-SE',300/232,2.6,[0.52, 0.75]),SW:sprite('K11-SW',300/226,2.6,[0.46, 0.77]),NW:sprite('K11-NW',300/218,2.6,[0.45, 0.76])}},
};

const directionalModel=(id:string,seAspect:number,neAspect:number,width:number,elevation:number):ModelArt=>{
  const anchor:Sprite['anchor']=[.50,elevation ? .62 : .78];
  return {portrait:file(id+'-SE'),facings:{
    SE:sprite(id+'-SE',seAspect,width,anchor,elevation),NE:sprite(id+'-NE',neAspect,width,anchor,elevation),
    SW:sprite(id+'-SW',seAspect,width,anchor,elevation),NW:sprite(id+'-NW',neAspect,width,anchor,elevation),
  }};
};

const directionalBundle=import.meta.glob<string>('./art/directional/*.webp',{eager:true,query:'?inline',import:'default'});
const directionalFile=(id:string)=>directionalBundle['./art/directional/'+id+'.webp']!;
const modelArtKeys=new Map<string,string>();
for(const [name,id,stem,seAspect,neAspect,width] of [
  ['バルフレア','K28','K28',488/357,488/373,2.55],
  ['レジェル','K29','regel',300/257,294/229,2.25],
] as const){
  const facings:ModelArt['facings']={};
  for(const direction of ['SE','NE','SW','NW'] as const){
    const east=direction==='SE'||direction==='SW'?'SE':'NE';
    const src=directionalFile(stem+'-'+direction);
    facings[direction]={src:src??directionalFile(stem+'-'+east),
      aspect:east==='SE'?seAspect:neAspect,width,anchor:[.5,.78]};
  }
  units[id]={portrait:directionalFile(stem+'-SE'),facings};
  modelArtKeys.set(name,id);
}
// Model IDs and geometry for registered two-view assets.
for(const [id,stem,width,elevation,se,ne] of [
  ['assault','assault',1.35,0,[280/266,.504,.745],[272/291,.457,.740]],
  ['machineGun','machineGun',1.35,0,[270/279,.486,.794],[290/269,.433,.776]],
  ['engineer','engineer',1.35,0,[274/280,.508,.822],[295/290,.502,.771]],
  ['rocket','rocket',1.35,0,[277/281,.503,.804],[288/282,.482,.789]],
  ['lightHeli','lightHeli',1.90,.75,[256/176,.58,.621],[246/155,.573,.459]],
  ['kaijuTank','kaijuTank',2.12,0,[360/334,.52,.792],[340/299,.515,.757]],
  ['K27','velza',1.45,0,[330/309,.50,.78],[330/234,.50,.78]],
  ['transport','transport',2.12,0,[360/275,.48,.78],[329/277,.52,.78]],
] as const){
  const view=(direction:'SE'|'NE',mirrored=false):Sprite=>{
    const [aspect,x,y]=direction==='SE'?se:ne;
    return {src:directionalFile(stem+'-'+direction),aspect,width,elevation,anchor:[mirrored?1-x:x,y],mirrored};
  };
  units[id]={portrait:directionalFile(stem+'-SE'),facings:{SE:view('SE'),NE:view('NE'),SW:view('SE',true),NW:view('NE',true)}};
}
for(const [id,art] of Object.entries(chapterThreeArt)){
  const key='ch3-'+id;
  const elevation=art.air ? .75 : 0;
  const anchor:Sprite['anchor']=[.5,art.air ? .61 : .78];
  const facings:ModelArt['facings']={};
  for(const direction of ['SE','NE','SW','NW'] as const){
    const east=direction==='NE'||direction==='NW'?'NE':'SE';
    const dimensions=(Object.hasOwn(art.facings,east)?art.facings[east as keyof typeof art.facings]:art.facings.SE);
    if(!dimensions)continue;
    const direct=sprite(key+'-'+direction,dimensions[0]!/dimensions[1]!,art.width,anchor,elevation);
    if(direct.src){facings[direction]=direct;continue;}
    const opposite=direction==='NW'?'NE':direction==='SW'?'SE':undefined;
    if(opposite&&facings[opposite]?.src)facings[direction]={...facings[opposite],mirrored:true};
  }
  units[key]={portrait:file(key+'-SE'),facings};
  modelArtKeys.set(art.name,key);
  if(art.enemy&&!units[id])modelArtKeys.set(id,key);
}
const additionalArt=[
  ['重装歩兵','heavy-infantry',480/439,480/439,1.35,0],
  ['重ミサイル兵','heavy-missile-infantry',480/439,480/439,1.35,0],
  ['重装甲車','heavy-armored-car',480/320,480/320,1.6,0],
  ['長距離自走砲','long-range-artillery',480/320,480/320,2.25,0],
  ['短距離対空車','short-range-aa',480/320,480/320,1.5,0],
  ['長距離対空車','ch3-long-range-aa',480/439,480/439,2,0],
  ['指揮車','command-car',480/320,480/320,1.6,0],
  ['標準戦闘機','standard-fighter',480/320,480/320,1.9,.75],
  ['対怪獣攻撃ヘリ','anti-kaiju-helicopter',480/320,480/320,1.9,.75],
  ['軽爆撃機','light-bomber',480/320,480/320,1.9,.75],
  ['精密爆撃機','precision-bomber',480/320,480/320,2.15,.75],
  ['スカイラ','K14',480/320,480/320,1.85,.75],
  ['ヴァルウィング','K15',480/320,480/320,2.55,.75],
  ['エアロス','K16',480/320,480/320,2.55,.75],
  ['ゼルガノス','K22',640/427,640/427,3.45,0],
  ['グランシェル','K10',480/320,480/320,2.55,0],
  ['フロゼル','K08',480/320,480/320,1.85,0],
  ['デストロン','K13',480/414,480/414,2.55,0],
  ['リジェノス','K12',480/320,480/320,2.55,0],
] as const;
for(const [name,id,seAspect,neAspect,width,elevation] of [...chapterFourModelArt,...chapterFiveModelArt,...additionalArt]){
  units[id]=directionalModel(id,seAspect,neAspect,width,elevation);
  modelArtKeys.set(name,id);
}
modelArtKeys.set('ジェネシオン','B04');
for(const [form,[seAspect,neAspect]] of Object.entries(genesionArtAspects)){
  const id='B04-'+form;
  units[id]=directionalModel(id,seAspect,neAspect,4.65,0);
}

function modelArtKey(id:string,form:GenesionForm='bio-dominant'){
  const key=modelArtKeys.get(models[id]?.name??id)??id;
  return key==='B04'?'B04-'+form:key;
}

export type DisplayTerrain='plain'|'road'|'forest'|'rubble'|'building'|'mountain'|'water'|'defensive_position';
export const groundArt:Record<DisplayTerrain,string>={
  plain:'plain',road:'road',forest:'forest',rubble:'rubble',building:'plain',mountain:'mountain',water:'water',defensive_position:'plain',
};
export const objectArt:Partial<Record<DisplayTerrain|'facility',Sprite>>={
  forest:sprite('object_forest',250/256,1.62,[0.5,0.78]),
  mountain:sprite('object_mountain',256/196,1.54,[0.5,0.76]),
  defensive_position:sprite('object_defensive_position',256/187,1.5,[0.5,0.73]),
  building:sprite('object_building',256/223,1.46,[0.5,0.79]),
  facility:sprite('object_defense_facility',256/238,2.46,[0.5,0.78]),
};

export const portrait=(id:string)=>units[modelArtKey(id)]?.portrait??directionalFile(id+'-SE');
type ScreenFacing=ReturnType<typeof screenFacing>;
type ImagePoint=readonly [number,number];

const checked=new Set<string>();
export function watchSprite(key:string,sprite:Sprite){
  if(checked.has(key))return;
  checked.add(key);
  const image=new Image();
  image.src=sprite.src;
  void image.decode().then(()=>document.documentElement.classList.add('art-ready-'+key),()=>{});
}

export function battleSprite(id:string,facing:Direction,form?:GenesionForm,orientStatic=false){
  const key=modelArtKey(id,form),art=units[key],direction=screenFacing(facing);
  const alternates:Record<ScreenFacing,readonly ScreenFacing[]>={NE:['NW','SE','SW'],SE:['SW','NE','NW'],SW:['SE','NW','NE'],NW:['NE','SW','SE']};
  const selected=orientStatic?[direction,...alternates[direction]].find(d=>art?.facings?.[d]?.src):direction;
  const variant=selected===undefined?undefined:art?.facings?.[selected];
  if(variant?.src){
    const source=(Object.entries(art?.facings??{}).find(([,view])=>view.src===variant.src&&!view.mirrored)?.[0]??selected??direction) as ScreenFacing;
    const registered=variant.mirrored?selected:source;
    const west=(d:ScreenFacing|undefined)=>d==='SW'||d==='NW';
    return {key:key+'-'+registered,sprite:variant,artDirection:source,
      mirrored:orientStatic&&west(direction)!==west(registered)};
  }
  return art?.battle?{key:id,sprite:art.battle,artDirection:'SE' as const,
    mirrored:orientStatic&&(direction==='SW'||direction==='NW')}:undefined;
}

// Normalized positions on the four complete K21 drawings, independent of hit cells.
export const bossPartArt:Record<ScreenFacing,Record<string,ImagePoint>>={
  NE:{head:[.87,.12],chest:[.82,.38],armL:[.40,.32],armR:[.87,.48],legL:[.53,.67],legR:[.75,.79],shell:[.57,.42]},
  SE:{head:[.73,.23],chest:[.64,.45],armL:[.88,.55],armR:[.32,.54],legL:[.75,.80],legR:[.34,.88],shell:[.39,.29]},
  SW:{head:[.26,.20],chest:[.35,.41],armL:[.66,.56],armR:[.10,.54],legL:[.69,.88],legR:[.21,.80],shell:[.62,.27]},
  NW:{head:[.25,.12],chest:[.21,.30],armL:[.14,.49],armR:[.70,.41],legL:[.24,.83],legR:[.60,.77],shell:[.46,.41]},
};

export const groundArtDrop=2*screenY*.20;
export const artDrop=(elevation=0)=>elevation?0:groundArtDrop;

export function installArt(){
  const rule=(id:string,{src,aspect,width,anchor,elevation=0,mirrored=false}:Sprite)=>
    '.art-'+id+'{--art-width:'+width+';--art-aspect:'+aspect+';--anchor-x:'+(anchor[0]*100)+'%;--anchor-y:'+(anchor[1]*100)+'%;--lift:'+elevation+';--art-drop:'+artDrop(elevation)+';--art-scale-x:'+(mirrored?-1:1)+';background-image:url("'+src+'")}.art-ready-'+id+' .glyph-'+id+'{display:none}';
  const styles=document.createElement('style');
  styles.textContent=[
    ...Object.values(groundArt).filter((name,i,all)=>i===all.indexOf(name)).map(name=>'.ground-'+name+'::before{background-image:url("'+file('terrain_'+name)+'")}'),
    ...Object.entries(objectArt).map(([id,art])=>rule('object-'+id,art)),
    ...Object.entries(units).flatMap(([id,art])=>art?[
      ...(art.battle?[rule(id,art.battle)]:[]),
      ...Object.entries(art.facings??{}).map(([direction,sprite])=>rule(id+'-'+direction,sprite)),
    ]:[]),
  ].join('\n');
  document.head.append(styles);
}
