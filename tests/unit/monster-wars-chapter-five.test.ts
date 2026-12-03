import { expect, it } from 'vitest';
import { officialUnlocks, unlockedOfficialContent } from '../../src/games/monster-wars/official-unlocks';
import { missions } from '../../src/games/monster-wars/missions';
import { freshCampaign } from '../../src/games/monster-wars/campaign';
import { createBattle } from '../../src/games/monster-wars/battle-state';
import { act, command, enemyAction } from '../../src/games/monster-wars/battle';

it('covers the adopted 150 unlocks and uses only the matching difficulty victory', () => {
  expect(new Set(officialUnlocks.map(row=>row[0])).size).toBe(150);
  expect(['easy','normal','hard','hardest','inferno'].map(d=>officialUnlocks.filter(row=>row[2]===d).length))
    .toEqual([76,32,23,19,0]);
  expect(officialUnlocks.filter(row=>row[3]===0)).toHaveLength(9);
  expect(officialUnlocks.find(row=>row[0]==='W08')).toEqual(['W08','W','hard',32]);
  expect(unlockedOfficialContent({'easy:M10':1})).not.toContain('W50');
  expect(unlockedOfficialContent({'normal:M10':1})).toContain('W50');
  expect(unlockedOfficialContent({'normal:M10':8})).toEqual(unlockedOfficialContent({'normal:M10':1}));
});

it('ends a boss move at the first crossing of the defense line', () => {
  missions.testM37={...missions.MVP03!,size:30,zone:[2,27,12,29],terrain:{},waves:[],
    enemies:[{id:'boss',model:'K21',at:[16,23],facing:2}],defeatTargets:['boss'],
    defenseLine:{target:'boss',southFromY:26}};
  try {
    const battle=createBattle(freshCampaign(),'testM37','normal');
    battle.side='enemy';
    const boss=battle.units.find(u=>u.id==='boss')!;
    boss.move=true;
    expect(enemyAction(battle)).toMatchObject({type:'move',id:'boss',pose:{at:[16,24]}});
    const next=act(battle,command(battle,{type:'move',id:'boss',pose:{at:[16,25],facing:2}}));
    expect(next).toMatchObject({result:'loss',reason:'防衛ライン突破'});
    expect(next?.units.find(u=>u.id==='boss')?.at).toEqual([16,24]);
  } finally {
    delete missions.testM37;
  }
});
