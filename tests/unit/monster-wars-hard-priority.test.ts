import {expect,it} from 'vitest';
import {models} from '../../src/games/monster-wars/catalog';
import {hardEnemyStats,hardPriorityMaps,hardPrioritySetup} from '../monster-wars/hard-priority-setup';

it('preserves priority map counts, turn limits and Easy ownership targets',()=>{
  const ids=new Map(Object.entries(models).map(([id,model])=>[model.name,id]));
  for(const [id,level,cost,initial,reinforcements] of [
    ['M04',16,148,18,9],['M08',17,151,17,15],
  ] as const){
    const {report}=hardPrioritySetup(id,ids);
    expect(report).toMatchObject({level,cost,limit:16,initial,reinforcements,expectedOwnership:{model:40,W:22,P:14}});
    const map=hardPriorityMaps.find(map=>map.m===id)!;
    const units=[...map.e,...map.w];
    expect(new Set(units.map(unit=>unit.id)).size).toBe(units.length);
    expect(map.w.every(unit=>unit.alt.length===2)).toBe(true);
  }
});

it('uses accelerated growth and applies 110% to Hard enemy HP and ATK',()=>{
  expect(hardEnemyStats({hp:150,atk:35},16)).toEqual({hp:247,atk:54});
  expect(hardEnemyStats({hp:150,atk:35},17)).toEqual({hp:254,atk:56});
});

it('blocks a mission with unresolved required enemy definitions',()=>{
  const setup=hardPrioritySetup('M04',new Map());
  expect(setup.mission).toBeUndefined();
  expect(setup.report.missingEnemies).toEqual(['ヴェルザ','バルフレア']);
});
