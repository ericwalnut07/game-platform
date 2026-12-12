import { expect, it } from 'vitest';
import { battleSprite, portrait } from '../../apps/monster-wars/art';
import manifest from '../../apps/monster-wars/art/chapter-three.json';
import { models } from '../../src/games/monster-wars/catalog';

it('bundles the approved directional art without mirroring asymmetric models', () => {
  let count = 0;
  for (const [key, row] of Object.entries(manifest)) {
    const id = row.enemy ? key : 'test-chapter-three-ally';
    if (!row.enemy) models[id] = {...models.infantry!, name: row.name};
    try {
      count += Object.keys(row.facings).length;
      const southeast = battleSprite(id, 1)!;
      const northeast = battleSprite(id, 0)!;
      expect(southeast.key).toBe('ch3-' + key + '-SE');
      expect(northeast.key).toBe('ch3-' + key + ('NE' in row.facings ? '-NE' : '-SE'));
      if (key==='long-range-aa') {
        expect(battleSprite(id, 2)?.key).toBe('ch3-long-range-aa-SW');
        expect(battleSprite(id, 3)?.key).toBe('ch3-long-range-aa-NW');
      } else {
        expect(battleSprite(id, 2)).toEqual(southeast);
        expect(battleSprite(id, 3)).toEqual(northeast);
      }
      expect(portrait(id)).toBe(southeast.sprite.src);
      expect(southeast.sprite.src).toMatch(/^data:image\/webp;base64,/);
      expect(northeast.sprite.src).toMatch(/^data:image\/webp;base64,/);
    } finally {
      if (!row.enemy) delete models[id];
    }
  }
  expect(count).toBe(45);
  expect(manifest['support-drone'].facings).not.toHaveProperty('NE');
});
