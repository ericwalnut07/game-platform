import { ceiling, missionTerrain } from '../../src/games/monster-wars/missions';
import { expect, it } from 'vitest';
import { adoptedMaps, threeMission } from '../../src/games/monster-wars/three-difficulty-maps';
import { threeDifficulties, isThreeDifficulty, officialCost, officialEnemyLevel, officialExp, officialRecommended } from '../../src/games/monster-wars/three-difficulty';
import { officialUnlocks, officialRewards, resolveOfficialReward, unlockedOfficialContent } from '../../src/games/monster-wars/official-unlocks';
import { officialStageUnlocked, campaignMissionIds } from '../../src/games/monster-wars/official-campaign';
import { cellsInZone, cellsOf, deploymentPositions, inside } from '../../src/games/monster-wars/grid';
import { available, directCampaign, freshCampaign, rosterCost, rosterEntryReady, rosterLayers, sortieError, validEntry } from '../../src/games/monster-wars/campaign';
import { applyElectronicStop, createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { encode, decode } from '../../src/games/monster-wars/save';
import { effectiveAffinity, planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { act, enemyAction } from '../../src/games/monster-wars/battle';

it('validates identities, placements, objectives, waves and counts across the 123 adopted battlefields',()=>{
  const identities=new Set<string>(), errors:string[]=[];
  let fixed=0, waves=0, alternatives=0;
  const perDifficulty={normal:0,hard:0,inferno:0};
  for(const map of adoptedMaps){
    const d=map.difficulty.toLowerCase();
    if(!isThreeDifficulty(d))throw Error(d);
    const key=d+':'+map.m;
    expect(identities.has(key)).toBe(false);
    identities.add(key);
    const m=threeMission(map.m,d);
    const ids=new Set([...m.enemies,...m.waves].map(p=>p.id));
    if(ids.size!==m.enemies.length+m.waves.length)errors.push(key+' duplicate');
    if(m.defeatTargets?.some(id=>!ids.has(id)))errors.push(key+' objective');
    const occupied=new Set<string>();
    for(const p of m.enemies)for(const c of cellsOf({...p,hp:1})){
      const cellKey=c.layer+':'+c.at;
      if(!inside(c.at,m.size)||occupied.has(cellKey))errors.push(key+' initial '+p.id);
      occupied.add(cellKey);
    }
    for(const p of m.waves){
      if(!p.trigger||p.round<1||p.trigger.latest>m.limit||p.trigger.earliest>p.trigger.latest)
        errors.push(key+' wave '+p.id);
      for(const at of [p.at,...p.alternatives])
        if(cellsOf({...p,at,hp:1}).some(c=>!inside(c.at,m.size)))errors.push(key+' candidate '+p.id);
    }
    const waveSlots=map.waves.flatMap(w=>w.slots);
    if(new Set(waveSlots).size!==m.waves.length||waveSlots.length!==m.waves.length)errors.push(key+' wave slots');
    const count=m.enemies.length+m.waves.length;
    fixed+=count;perDifficulty[d]+=count;waves+=map.waves.length;
    alternatives+=m.waves.reduce((n,w)=>n+w.alternatives.length,0);
  }
  expect(errors).toEqual([]);
  expect(identities.size).toBe(123);
  expect(perDifficulty).toEqual({normal:751,hard:970,inferno:1058});
  expect([fixed,waves,alternatives]).toEqual([2779,226,2028]);
});

it('uses the new progression, growth and 150 uniquely resolved rewards',()=>{
  const wins=Object.fromEntries(campaignMissionIds.map(id=>['hard:'+id,1]));
  expect(officialStageUnlocked({},'normal','M01')).toBe(true);
  expect(officialStageUnlocked({},'hard','M01')).toBe(false);
  expect(officialStageUnlocked({'normal:M12':1},'hard','M12')).toBe(true);
  expect(officialStageUnlocked(wins,'inferno','M01')).toBe(true);
  delete wins['hard:M40'];
  expect(officialStageUnlocked(wins,'inferno','M40')).toBe(false);
  const rewards=officialUnlocks.map(([id,kind])=>resolveOfficialReward(id,kind));
  expect(rewards).not.toContain(undefined);
  expect(new Set(rewards).size).toBe(150);
  expect(officialRewards('normal',0)).toHaveLength(9);
  expect(officialRewards('hard',16)).toContain('W25');
  expect(officialRewards('hard',27)).toContain('W24');
  expect(officialRewards('hard',11)).toContain('W39');
  expect(unlockedOfficialContent(Object.fromEntries(campaignMissionIds.map(id=>['normal:'+id,1])))).toHaveLength(76);
  expect(threeDifficulties.map(d=>[officialRecommended(40,d),officialEnemyLevel(40,d),officialCost(40,d),officialExp(40,d,true),officialExp(40,d,false)])).toEqual([
    [21,10,163,4050,1215],[31,15,193,5500,2200],[50,25,250,24600,14760],
  ]);
});

it('loads a new official save without accepting the former official content version',()=>{
  const c=freshCampaign('official');
  expect(available(c,'M01','normal')).toBe(true);
  const battle=createBattle(c,'M01','normal');
  const encoded=encode({campaign:{...c,nextBattle:2},battle},'v2');
  expect(decode(encoded,'official')).toEqual(encoded);
  expect(()=>decode({...encoded,contentVersion:1},'official')).toThrow();
  expect(sortieError(directCampaign('M20','inferno'),'M20','inferno',true)).toContain('護衛判定');
});

it('opens Inferno M40 and preserves Resist Striker adaptations across a save',()=>{
  const c=directCampaign('M40','inferno');
  expect(sortieError(c,'M40','inferno',true)).toBe('');
  const battle=createBattle(c,'M40','inferno',true);
  const striker=battle.units.find(u=>u.model==='resistStriker')!;
  expect(striker).toBeDefined();
  striker.resistAdaptations=[{attribute:'cold',until:3},{attribute:'blast',until:3}];
  expect(effectiveAffinity(battle,striker,'cold')).toBe(100);
  const direct={mission:'M40',difficulty:'inferno'} as const;
  const saved=decode(encode({campaign:{...c,nextBattle:2},battle},'v2',undefined,direct),'official',direct);
  expect(saved.payload.battle?.units.find(u=>u.id===striker.id)?.resistAdaptations).toEqual(striker.resistAdaptations);
  expect(applyElectronicStop(battle,striker)).toBe(true);
  expect(striker.resistAdaptations).toBeUndefined();
  expect(effectiveAffinity(battle,striker,'cold')).toBe(125);
});


it('shares the direct-attack and reaction cooldown for the Resist Striker missile',()=>{
  const battle=createBattle(directCampaign('M40','inferno'),'M40','inferno',true);
  const striker=unit({id:'rs',model:'resistStriker',at:[4,4],facing:0},'enemy',1,100);
  const target=unit({id:'air',model:'helicopter',at:[4,1],facing:2},'player',1,100);
  battle.units=[striker,target];
  const aim={at:target.at,layer:'air'} as const;
  const weapon='resistStrikerMissile';
  const reaction=planAttack(battle,striker,weapon,aim,{reaction:true});
  expect(reaction?.hits.map(hit=>hit.id)).toEqual(['air']);
  resolveAttack(battle,striker,weapon,reaction!);
  expect(striker.cooldown[weapon]).toBe(battle.round+2);
  expect(planAttack(battle,striker,weapon,aim)).toBeNull();
});

it('opens M04, M07 and M08 on all three difficulties with the chapter-one enemies connected',()=>{
  for(const difficulty of threeDifficulties)for(const mission of ['M04','M07','M08']){
    const campaign=directCampaign(mission,difficulty);
    expect(sortieError(campaign,mission,difficulty,true),difficulty+':'+mission).toBe('');
    const battle=createBattle(campaign,mission,difficulty,true);
    expect(battle.units.some(u=>u.model==='K28')).toBe(true);
  }
});

it('prioritizes Balflare splash and applies the four Regel regeneration cases once at enemy turn start',()=>{
  const battle=createBattle(directCampaign('M07','normal'),'M07','normal',true);
  const balflare=unit({id:'flare',model:'K28',at:[4,4],facing:0},'enemy',1,100);
  const tank=unit({id:'tank',model:'tank',at:[4,2],facing:2},'player',1,100);
  const infantry=unit({id:'infantry',model:'infantry',at:[5,3],facing:2},'player',1,100);
  battle.terrain.fill('plain');
  const attackBoard={...battle,side:'enemy' as const,units:[balflare,tank,infantry]};
  balflare.main=true;
  expect(enemyAction(attackBoard)).toMatchObject({type:'attack',weapon:'balflareFlame'});
  for(const [burn,suppression,expected] of [[0,0,33],[3,0,16],[0,2,8],[3,2,4]] as const){
    const regel=unit({id:'regen',model:'K29',at:[6,5],facing:0},'enemy',1,100);
    regel.hp=300;
    if(burn)regel.burn={source:tank.id,remaining:burn};
    if(suppression)regel.regenerationSuppressed=suppression;
    const state={...battle,units:[regel,tank]};
    const next=act(state,{battleId:state.id,revision:state.revision,action:{type:'end'}});
    expect(next?.units.find(u=>u.id===regel.id)?.hp).toBe(300+expected);
    expect(act(next!,{battleId:state.id,revision:state.revision,action:{type:'end'}})).toBeNull();
  }
});

it('builds legal defaults for all 12 missions with layer minima',()=>{
  for(const difficulty of threeDifficulties)for(const id of ['M05','M10','M14','M34']){
    const label=id+' '+difficulty;
    const campaign=directCampaign(id,difficulty);
    const mission=threeMission(id,difficulty);
    const {air,ground}=rosterLayers(campaign.roster);
    expect(air,label).toBeGreaterThanOrEqual(mission.deployment!.minAir);
    expect(ground,label).toBeGreaterThanOrEqual(mission.deployment!.minGround);
    expect(campaign.roster.every(entry=>validEntry(campaign,entry)&&rosterEntryReady(entry)),label).toBe(true);
    expect(rosterCost(campaign.roster,'official'),label).toBeLessThanOrEqual(ceiling(mission,difficulty));
    const positions=deploymentPositions({
      size:mission.size,terrain:missionTerrain(mission),units:mission.enemies.map(enemy=>({...enemy,hp:1})),
    },mission,campaign.roster.map(entry=>entry.model));
    expect(positions,label).toHaveLength(campaign.roster.length);
    for(const {pose} of positions??[])
      expect(mission.deployment!.zones.some(zone=>cellsInZone(pose,zone.area)),label).toBe(true);
    const gate=sortieError(campaign,id,difficulty,true);
    if(id==='M05'){
      expect(gate,label).toBe('');
      expect(createBattle(campaign,id,difficulty,true).units.filter(unit=>unit.id.startsWith('P')&&unit.side==='player')).toHaveLength(campaign.roster.length);
    }else expect(gate,label).toMatch(/^(|敵の戦闘処理を実装中：.+)$/);
  }
  const normal=directCampaign('M05','normal');
  expect(rosterCost(normal.roster,'official')).toBe(106);
  expect(normal.roster.map(entry=>entry.model)).toEqual(['tank','tank','apc','infantry','infantry','helicopter','helicopter']);
});

it('keeps saved rosters and reports missing layer counts before deployment',()=>{
  const selection={mission:'M05',difficulty:'normal'} as const;
  const campaign={...directCampaign('M05','normal'),roster:freshCampaign('official').roster};
  const saved=decode(encode({campaign},'layer-shortage',undefined,selection),'official',selection);
  expect(sortieError(saved.payload.campaign,'M05','normal',true)).toContain('空中 0/1');
  expect(saved.payload.campaign.roster).toEqual(campaign.roster);
});
