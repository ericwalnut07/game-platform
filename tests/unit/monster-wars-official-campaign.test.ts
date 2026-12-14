import { describe,expect,it } from 'vitest';
import { campaignMissionIds,campaignProgress,canSortieOfficial,firstClearRewardNames,officialStageUnlocked,reconcileOfficialOwnership } from '../../src/games/monster-wars/official-campaign';
import { encyclopediaEntries,finishSortie,recordEnemy,startSortie,summarizeRecords } from '../../src/games/monster-wars/official-records';

describe('official campaign rules',()=>{
  it('unlocks the next Normal stage and the same-number Hard stage, with a separate implementation gate',()=>{
    expect(officialStageUnlocked({},'normal','M01')).toBe(true);
    expect(officialStageUnlocked({},'normal','M02')).toBe(false);
    expect(officialStageUnlocked({},'hard','M01')).toBe(false);
    const wins={'normal:M01':1,'normal:M03':1};
    expect(officialStageUnlocked(wins,'normal','M02')).toBe(true);
    expect(officialStageUnlocked(wins,'normal','M03')).toBe(false);
    expect(officialStageUnlocked(wins,'hard','M01')).toBe(true);
    expect(officialStageUnlocked(wins,'hard','M02')).toBe(false);
    expect(officialStageUnlocked(wins,'hard','M03')).toBe(true);
    expect(canSortieOfficial(wins,'normal','M02',new Set())).toBe(false);
    expect(canSortieOfficial(wins,'normal','M02',new Set(['normal:M02']))).toBe(true);
  });

  it('requires all forty Normal wins for any Inferno stage and tracks difficulty totals independently',()=>{
    const all=(difficulty:string)=>Object.fromEntries(campaignMissionIds.map(id=>[difficulty+':'+id,1]));
    const mixed=Object.fromEntries(campaignMissionIds.map((id,index)=>[(index%2?'normal':'hard')+':'+id,2]));
    expect(campaignProgress(mixed)).toEqual({story:20,total:40,byDifficulty:{normal:20,hard:20,inferno:0}});
    expect(officialStageUnlocked(all('normal'),'hard','M40')).toBe(true);
    expect(officialStageUnlocked(all('hard'),'inferno','M01')).toBe(false);
    const complete=all('normal');
    expect(campaignMissionIds.every(id=>officialStageUnlocked(complete,'inferno',id))).toBe(true);
    delete complete['normal:M20'];
    expect(campaignMissionIds.some(id=>officialStageUnlocked(complete,'inferno',id))).toBe(false);
  });

  it('adds ownership from actual wins while preserving existing assets and EXP',()=>{
    const original={open:['P16'],wins:{'normal:M01':1},xp:50,merits:{}};
    const next=reconcileOfficialOwnership(original);
    expect(next.open).toContain('P16');
    expect(next.open).toContain('W45');
    expect(next.open).toContain('W04');
    expect(next.open).not.toContain('P04');
    expect(next.xp).toBe(50);
    expect(next.merits).toBe(original.merits);
    expect(reconcileOfficialOwnership(next)).toBe(next);
    expect(firstClearRewardNames('hard','M03',()=>undefined)).toContain('特殊作戦歩兵');
  });

  it('deduplicates enemies across reloads and keeps discoveries on defeat',()=>{
    const records=startSortie({},10,{difficulty:'normal',mission:'M02',deployed:4});
    expect(startSortie(records,10,{difficulty:'normal',mission:'M02',deployed:4})).toBe(records);
    const seen=recordEnemy(records,10,'enemy-1','K01',false);
    const killed=recordEnemy(seen,10,'enemy-1','K01',true);
    expect(recordEnemy(JSON.parse(JSON.stringify(killed)),10,'enemy-1','K01',true)).toEqual(killed);
    const lost=finishSortie(killed,10,{outcome:'defeat',rounds:[4],survivors:0,firstReward:false});
    expect(summarizeRecords(lost)).toMatchObject({totalDefeats:1,defeatedTypes:1,winRate:0});
  });

  it('requires both M40 stages and keeps speed and survival records independent',()=>{
    const start={difficulty:'normal',mission:'M40',deployed:4} as const;
    const records=startSortie({},10,start);
    expect(finishSortie(records,10,{outcome:'victory',rounds:[4],survivors:3,firstReward:true})).toBe(records);
    const first=finishSortie(records,10,{outcome:'victory',rounds:[4,6],survivors:3,firstReward:true});
    const replay=finishSortie(startSortie(first,11,start),11,{outcome:'victory',rounds:[2,4],survivors:1,firstReward:false});
    expect(summarizeRecords(replay).stages['normal:M40']).toMatchObject({
      fastest:{total:6,rounds:[2,4]},bestSurvival:.75,victories:2,firstReward:true,
    });
  });

  it('removes hidden fields from the encyclopedia projection',()=>{
    expect(encyclopediaEntries([{id:'secret',image:'hidden.webp'}],new Set())).toEqual([{known:false,label:'？'}]);
  });
});
