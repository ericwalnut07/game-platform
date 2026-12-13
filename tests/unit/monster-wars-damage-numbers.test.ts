import { expect, test } from 'vitest';
import { damageMark } from '../../apps/monster-wars/damage-numbers';
import type { Battle, BattleEvent } from '../../src/games/monster-wars/battle-state';

test('damage markers use actual HP loss and hit cell for either team and defensible map objects',()=>{
  const victims=[['enemy','K01'],['player','tank'],['player','facility'],['player','transport']] as const;
  for(const [side,model] of victims){
    const target={id:model,at:[4,4],side,model} as Battle['units'][number];
    const event={kind:'damage',target:target.id,amount:36,at:[5,4],layer:'ground'} as Extract<BattleEvent,{amount:number}>;
    expect(damageMark(event,target)).toEqual({target:target.id,at:[5,4],layer:'ground',amount:36});
    expect(damageMark({...event,part:'arm'},target)).toBeUndefined();
    expect(damageMark({...event,cause:'burn'},target)).toBeUndefined();
    expect(damageMark({...event,kind:'heal'},target)).toBeUndefined();
    expect(damageMark({...event,amount:0},target)).toBeUndefined();
  }
});

test('impact cues replace legacy numeric animation and only carry Core HP damage',async()=>{
  const { trial,trials }=await import('../../apps/monster-wars/vfx/trial');
  const { timeline }=await import('../../apps/monster-wars/vfx/timeline');
  const { before,after }=trial(trials.find(x=>x.weapon==='tank')??trials[0]!);
  expect(after).toBeTruthy();
  const cues:import('../../apps/monster-wars/vfx/timeline').DamageCue[]=[];
  const visual=timeline(before,after!,'normal',undefined,cues);
  expect(cues.length).toBeGreaterThan(0);
  expect(cues.every(c=>c.amount>0&&c.start>=0&&c.start<=visual.duration)).toBe(true);
  expect(visual.effects.some(e=>e.kind==='text'&&/^−\d/.test(e.text??''))).toBe(false);
});
