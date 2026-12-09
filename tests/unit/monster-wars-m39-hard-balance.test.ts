import {expect,it} from 'vitest';
import {effectiveDefense} from '../../src/games/monster-wars/attack';
import {campaignBalanceVersionFor,campaignBossScale} from '../../src/games/monster-wars/campaign-balance';
import {battleEnemyGrowth,battleMission,createBattle,unit} from '../../src/games/monster-wars/battle-state';
import {directCampaign} from '../../src/games/monster-wars/campaign';
import {decode,encode} from '../../src/games/monster-wars/save';
import {threeMission} from '../../src/games/monster-wars/three-difficulty-maps';

it('scopes the M39 Hard adjustment to three official bosses in new sorties',()=>{
  const scenario={mission:'M39',difficulty:'hard'} as const;
  const {mission,difficulty}=scenario;
  const c=directCampaign(mission,difficulty);
  const fresh=createBattle(c,mission,difficulty,true);
  const layout=threeMission(mission,difficulty,2);
  expect(fresh.campaignBalance).toBe(15);
  expect(battleMission(fresh)).toEqual(layout);
  const [lv,scale]=battleEnemyGrowth(layout,difficulty);
  const oldEnemies=layout.enemies.map(p=>unit(p,'enemy',lv,campaignBossScale(p,difficulty,scale,true)));
  const tuned=new Map([['M39-H-E01',[0.75,0.7]],['M39-H-E02',[0.65,0.8]],['M39-H-E03',[1-33/100,0.8]]]);
  expect(oldEnemies.filter(u=>tuned.has(u.id))).toHaveLength(3);
  const old={...fresh,campaignBalance:2 as const,units:[...oldEnemies,...fresh.units.filter(u=>u.side==='player')]};
  for(const base of oldEnemies){
    const u=fresh.units.find(v=>v.id===base.id)!;
    const factors=tuned.get(base.id);
    if(factors){
      const hp=Math.floor(base.maxHp*factors[0]!);
      expect(u).toEqual({...base,maxHp:hp,hp,atk:Math.floor(base.atk*factors[1]!)});
      expect(effectiveDefense(u,fresh)).toBe(Math.max(0,effectiveDefense(base)-10));
      expect(effectiveDefense(u,old)).toBe(effectiveDefense(base));
    }else expect(u).toEqual(base);
  }
  for(const battle of [fresh,old]){
    const restored=decode(encode({campaign:{...c,nextBattle:2},battle},'m39-hard',undefined,scenario),'official',scenario).payload.battle;
    expect(restored).toEqual(battle);
  }
  expect(campaignBalanceVersionFor(mission,'normal')).toBe(14);
  expect(campaignBalanceVersionFor(mission,'inferno')).not.toBe(15);
});
