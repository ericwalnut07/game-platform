import { act, command } from '../../src/games/monster-wars/battle';
import { missionFortyStage } from '../../src/games/monster-wars/mission-forty';
import { readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { available, directCampaign, freshCampaign, missionFortyPendingEnemies, sortieError } from '../../src/games/monster-wars/campaign';
import { createBattle, unit, type Battle } from '../../src/games/monster-wars/battle-state';
import { settleBattle } from '../../src/games/monster-wars/battle-report';
import { models, weapons } from '../../src/games/monster-wars/catalog';
import { missionFor, recommendedLevel } from '../../src/games/monster-wars/missions';
import { modelDirectionKey, officialMissions, validateOfficialContent } from '../../src/games/monster-wars/official-content';
import { officialAssetKeys, officialNewModels } from '../../src/games/monster-wars/official-ids';
import { decode, encode, upgradeSave } from '../../src/games/monster-wars/save';
import { weaponEffects } from '../../apps/monster-wars/vfx/weapons';

describe('official campaign foundation',()=>{
  it('validates ready content and blocks an unfinished release',()=>{
    expect(validateOfficialContent()).toEqual([]);
    expect(validateOfficialContent(officialMissions,true)).toEqual([]);
    const absent=structuredClone([...officialMissions]);
    delete absent[15]!.difficulties.hard;
    expect(validateOfficialContent(absent,true)).toContain('M16 unfinished');
    expect(recommendedLevel(40,'inferno')).toBe(50);
    const definitions=structuredClone([...officialMissions]);
    definitions[0]!.difficulties.normal!.enemies![0]!.at=[-1,0];
    expect(validateOfficialContent(definitions)).toContain('M01 placement');
  });

  it('preserves campaign content and guards entry and reward settlement',()=>{
    const campaign=freshCampaign('official');
    expect(campaign).toMatchObject({xp:0,wins:{},levels:{},favorites:[],edition:'official'});
    expect(missionFor('M01')).toMatchObject({formal:true,number:1});
    expect(missionFor('M01')).not.toEqual(missionFor('MVP01'));
    expect(missionFor('M02')).toMatchObject({formal:true,number:2,goal:'defend'});
    for(const id of ['M02','M03','M16','MVP01'])expect(()=>createBattle(campaign,id,'normal')).toThrow();
    expect(available(campaign,'M01','hard')).toBe(false);
    const battle=createBattle(campaign,'M01','normal');
    const first=settleBattle({...campaign,nextBattle:2},{...battle,result:'win'});
    expect(first.battle.report?.newMissions).toEqual(['M02']);
    expect(settleBattle(first.campaign,first.battle).campaign).toEqual(first.campaign);
    expect(createBattle(first.campaign,'M02','normal').units.some(u=>u.model==='facility')).toBe(true);
    expect(available(first.campaign,'M02','normal')).toBe(true);
    expect(available(first.campaign,'M01','hard')).toBe(true);
    expect(available(first.campaign,'M02','hard')).toBe(false);
  });

  it('round-trips an in-progress official save and rejects cross-edition and corrupted files',()=>{
    const campaign=freshCampaign('official');
    const battle=createBattle(campaign,'M01','normal');
    const official=encode({campaign:{...campaign,nextBattle:2},battle},'official-test');
    const prototype=encode({campaign:freshCampaign()},'prototype-test');
    expect(official).toMatchObject({edition:'official',schemaVersion:1,rulesVersion:1,contentVersion:2});
    expect(upgradeSave(decode(JSON.parse(JSON.stringify(official)),'official'))).toEqual(official.payload);
    expect(()=>decode(prototype,'official')).toThrow();
    expect(()=>decode(official)).toThrow();
    expect(()=>decode({...official,contentVersion:1},'official')).toThrow();
    expect(()=>decode({...official,checksum:'corrupt'},'official')).toThrow();
  });

  it('checks existing art and effect keys against their registries',()=>{
    const knownAssets=new Set([...Object.keys(models),...Object.keys(officialNewModels),...Object.values(officialAssetKeys)]);
    for(const file of readdirSync('apps/monster-wars/art/directional')){
      const match=/^(.+)-(SE|NE|SW|NW)\.webp$/.exec(file);
      expect(match,file).not.toBeNull();
      expect(knownAssets.has(match![1]!),file).toBe(true);
      expect(modelDirectionKey(match![1]!,match![2] as 'SE'|'NE'|'SW'|'NW')+'.webp').toBe(file);
    }
    expect(Object.keys(weaponEffects).filter(id=>!Object.hasOwn(weapons,id))).toEqual([]);
  });
});

it.each([
  ['normal',16,28,5,7,6],
  ['hard',18,28,8,8,2],
  ['inferno',18,32,9,9,3],
] as const)('resolves both adopted M40 stages on %s',(difficulty,firstLimit,secondLimit,initial,reinforcements,waveCount)=>{
  const first=missionFortyStage(difficulty,1);
  const second=missionFortyStage(difficulty,2);
  expect([first.limit,second.limit]).toEqual([firstLimit,secondLimit]);
  expect([first.enemies.length,first.waves.length]).toEqual([initial,reinforcements]);
  expect(new Set(first.waves.map(wave=>wave.trigger?.id)).size).toBe(waveCount);
  expect(first.waves.every(wave=>wave.required)).toBe(true);
  expect(second.enemies.map(enemy=>enemy.model)).toEqual(['B04']);
  expect(second.defeatTargets).toEqual([second.enemies[0]!.id]);
  expect(second.waves).toEqual([]);
  if(difficulty==='normal'){
    const legacy=missionFortyStage(difficulty,1,false);
    expect([legacy.enemies.length,legacy.waves.length,new Set(legacy.waves.map(wave=>wave.trigger?.id)).size]).toEqual([6,6,2]);
    expect(first.waves.some(wave=>wave.id==='M40-1-N-E06'&&wave.round===2)).toBe(true);
  }
});

it('moves M40 survivors into the final stage without settling an intermediate victory',()=>{
  const campaign={...freshCampaign(),nextBattle:2};
  const m=missionFortyStage('normal',1);
  const survivor=unit({id:'P01',model:'tank',at:[2,22],facing:0},'player',1,100);
  survivor.hp=1;
  survivor.ammo={tank:0};
  survivor.capacity={tank:5};
  survivor.shellBreak=3;
  survivor.cooldown={tank:4};
  const lost={...survivor,id:'P02',hp:0};
  const b:Battle={id:1,mission:'M40',stage:1,difficulty:'normal',rules:3,size:m.size,
    terrain:Array(m.size*m.size).fill('plain'),units:[survivor,lost],round:6,side:'enemy',revision:4,
    spawned:m.waves.map(w=>w.id),log:[],stats:{tank:{damage:123}}};
  const next=act(b,command(b,{type:'end'}))!;
  expect(next).toMatchObject({stage:2,round:1,side:'player',size:32,revision:5,stats:b.stats,spawned:[]});
  expect(next.result).toBeUndefined();
  expect(next.units.map(u=>u.id)).toEqual([missionFortyStage('normal',2).enemies[0]!.id,'P01']);
  const carried=next.units[1]!;
  expect(carried).toMatchObject({hp:1+Math.ceil(survivor.maxHp/2),ammo:{tank:3},cooldown:{},move:true,main:true});
  expect(carried.shellBreak).toBeUndefined();
  expect(settleBattle(campaign,next).campaign.receipts).toEqual({});
  expect(act(next,command(b,{type:'end'}))).toBeNull();
  const restored=decode(JSON.parse(JSON.stringify(encode({campaign,battle:next},'m40-stage2')))).payload.battle!;
  expect(restored.units[1]?.hp).toBe(carried.hp);
  const scenario={mission:'M40',difficulty:'normal'} as const;
  const direct={...directCampaign(scenario.mission,scenario.difficulty),nextBattle:2};
  const envelope=encode({campaign:direct,battle:next},'m40-direct-stage2',undefined,scenario);
  expect(decode(envelope,'official',scenario).payload.battle).toMatchObject({stage:2,round:1});
  expect(()=>decode(envelope,'official')).toThrow();

});

it.each([
  ['normal',4050,1215],
  ['hard',8280,3312],
  ['inferno',23670,14202],
] as const)('settles only the final M40 victory once on %s',(difficulty,first,repeat)=>{
  const c=freshCampaign('official');
  for(let i=1;i<=(difficulty==='normal'?39:40);i++)c.wins['normal:M'+String(i).padStart(2,'0')]=1;
  if(difficulty==='inferno')for(let i=1;i<=40;i++)c.wins['hard:M'+String(i).padStart(2,'0')]=1;
  const m=missionFortyStage(difficulty,2);
  const final:Battle={id:1,mission:'M40',stage:2,difficulty,rules:3,size:m.size,
    terrain:Array(m.size*m.size).fill('plain'),units:[],round:1,side:'player',revision:5,
    spawned:[],log:[],stats:{tank:{damage:123}},result:'win'};
  expect(available(c,'M40',difficulty)).toBe(true);
  expect(settleBattle(c,{...final,stage:1}).campaign.receipts).toEqual({});
  expect(settleBattle(c,{...final,result:'loss'}).campaign.receipts).toEqual({});
  const victory=settleBattle(c,final);
  expect(victory.campaign.xp-c.xp).toBe(first);
  expect(victory.campaign.merits.tank?.damage).toBe(123);
  const recovered=decode(JSON.parse(JSON.stringify(encode({campaign:{...victory.campaign,nextBattle:2}},'m40-reward'))),'official').payload.campaign;
  expect(settleBattle(recovered,final).campaign).toBe(recovered);
  const replay=settleBattle(recovered,{...final,id:2});
  expect(replay.campaign.xp-recovered.xp).toBe(repeat);
});

it('keeps M40 progression unlocks separate from an internal direct sortie',()=>{
  const campaign=freshCampaign('official');
  expect(sortieError(campaign,'M40','normal')).toBe('前のミッションをクリアしてください');
  expect(()=>createBattle(campaign,'M40','normal')).toThrow('前のミッションをクリアしてください');
  expect(createBattle(directCampaign('M40','normal'),'M40','normal',true)).toMatchObject({stage:1});
  campaign.wins['normal:M39']=1;
  expect(missionFortyPendingEnemies('normal')).toEqual([]);
  expect(sortieError(campaign,'M40','normal')).toBe('');
  expect(createBattle(campaign,'M40','normal')).toMatchObject({stage:1});
});
