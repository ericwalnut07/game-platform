import { expect,it } from 'vitest';
import { informationRows, recordMeritMetrics } from '../../apps/monster-wars/information-record';
import { equipment, models, weapons } from '../../src/games/monster-wars/catalog';
import { enemyModels } from '../../src/games/monster-wars/encyclopedia';
import { magazineIds } from '../../src/games/monster-wars/magazines';

it('lists canonical numerical data and all catalog IDs without an unlock requirement',()=>{
  expect(informationRows('allies').map(x=>x.id)).toEqual(Object.keys(models).filter(id=>models[id]!.slots));
  expect(informationRows('enemies').map(x=>x.id)).toEqual([...enemyModels,'facility','transport']);
  expect(informationRows('weapons').map(x=>x.id)).toEqual(Object.keys(weapons));
  expect(informationRows('equipment').map(x=>x.id)).toEqual(Object.keys(equipment));
  expect(informationRows('magazines').map(x=>x.id)).toEqual(magazineIds);
  expect(informationRows('attributes')).toHaveLength(8);
  for(const model of Object.values(models))for(const rule of model.merits??[])expect(recordMeritMetrics[rule.metric]).toBeTruthy();
});
it('shows the official thresholds, condition-specific weapon stats and construction rule',()=>{
  expect(informationRows('merits').find(x=>x.id==='fortEngineer')!.fields[0]?.[1]).toContain('5 → 15 → 29 → 48 → 72');
  expect(informationRows('weapons').find(x=>x.id==='W10')!.fields.some(([key,text])=>key==='モデル別補正'&&String(text).includes('前方・側方'))).toBe(true);
  expect(informationRows('effects').find(x=>x.id==='fortify')!.fields.some(([,text])=>String(text).includes('ATK×7'))).toBe(true);
  expect(informationRows('growth')[0]?.extra).toContain('Lv60');
});
