import { expect,it } from 'vitest';
import { models } from '../../src/games/monster-wars/catalog';
import { battleSprite,portrait } from '../../apps/monster-wars/art';

it('provides a drawable sprite in every facing for player and enemy combat models',()=>{
  for(const id of Object.keys(models)){
    // Facilities have separate object art. The escort truck has a tactical marker.
    if(id==='facility'||id==='transport')continue;
    expect(portrait(id),id).toMatch(/^data:image\//);
    for(const direction of [0,1,2,3] as const)
      expect(battleSprite(id,direction)?.sprite.src,id).toMatch(/^data:image\//);
  }
});

it.each(['assault','machineGun','engineer','rocket','lightHeli','kaijuTank','K27'])
('reflects the west-facing artwork and anchors for %s',id=>{
  for(const [east,west] of [[1,2],[0,3]] as const){
    const original=battleSprite(id,east)!, reflected=battleSprite(id,west)!;
    expect(reflected.key).not.toBe(original.key);
    expect(reflected.sprite.src).toBe(original.sprite.src);
    expect(reflected.sprite.mirrored).toBe(true);
    expect(reflected.sprite.anchor).toEqual([1-original.sprite.anchor[0],original.sprite.anchor[1]]);
  }
});
