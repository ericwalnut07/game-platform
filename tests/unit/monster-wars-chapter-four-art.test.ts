import { describe, expect, it } from 'vitest';
import { battleSprite, portrait } from '../../apps/monster-wars/art';
import { chapterFourModelArt } from '../../apps/monster-wars/chapter-four-art';

describe('第四章の画像登録', () => {
  it('第四章の27モデルに4方向とポートレートがある', () => {
    const models = [...chapterFourModelArt, ['R11','R11'], ['R12','R12']] as const;
    expect(models).toHaveLength(27);
    expect(new Set(models.map(([, key]) => key)).size).toBe(27);
    for (const [name, key] of models) {
      const directions = [[0,'NE'], [1,'SE'], [2,'SW'], [3,'NW']] as const;
      for (const [direction, suffix] of directions) {
        const image = battleSprite(name, direction);
        expect(image?.key).toBe(key + '-' + suffix);
        expect(image?.sprite.src).toMatch(/^data:image\/webp;base64,/);
        expect(battleSprite(key, direction)).toEqual(image);
      }
      expect(portrait(name)).toBe(battleSprite(name, 1)?.sprite.src);
    }
  });
});
