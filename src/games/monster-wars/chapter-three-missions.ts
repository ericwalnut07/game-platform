import { z } from 'zod';
import source from '../../../docs/monster-wars/chapter-three-maps.json';
import type { Direction, Layer, Mission, Placement, Rectangle } from './types';

type LayerCode = 'g' | 'a';
type Coordinate = [model: string, x: number, y: number];
const integer = z.number().int();
const cell = z.tuple([integer, integer]);
const rectangle = z.tuple([integer, integer, integer, integer]);
const heading = z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]);
const layerCode = z.enum(['g', 'a']);
const coordinate = z.tuple([z.string(), integer, integer]);
const transportPose = z.tuple([integer, integer, heading]);
const mapRecord = z.object({
  m: z.string().regex(/^M(?:1[7-9]|2[0-4])$/),
  n: integer.positive(),
  limit: integer.positive(),
  z: z.array(z.tuple([integer, integer, integer, integer, z.enum(['g', 'a', 'both'])])).nonempty(),
  t: z.partialRecord(z.enum(['plain', 'road', 'forest', 'rubble', 'mountain', 'water', 'building', 'defensive_position', 'fort']), z.array(rectangle)),
  e: z.array(z.tuple([z.string(), integer, integer, heading, layerCode])),
  w: z.array(z.object({r: integer, k: z.string(), x: integer, y: integer, d: heading, l: layerCode, pri: z.boolean(), alt: z.array(cell)})),
  targets: z.array(coordinate).optional(),
  minGround: integer.nonnegative().optional(),
  minAir: integer.nonnegative().optional(),
  transport: z.object({
    start: transportPose, route: z.array(transportPose), exit: rectangle,
    hp: integer, def: integer, mov: integer, priority: z.array(coordinate), spawnMinDistance: integer,
  }).optional(),
});
type MapRecord = z.infer<typeof mapRecord>;

const names = ['未知の機械兵団', '鋼鉄の防衛線', '電子戦区域', '補給路を守れ',
  '制空権奪還', '機械軍団の中枢', '二重の脅威', '巨大機動兵器'];

const layer = (code: LayerCode): Layer => code === 'a' ? 'air' : 'ground';
const modelId = (id:string) => id==='MUC'?'K30':id==='BLG'?'K31':id;
const pose = ([model, x, y, facing]: [...Coordinate, Direction, LayerCode], id: string): Placement =>
  ({model:modelId(model), at: [x, y], facing, id});

type MissionData = Pick<Mission, 'name' | 'number' | 'size' | 'limit' | 'zone' | 'terrain' |
  'deployment' | 'enemies' | 'waves' | 'defeatTargets'>;
type ChapterThreeMap = {data: MissionData} & (
  {goal: 'clear' | 'boss'} | {goal: 'escort'; transport: NonNullable<MapRecord['transport']>}
);

// Authored maps are kept out of the playable registry until their models and objectives are supported.
export const chapterThreeMaps = Object.fromEntries(z.array(mapRecord).parse(source).map(map => {
  const number = Number(map.m.slice(1));
  const zones = map.z.map(([left, top, right, bottom, code]) => ({
    area: [left, top, right, bottom] satisfies Rectangle, ...(code === 'both' ? {} : {layer: layer(code)}),
  }));
  const {fort, ...terrain} = map.t;
  const enemies = map.e.map((entry, index) => {
    const enemy = pose(entry, 'E' + (index + 1));
    return map.transport?.priority.some(([model, x, y]) =>
      entry[0] === model && entry[1] === x && entry[2] === y) ? {...enemy, priority: true} : enemy;
  });
  const ids = map.targets?.map(([model, x, y]) => {
    const enemy = enemies.find(v => v.model === modelId(model) && v.at[0] === x && v.at[1] === y);
    if (!enemy) throw new Error(map.m + ' invalid objective position');
    return enemy.id;
  });
  const [first, ...rest] = ids ?? [];
  if (map.targets && (!first || new Set([first, ...rest]).size !== 1 + rest.length)) throw new Error(map.m + ' invalid objectives');
  const goal = map.transport ? 'escort' : first ? 'boss' : 'clear';
  const data: MissionData = {
    name: names[number - 17]!, number, size: map.n, limit: map.limit, zone: zones[0]!.area,
    terrain: {...terrain, ...(fort ? {defensive_position: fort} : {})},
    deployment: {zones, minGround: map.minGround ?? 0, minAir: map.minAir ?? 0},
    enemies,
    waves: map.w.map(({k, x, y, d, l, r, alt, pri}, index) => ({
      ...pose([k, x, y, d, l], 'R' + (index + 1)), round: r, alternatives: alt,
      required: goal === 'clear', ...(pri ? {priority: true} : {}),
    })),
    ...(first ? {defeatTargets: [first, ...rest]} : {}),
  };
  const converted: ChapterThreeMap = map.transport ? {data, goal: 'escort', transport: map.transport}
    : {data, goal: first ? 'boss' : 'clear'};
  return [map.m, converted];
})) as Partial<Record<string, ChapterThreeMap>>;
