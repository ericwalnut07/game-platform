import { expect, it } from 'vitest';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { createBattle, unit } from '../../src/games/monster-wars/battle-state';
import { act, command, enemyAction, type Action } from '../../src/games/monster-wars/battle';
import { directCampaign } from '../../src/games/monster-wars/campaign';

function fixture(){
  const b=createBattle(directCampaign('M02','normal'),'M02','normal',true);
  b.terrain.fill('plain');
  return b;
}

it('halves repair to fixed facilities in the five defense missions and records actual healing',()=>{
  for(const mission of ['M02','M06','M08','M12','M31','M01'])for(const difficulty of ['normal','hard','inferno'] as const){
    const battle={...fixture(),mission,difficulty};
    const repair=unit({id:'repair',model:'repair',at:[4,4],facing:0},'player',1,100);
    const facility=unit({id:'fac',model:'facility',at:[4,3],facing:0},'player',1,100);
    const tank=unit({id:'tank',model:'tank',at:[3,4],facing:0},'player',1,100);
    facility.hp-=150;
    tank.hp-=150;
    battle.units=[repair,facility,tank];
    const normal=planAttack(battle,repair,'repair',{at:tank.at,layer:'ground'})!;
    const target={at:facility.at,layer:'ground'} as const;
    const plan=planAttack(battle,repair,'repair',target)!;
    expect(plan.support?.amount).toBe(mission==='M01'?normal.support!.amount:Math.floor(normal.support!.amount/2));
    facility.hp=facility.maxHp-3;
    const capped=planAttack(battle,repair,'repair',target)!;
    expect(capped.support?.amount).toBe(3);
    resolveAttack(battle,repair,'repair',capped);
    expect(facility.hp).toBe(facility.maxHp);
    expect(battle.stats.repair?.healed).toBe(3);
  }
});

it('uses armored enemies for direct attacks, move attacks, advances, and viable defense',()=>{
  const battle=fixture();
  battle.side='enemy';
  const armor=unit({id:'armor',model:'K03',at:[5,5],facing:0},'enemy',1,100);
  armor.main=armor.move=true;
  const tank=unit({id:'tank',model:'apc',at:[5,4],facing:2},'player',1,100);
  battle.units=[armor,tank];
  expect(enemyAction(battle).type).toBe('attack');
  tank.at=[5,2];
  expect(enemyAction(battle)).toMatchObject({type:'move',pose:{at:[5,3]}});
  tank.at=[5,0];
  expect(enemyAction(battle).type).toBe('move');
  armor.move=false;
  expect(enemyAction(battle).type).toBe('guard');
  tank.at=[5,4];
  armor.hp=140;
  const threats=[[4,5,1],[6,5,3],[5,6,0]] as const;
  battle.units.push(...threats.map(([x,y,facing],index)=>unit({id:'threat'+index,model:index===0?'tank':'apc',at:[x,y],facing},'player',1,100)));
  expect(enemyAction(battle).type).toBe('guard');
});

it('completes two M02 rounds through legal enemy actions on every difficulty',()=>{
  for(const difficulty of ['normal','hard','inferno'] as const){
    let b=createBattle(directCampaign('M02',difficulty),'M02',difficulty,true);
    const events:Action[]=[];
    for(let step=0;step<160&&b.round<3&&!b.result;step++){
      const action=b.side==='player'?{type:'end'} as const:enemyAction(b);
      const next=act(b,command(b,action));
      expect(next).not.toBeNull();
      events.push(action);
      b=next!;
    }
    expect(b.round).toBe(3);
    expect(events.some(action=>action.type==='move')).toBe(true);
  }
});
