import { expect, it } from 'vitest';
import { adoptedMaps, threeMission } from '../../src/games/monster-wars/three-difficulty-maps';
import { threeDifficulties, isThreeDifficulty, officialCost, officialEnemyLevel, officialExp, officialRecommended } from '../../src/games/monster-wars/three-difficulty';
import { officialUnlocks, officialRewards, resolveOfficialReward, unlockedOfficialContent } from '../../src/games/monster-wars/official-unlocks';
import { officialStageUnlocked, campaignMissionIds } from '../../src/games/monster-wars/official-campaign';
import { cellsOf, inside } from '../../src/games/monster-wars/grid';
import { available, directCampaign, freshCampaign, sortieError } from '../../src/games/monster-wars/campaign';
import { createBattle } from '../../src/games/monster-wars/battle-state';
import { encode, decode } from '../../src/games/monster-wars/save';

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
