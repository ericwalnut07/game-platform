import { expect, it } from 'vitest';
import { canEnemyAppear, enemyDebuts, validateEnemyEncounter } from '../../src/games/monster-wars/enemy-debuts';

it('has fifty unique debut records in the adopted difficulty distribution', () => {
  expect(new Set(enemyDebuts.map(row => row[0])).size).toBe(50);
  expect(['easy','normal','hard','hardest','inferno'].map(difficulty => [
    enemyDebuts.filter(row => row[1] === difficulty && !row[3]).length,
    enemyDebuts.filter(row => row[1] === difficulty && row[3]).length,
  ])).toEqual([[28,6],[4,1],[6,2],[2,1],[0,0]]);
});

it('requires both the minimum difficulty and mission', () => {
  expect(canEnemyAppear('R16','normal',40)).toBe(false);
  expect(canEnemyAppear('R16','inferno',28)).toBe(false);
  expect(canEnemyAppear('R16','hard',29)).toBe(true);
  expect(canEnemyAppear('R16','inferno',29)).toBe(true);
  expect(canEnemyAppear('R10','easy',20)).toBe(false);
  expect(canEnemyAppear('R10','easy',21)).toBe(true);
});

it('reports invalid initial, reinforcement, generation and objective references', () => {
  expect(validateEnemyEncounter('easy',28,{
    initial:[{id:'boss',model:'R19'}],
    waves:[{id:'boss',model:'R16'}],
    generated:['unknown'],
    targets:['absent'],
  })).toEqual([
    'Enemy unavailable: boss (R19)',
    'Duplicate enemy entity: boss',
    'Enemy unavailable: boss (R16)',
    'Generated enemy unavailable: unknown',
    'Missing objective: absent',
  ]);
});
