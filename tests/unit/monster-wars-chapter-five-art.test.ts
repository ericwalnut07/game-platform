import { describe, expect, it } from 'vitest';
import { battleSprite, portrait } from '../../apps/monster-wars/art';
import { chapterFiveModelArt, genesionArtAspects } from '../../apps/monster-wars/chapter-five-art';
import type { Direction, GenesionForm } from '../../src/games/monster-wars/types';

const directions = [[0, 'NE'], [1, 'SE'], [2, 'SW'], [3, 'NW']] as const satisfies readonly (readonly [Direction, string])[];

describe('第五章の方向別画像', () => {
  it('各モデルの正式名称から4方向とポートレートを取得できる', () => {
    for (const [name, stem] of chapterFiveModelArt) {
      for (const [facing, suffix] of directions) {
        const art = battleSprite(name, facing);
        expect(art?.key).toBe(stem + '-' + suffix);
        expect(art?.sprite.src).toMatch(/^data:image\/webp;base64,/);
        expect(battleSprite(stem, facing)).toEqual(art);
      }
      expect(portrait(name)).toBe(battleSprite(name, 1)?.sprite.src);
    }
  });

  it('B04の初期表示は生体優勢で、6形態それぞれの画像を取得できる', () => {
    for (const [facing, suffix] of directions) {
      expect(battleSprite('B04', facing)).toEqual(battleSprite('B04', facing, 'bio-dominant'));
      const sources = Object.keys(genesionArtAspects).map(form => {
        const art = battleSprite('B04', facing, form as GenesionForm);
        expect(art?.key).toBe('B04-' + form + '-' + suffix);
        expect(art?.sprite.src).toMatch(/^data:image\/webp;base64,/);
        return art?.sprite.src;
      });
      expect(new Set(sources).size).toBe(6);
    }
    expect(portrait('ジェネシオン')).toBe(battleSprite('B04', 1)?.sprite.src);
  });
});
