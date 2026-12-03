import { z } from 'zod';
import chapter1 from '../../../docs/monster-wars/hard-maps-chapter-1-draft.json';
import chapter2 from '../../../docs/monster-wars/hard-maps-chapter-2-draft.json';
import chapter3 from '../../../docs/monster-wars/hard-maps-chapter-3-draft.json';
import chapter4 from '../../../docs/monster-wars/hard-maps-chapter-4-draft.json';
import chapter5 from '../../../docs/monster-wars/hard-maps-chapter-5-draft.json';
import { models } from './catalog';
import type { Mission, Placement, Spawn } from './types';

const coordinate = z.number().int().nonnegative();
const cell = z.tuple([coordinate, coordinate]);
const placement = z.object({
  id:z.string(), k:z.string(), l:z.enum(['g','a','b']),
  d:z.union([z.literal(0),z.literal(1),z.literal(2),z.literal(3)]),
  x:coordinate, y:coordinate, pri:z.union([z.boolean(),z.enum(['A','B'])]).optional(),
});
export const battleLayout = z.object({
  m:z.string(),
  n:z.number().int().positive(), limit:z.number().int().positive(),
  win:z.enum(['all','defense','escort','targets','line']),
  targets:z.array(z.string()), lineY:coordinate.optional(),
  e:z.array(placement),
  w:z.array(placement.extend({
    r:z.number().int().positive(), alt:z.tuple([cell,cell]),
    required:z.boolean(), requiredForEarlyWin:z.boolean().optional(),
  })),
});
const chapter = z.object({status:z.literal('adopted-static-checked-not-core-verified'),maps:z.array(battleLayout)});
export type HardStage = z.infer<typeof battleLayout>;

export const hardStages:ReadonlyMap<string,HardStage> = new Map(
  [chapter1,chapter2,chapter3,chapter4,chapter5].flatMap(source=>
    chapter.parse(source).maps.map(map=>[map.m,map] as const)),
);

const aliases:Readonly<Record<string,string>> = {
  VEL:'K27', F:'K28', REG:'K29', MUC:'K30', BLG:'K31',
  V:'ヴァルネック', C:'クリスタルガ', S:'スパイノス', A:'エアメデュラ',
  SH:'シールドロン', W:'サイバーワイバー', BJ:'バイオジャガー',
};

export function resolveHardEnemy(key:string):string|undefined {
  const model=aliases[key]??key;
  return Object.hasOwn(models,model)?model:Object.keys(models).find(id=>models[id]?.name===model);
}

export function composeHardMission(base:Mission, layout:HardStage):Mission {
  if(base.size!==layout.n || layout.win==='escort')throw Error('Unsupported Hard base: '+layout.m);
  function toPlacement(entry:z.infer<typeof placement>):Placement {
    const model=resolveHardEnemy(entry.k);
    if(!model)throw Error(layout.m+' unresolved enemy: '+entry.k);
    const definition=models[model]!;
    const layer=definition.airCells?.length?'b':definition.layer==='air'?'a':'g';
    if(layer!==entry.l)throw Error(layout.m+' unsupported layer for '+entry.id+': '+entry.l);
    return {id:entry.id,model,at:[entry.x,entry.y],facing:entry.d,
      ...(entry.pri ? {priority:true} : {}),
      ...(typeof entry.pri==='string' ? {priorityFacility:entry.pri} : {})};
  }
  const enemies=layout.e.map(toPlacement);
  const waves=layout.w.map((entry):Spawn=>({...toPlacement(entry),
    round:entry.r,alternatives:entry.alt,required:entry.required,
    ...(entry.requiredForEarlyWin===undefined ? {} : {requiredForEarlyWin:entry.requiredForEarlyWin}),
  }));
  const [first,...rest]=layout.targets;
  if(layout.win==='line'&&(!first||layout.lineY===undefined))throw Error('Missing defense line: '+layout.m);
  return {...base,limit:layout.limit,enemies,waves,
    goal:layout.win==='all'?'clear':layout.win==='defense'?'defend':'boss',
    briefing:layout.win==='all'?'R'+layout.limit+'までに必須増援を含む敵を全滅':base.briefing,
    ...(first ? {defeatTargets:[first,...rest]} : {}),
    ...(layout.lineY!==undefined&&first ? {defenseLine:{target:first,southFromY:layout.lineY}} : {}),
  };
}
