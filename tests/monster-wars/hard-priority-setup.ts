import { modelFor } from '../../src/games/monster-wars/catalog';
import { growth } from '../../src/games/monster-wars/chapter-two-precheck';
import { recommendedLevel } from '../../src/games/monster-wars/missions';
import { officialUnlocks, unlockedOfficialContent } from '../../src/games/monster-wars/official-unlocks';
import type { Cell, Direction, Mission, Rectangle, Terrain } from '../../src/games/monster-wars/types';
import fixture from './hard-priority-maps.json';

type SourcePlacement = {id:string;k:string;l:string;d:number;x:number;y:number;pri?:boolean};
const designNames:Readonly<Record<string,string>>={VEL:'ヴェルザ',F:'バルフレア',REG:'レジェル'};
export const hardEnemyScale=110;
export const hardPriorityMaps=fixture.maps;

export function hardPrioritySetup(id:'M04'|'M08', modelsByName:ReadonlyMap<string,string>) {
  const source=hardPriorityMaps.find(map=>map.m===id)!;
  const number=Number(id.slice(1));
  const level=recommendedLevel(number,'hard');
  const easyHistory=Object.fromEntries(Array.from({length:40},(_,i)=>['easy:M'+String(i+1).padStart(2,'0'),1]));
  const owned=unlockedOfficialContent(easyHistory);
  const ownership=Object.fromEntries((['model','W','P'] as const).map(kind=>[
    kind,owned.filter(id=>kind==='model'?!/^[WP][0-9]+$/.test(id):id.startsWith(kind)).length,
  ]));
  const expectedOwnership=Object.fromEntries((['model','W','P'] as const).map(kind=>[
    kind,officialUnlocks.filter(([,category,difficulty])=>kind===category&&difficulty==='easy').length,
  ]));
  const missing=new Set<string>();
  const placement=(p:SourcePlacement):Mission['enemies'][number]|undefined=>{
    const model=designNames[p.k]?modelsByName.get(designNames[p.k]!):p.k;
    if(!model){ missing.add(designNames[p.k]??p.k);return; }
    try{
      const definition=modelFor(model);
      if(definition.layer!==(p.l==='a'?'air':'ground'))throw Error('layer');
    }catch{missing.add(designNames[p.k]??p.k);return;}
    return {id:p.id,model,at:[p.x,p.y],facing:p.d as Direction,...(p.pri?{priority:true}:{})};
  };
  const enemies=source.e.flatMap(p=>{const e=placement(p);return e?[e]:[];});
  const waves=source.w.flatMap(p=>{
    const e=placement(p);
    return e?[{...e,round:p.r,alternatives:p.alt.map(([x,y])=>[x!,y!] as Cell),required:p.required}]:[];
  });
  const report={id,level,cost:100+3*level,limit:source.limit,initial:source.e.length,reinforcements:source.w.length,
    missingEnemies:[...missing],ownership,expectedOwnership};
  if(missing.size||Object.keys(expectedOwnership).some(kind=>ownership[kind]!==expectedOwnership[kind]))return {report};
  const terrain:Partial<Record<Terrain,Rectangle[]>>={};
  for(const [key,areas] of Object.entries(source.t)){
    if(areas)terrain[key==='fort'?'defensive_position':key as Terrain]=areas.map(([x,y,x2,y2])=>[x!,y!,x2!,y2!]);
  }
  const zone=source.z[0]!;
  const mission:Mission={
    name:id,number,size:source.n,limit:source.limit,zone:[zone[0]!,zone[1]!,zone[2]!,zone[3]!],
    terrain,enemies,waves,goal:source.win==='all'?'clear':'defend',briefing:'',
    ...(source.f?{facilities:[{id:'facility',name:'防衛施設',at:[source.f[0]!,source.f[1]!],hp:800,def:35}]}:{}),
  };
  return {report,mission,owned};
}

export function hardEnemyStats(base:{hp:number;atk:number},level:number) {
  return {hp:growth(base.hp,level,'hp',hardEnemyScale),atk:growth(base.atk,level,'atk',hardEnemyScale)};
}
