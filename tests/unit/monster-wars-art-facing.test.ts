import { expect, test } from 'vitest';
import { actionArtworkFacing, artworkFacings, ArtworkFacingMemory } from '../../apps/monster-wars/art-facing';
import { battleSprite } from '../../apps/monster-wars/art';
import { timeline } from '../../apps/monster-wars/vfx/timeline';
import { trial, trials } from '../../apps/monster-wars/vfx/trial';
import { unit, type BattleEvent } from '../../src/games/monster-wars/battle-state';

const battle=()=>trial(trials[0]!).before;
const move:BattleEvent={kind:'move',entity:'p',from:[4,4],to:[4,7],facing:0};
const attack:BattleEvent={kind:'attack',source:'p',weapon:'gun',origin:[4,7],aim:[2,7],
  area:[[2,7]],layer:'ground',sourceLayer:'ground',strikes:1,reaction:false};

test('each local group faces the closest living opposing unit, independently of tactical orientation',()=>{
  const board=[
    unit({id:'p',at:[4,4],model:'infantry',facing:0},'player',1,100),
    unit({id:'p2',at:[9,8],model:'infantry',facing:0},'player',1,100),
    unit({id:'e',at:[6,4],model:'K01',facing:0},'enemy',1,100),
    unit({id:'e2',at:[9,6],model:'K01',facing:0},'enemy',1,100),
  ];
  const snapshot=structuredClone(board);
  expect([...artworkFacings(board)]).toEqual([['p',1],['p2',0],['e',3],['e2',2]]);
  expect(board).toEqual(snapshot);
  board[2]!.hp=0;
  expect(artworkFacings(board).has('e')).toBe(false);
  expect(artworkFacings(board.slice(0,1)).get('p')).toBe(0);
});

test('action direction wins over proximity, and only the latest voluntary action is remembered within the round',()=>{
  const b={...battle(),units:[unit({id:'p',at:[4,4],model:'infantry',facing:0},'player',1,100),
    unit({id:'e',at:[8,4],model:'K01',facing:0},'enemy',1,100)]};
  const memory=new ArtworkFacingMemory();
  const moved={...b,revision:b.revision+1,events:[move]};
  const fired={...moved,revision:moved.revision+1,events:[attack]};
  const waited={...fired,revision:fired.revision+1,events:[]};
  const newRound={...waited,round:waited.round+1,revision:waited.revision+1};
  expect(memory.forBattle(b).get('p')).toBe(1);
  memory.advance(b,moved);
  expect(memory.forBattle(moved).get('p')).toBe(2);
  memory.advance(moved,fired);
  expect(memory.forBattle(fired).get('p')).toBe(3);
  memory.advance(fired,waited);
  expect(memory.forBattle(waited).get('p')).toBe(3);
  memory.advance(waited,newRound);
  expect(memory.forBattle(newRound).get('p')).toBe(1);
  expect(actionArtworkFacing({...move,forced:true},1)).toBeUndefined();
  expect(actionArtworkFacing({...move,to:move.from,facing:3},1)).toBe(3);
  expect(actionArtworkFacing({...attack,aim:attack.origin},1)).toBe(1);
  expect(b.units[0]!.facing).toBe(0);
});

test('directional sprites use the correct drawing and single-view art mirrors without affecting inspection mode',()=>{
  expect(battleSprite('tank',3,undefined,true)).toMatchObject({key:'tank-NW',mirrored:false});
  expect(battleSprite('infantry',3,undefined,true)).toMatchObject({key:'infantry',mirrored:true});
  expect(battleSprite('infantry',3)).toMatchObject({key:'infantry',mirrored:false});
  expect(battleSprite('infantry',1,undefined,true)?.mirrored).toBe(false);
});

test('the attack animation turns an actor before the shot, without changing its battle pose',()=>{
  const before=battle(),source=before.units[0]!;
  const event={...attack,source:source.id,weapon:source.weapons[0]!};
  const after={...before,events:[event]};
  const snapshot=structuredClone(before);
  const clip=timeline(before,after,'normal',new Map([[source.id,1]]));
  expect(clip.artTurns?.[0]).toMatchObject({unit:{id:source.id},facing:3,start:0});
  expect(before).toEqual(snapshot);
});
