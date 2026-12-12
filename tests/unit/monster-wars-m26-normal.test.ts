import {describe,expect,it} from 'vitest';
import {effectiveDefense} from '../../src/games/monster-wars/attack';
import {campaignBalanceVersionFor,campaignBossScale,campaignEnemyStats} from '../../src/games/monster-wars/campaign-balance';
import {battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {decode,encode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

describe('M26 Normal Fortrex balance, revision 13',()=>{
  it('scales body and attack after growth, not parts or any map/spawn data',()=>{
    const mission='M26',difficulty='normal';
    const b=createBattle(directCampaign(mission,difficulty),mission,difficulty,true);
    const layout=threeMission(mission,difficulty,2);
    expect(b.campaignBalance).toBe(13);
    expect(battleMission(b)).toEqual(layout);
    expect(battleMission(b).limit).toBe(22);
    const [lv,scale]=battleEnemyGrowth(layout,difficulty);
    const baseline=layout.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true)));
    const boss=baseline.find(u=>u.id==='M26-N-E01')!;
    const hp=Math.floor(boss.maxHp*0.8),atk=Math.floor(boss.atk*0.8);
    expect(b.units.filter(u=>u.side==='enemy')).toEqual(baseline.map(u=>u.id===boss.id?{...u,hp,maxHp:hp,atk}:u));
    const tuned=b.units.find(u=>u.id===boss.id)!;
    const broken={...tuned,shellBreak:1,parts:{...tuned.parts,armor:0}};
    expect(effectiveDefense(broken,b)).toBe(effectiveDefense(broken)-2);
    expect(effectiveDefense(tuned,{...b,difficulty:'hard'})).toBe(effectiveDefense(tuned));
    expect(effectiveDefense(tuned,{...b,mission:'M39'})).toBe(effectiveDefense(tuned));
    expect(effectiveDefense({...tuned,id:'M26-N-E99'},b)).toBe(effectiveDefense(tuned));
    for(const d of ['hard','inferno'] as const)
      expect(campaignBalanceVersionFor(mission,d)).not.toBe(13);
    expect(campaignEnemyStats({id:'M26-N-E01',model:'R17'},'normal')).toBeUndefined();
  });

  it('round-trips fresh and active pre-adjustment battles without altering their stats',()=>{
    const scenario={mission:'M26',difficulty:'normal'} as const;
    const c=directCampaign(scenario.mission,scenario.difficulty);
    const fresh=createBattle(c,scenario.mission,scenario.difficulty,true);
    const oldLayout=threeMission(scenario.mission,scenario.difficulty,2);
    const [level,scale]=battleEnemyGrowth(oldLayout,scenario.difficulty);
    const oldUnits=[...oldLayout.enemies.map(p=>unit(p,'enemy',level,campaignBossScale(p,scenario.difficulty,scale,true))),...fresh.units.filter(u=>u.side==='player')];
    const old={...fresh,campaignBalance:2 as const,units:oldUnits};
    const stockLayout=threeMission(scenario.mission,scenario.difficulty,false);
    const stockUnits=[...stockLayout.enemies.map(p=>unit(p,'enemy',level,scale)),...fresh.units.filter(u=>u.side==='player')];
    const {campaignBalance:_version,bossBalance:_bossBalance,...unversioned}=fresh;
    const stock={...unversioned,units:stockUnits};
    for(const b of [fresh,old,stock]){
      const restored=decode(encode({campaign:{...c,nextBattle:2},battle:b},'m26-normal',undefined,scenario),'official',scenario).payload.battle!;
      expect(restored).toEqual(b);
      const boss=restored.units.find(u=>u.id==='M26-N-E01')!;
      expect(effectiveDefense(boss,restored)).toBe(effectiveDefense(boss)-(restored.campaignBalance===13?2:0));
    }
  });
});
