import { expect, it } from 'vitest';
import { directCampaign, directMission, directPendingEnemies, freshCampaign, level, sortieError } from '../../src/games/monster-wars/campaign';
import { act, command, enemyAction } from '../../src/games/monster-wars/battle';
import { createBattle } from '../../src/games/monster-wars/battle-state';
import { ceiling } from '../../src/games/monster-wars/missions';
import { officialRewards } from '../../src/games/monster-wars/official-unlocks';
import { decode, encode } from '../../src/games/monster-wars/save';

it.each([['normal',21,163],['hard',40,220],['inferno',60,280]] as const)(
  'uses M40 %s progression assets and recommended levels and prepares its direct sortie',(difficulty,lv,cost)=>{
    const mission='M40';
    const normal=freshCampaign('official');
    normal.wins={'normal:M01':1,'normal:M02':1};
    const initial=structuredClone(normal);
    const c=directCampaign(mission,difficulty);
    expect(Object.values(c.levels).map(level).every(value=>value===lv)).toBe(true);
    expect(ceiling(directMission(mission,difficulty)!,difficulty)).toBe(cost);
    expect(c.merits).toEqual({});
    expect(c.wins).toEqual({});
    const firstClear=officialRewards(difficulty,40);
    expect(c.open.some(id=>firstClear.includes(id))).toBe(false);
    expect(c.open).toEqual(expect.arrayContaining(officialRewards(difficulty,39)));
    expect(sortieError(normal,mission,difficulty)).toBe('前のミッションをクリアしてください');
    expect(directPendingEnemies(mission,difficulty)).toEqual([]);
    expect(createBattle(c,mission,difficulty,true)).toMatchObject({mission,stage:1,difficulty});
    expect(normal).toEqual(initial);
  },
);

it('directly deploys a locked supported variant and isolates its save from normal progress',()=>{
  const scenario={mission:'M02',difficulty:'hard'} as const;
  const c=directCampaign(scenario.mission,scenario.difficulty);
  expect(()=>createBattle(c,scenario.mission,scenario.difficulty)).toThrow();
  expect(sortieError(c,scenario.mission,scenario.difficulty,true)).toBe('');
  const b=createBattle(c,scenario.mission,scenario.difficulty,true);
  const save=encode({campaign:{...c,nextBattle:2},battle:b},'trial',undefined,scenario);
  expect(decode(JSON.parse(JSON.stringify(save)),'official',scenario)).toEqual(save);
  expect(()=>decode(save,'official')).toThrow();
  expect(()=>decode(save,'official',{...scenario,difficulty:'normal'})).toThrow();
  const regular=encode({campaign:freshCampaign('official')},'regular');
  expect(decode(regular,'official')).toEqual(regular);
  expect(()=>decode(regular,'official',scenario)).toThrow();
  expect(()=>createBattle(c,'M41','hard',true)).toThrow('未実装');
  expect(()=>createBattle({...c,roster:[{model:'tank',weapons:['W01'],equipment:[]}]},scenario.mission,'hard',true)).toThrow();
});


it('advances a Normal direct sortie into the Genesion stage and resumes it from its own save',()=>{
  const scenario={mission:'M40',difficulty:'normal'} as const;
  const c=directCampaign(scenario.mission,scenario.difficulty);
  const started=createBattle(c,scenario.mission,scenario.difficulty,true);
  const first=directMission(scenario.mission,scenario.difficulty)!;
  // Start at the end of the first-stage victory turn, with required waves already defeated.
  started.units=started.units.filter(u=>u.side==='player').slice(0,1);
  started.spawned=first.waves.map(w=>w.id);
  started.side='enemy';
  const second=act(started,command(started,{type:'end'}))!;
  expect(second).toMatchObject({mission:'M40',stage:2,round:1,side:'player'});
  expect(second.units.filter(u=>u.side==='enemy').map(u=>u.model)).toEqual(['B04']);
  const saved=encode({campaign:{...c,nextBattle:2},battle:second},'direct-m40',undefined,scenario);
  const resumed=decode(saved,'official',scenario).payload.battle!;
  const enemyTurn=act(resumed,command(resumed,{type:'end'}))!;
  const action=enemyAction(enemyTurn);
  expect(action.type).not.toBe('end');
  expect(act(enemyTurn,command(enemyTurn,action))).not.toBeNull();
});


it.each(['normal','hard','inferno'] as const)('isolates both M40 stage-only modes on %s',difficulty=>{
  const c=directCampaign('M40',difficulty);
  const first={mission:'M40',difficulty,stage:1} as const;
  const second={...first,stage:2} as const;
  let battle=createBattle(c,'M40',difficulty,true,1);
  const waves=directMission('M40',difficulty,1)!.waves;
  battle.units=battle.units.filter(u=>u.side==='player');
  battle.spawned=waves.map(w=>w.id);battle.side='enemy';
  battle=act(battle,command(battle,{type:'end'}))!;
  expect(battle).toMatchObject({stage:1,trialStage:1,result:'win'});
  const end=createBattle(c,'M40',difficulty,true,2);
  expect(end).toMatchObject({stage:2,trialStage:2,round:1,side:'player',spawned:[],stats:{}});
  expect(end.units.filter(u=>u.side==='enemy').map(u=>u.model)).toEqual(['B04']);
  for(const u of end.units.filter(u=>u.side==='player')){
    expect(u.hp).toBe(u.maxHp);
    expect(u.ammo).toEqual(u.capacity);
    expect(u).toMatchObject({move:true,main:true,cooldown:{}});
  }
  expect(end.warning).toBeUndefined();
  const save=encode({campaign:{...c,nextBattle:2},battle:end},'boss-only',undefined,second);
  expect(decode(save,'official',second).payload.battle).toEqual(end);
  expect(()=>decode(save,'official',first)).toThrow();
  expect(()=>decode(save,'official')).toThrow();
  expect(()=>createBattle(c,'M02',difficulty,true,2)).toThrow();
});
