import { expect, test } from 'vitest';
import { actionArtworkFacing, artworkFacings, ArtworkFacingMemory, usesBattleFacing } from '../../apps/monster-wars/art-facing';
import { models, weapons, compatible } from '../../src/games/monster-wars/catalog';
import { dirs } from '../../src/games/monster-wars/grid';
import { screenFacing } from '../../apps/monster-wars/projection';
import { battleSprite } from '../../apps/monster-wars/art';
import { timeline } from '../../apps/monster-wars/vfx/timeline';
import { trial, trials } from '../../apps/monster-wars/vfx/trial';
import { act, command } from '../../src/games/monster-wars/battle';
import { directCampaign } from '../../src/games/monster-wars/campaign';
import { createBattle, unit, type BattleEvent } from '../../src/games/monster-wars/battle-state';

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

test('direction-limited allies and enemies use their game pose before, during, and after actions',()=>{
  const heavy=unit({id:'p',at:[4,4],model:'heavy',facing:0},'player',1,100);
  const enemy=unit({id:'e',at:[7,8],model:'K06',facing:1},'enemy',1,100);
  const before={...battle(),units:[heavy,enemy]};
  const driving={...move,to:[4,5] as [number,number]}; // Reversing must not turn the gun around.
  const pivot={...move,from:driving.to,to:driving.to,facing:3 as const};
  const sideShot={...attack,weapon:'heavy',origin:driving.to,aim:[4,7] as [number,number]};
  const after={...before,revision:before.revision+1,units:[{...heavy,at:driving.to,facing:3 as const},enemy],
    events:[driving,pivot,sideShot]};
  const memory=new ArtworkFacingMemory();
  expect([...memory.forBattle(before)]).toEqual([['p',0],['e',1]]);
  expect(timeline(before,after,'normal',memory.forBattle(before)).artTurns?.map(t=>t.facing)).toEqual([3]);
  memory.advance(before,after);
  expect([...memory.forBattle(after)]).toEqual([['p',3],['e',1]]);
  expect(usesBattleFacing({model:'tank',weapons:['W39']})).toBe(true);
});

test('the M20 transport uses its actual escort pose at deployment and throughout an advance',()=>{
  const campaign=directCampaign('M20','normal');
  const before=createBattle(campaign,'M20','normal',true);
  const start=before.units.find(u=>u.model==='transport')!;
  const after=act(before,command(before,{type:'end'}))!;
  const end=after.units.find(u=>u.id===start.id)!;
  const steps=after.events?.filter(e=>e.kind==='move'&&e.entity===start.id)??[];
  expect(steps.length).toBeGreaterThan(0);
  const memory=new ArtworkFacingMemory();
  expect(memory.forBattle(before).get(start.id)).toBe(start.facing);
  for(const e of steps)if(e.kind==='move')expect(actionArtworkFacing(e,start.facing,start)).toBe(e.facing);
  memory.advance(before,after);
  expect(memory.forBattle(after).get(end.id)).toBe(end.facing);
  expect(artworkFacings([{...start,facing:1},{...end,id:'enemy',side:'enemy'}]).get(start.id)).toBe(1);
});

test('all directional models have both axes of artwork',()=>{
  const missing=[];
  for(const [model,m] of Object.entries(models)){
    const available=[...m.weapons,...(m.cost?Object.keys(weapons).filter(id=>compatible(model,id,'official')):[])];
    if(!usesBattleFacing({model,weapons:available}))continue;
    for(const d of dirs){
      const art=battleSprite(model,d,undefined,true);
      const requested=screenFacing(d),source=art?.artDirection;
      const west=(direction:string|undefined)=>direction==='NW'||direction==='SW';
      const north=(direction:string|undefined)=>direction==='NE'||direction==='NW';
      // Directional art can be native, pre-mirrored by its class, or mirrored by the battle renderer.
      const renderedWest=west(source)!==(!!art?.sprite.mirrored!==!!art?.mirrored);
      if(!art?.sprite.src||north(source)!==north(requested)||renderedWest!==west(requested))
        missing.push([model,m.name,requested,art?.key]);
    }
  }
  expect(missing).toEqual([]);
});
