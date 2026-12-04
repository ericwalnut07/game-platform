import { expect, it } from 'vitest';
import { planAttack, resupplyAmount } from '../../src/games/monster-wars/attack';
import { act, command, legalTargets } from '../../src/games/monster-wars/battle';
import { applyElectronicStop, clearIssuedSupport, createBattle, recordDefeat, unit, type Battle } from '../../src/games/monster-wars/battle-state';
import { directCampaign, sortieError } from '../../src/games/monster-wars/campaign';
import { weaponFor } from '../../src/games/monster-wars/catalog';
import { cellsOf } from '../../src/games/monster-wars/grid';
import { decode, encode } from '../../src/games/monster-wars/save';

const scenario={mission:'M39',difficulty:'hard'} as const;
function start(){
  const campaign=directCampaign(scenario.mission,scenario.difficulty);
  campaign.roster=[
    {model:'sniper',weapons:['W48'],equipment:['P27','P40']},
    {model:'commandCar',weapons:['W49'],equipment:['P39','P12']},
    {model:'tank',weapons:[],equipment:[]},
  ];
  expect(sortieError(campaign,scenario.mission,scenario.difficulty,true)).toBe('');
  const battle=createBattle(campaign,scenario.mission,scenario.difficulty,true);
  const sniper=battle.units.find(u=>u.model==='sniper')!;
  const commander=battle.units.find(u=>u.model==='commandCar')!;
  const tank=battle.units.find(u=>u.model==='tank')!;
  const boss=battle.units.find(u=>u.model==='K26')!;
  battle.terrain.fill('plain');
  sniper.at=[5,9];commander.at=[4,9];tank.at=[5,7];boss.at=[5,3];
  battle.units=[sniper,commander,tank,boss];
  return {battle,campaign,sniper,commander,tank,boss};
}
const load=(b:Battle,campaign:ReturnType<typeof directCampaign>)=>
  decode(JSON.parse(JSON.stringify(encode({campaign:{...campaign,nextBattle:2},battle:b},'test',undefined,scenario))),
    'official',scenario).payload.battle!;

it('equips W48 + P27/P40, analyses intact parts only, and preserves part-specific results through save/load',()=>{
  const {battle,campaign,sniper,boss,tank}=start();
  expect(sniper.capacity.W48).toBe(6);
  expect(resupplyAmount(sniper,weaponFor('sniper','W47'),sniper,'W48')).toBe(0);
  const choices=legalTargets(battle,sniper,'W48');
  expect(choices.length).toBeGreaterThan(0);
  expect(choices.every(({target})=>!!target.part)).toBe(true);
  const {target}=choices.find(({target})=>target.layer==='ground'&&
    (planAttack(battle,tank,'tank',target)?.hits.find(h=>h.id===boss.id)?.parts[target.part!]??0)>0)!;
  const beforeStrike=planAttack(battle,tank,'tank',target)!.hits.find(h=>h.id===boss.id)!;
  expect(planAttack(battle,sniper,'W48',{at:target.at,layer:target.layer})).toBeNull();
  const after=act(battle,command(battle,{type:'attack',id:sniper.id,weapon:'W48',target}))!;
  expect(after.units.find(u=>u.id===sniper.id)?.ammo.W48).toBe(5);
  expect(after.units.find(u=>u.id===boss.id)?.analysis?.[sniper.id]).toEqual({bonus:30,part:target.part});
  const loaded=load(after,campaign);
  const savedBoss=loaded.units.find(u=>u.id===boss.id)!;
  const savedSniper=loaded.units.find(u=>u.id===sniper.id)!;
  expect(savedBoss.analysis).toEqual({[sniper.id]:{bonus:30,part:target.part}});
  const afterStrike=planAttack(loaded,loaded.units.find(u=>u.id===tank.id)!,'tank',target)!.hits.find(h=>h.id===boss.id)!;
  expect(afterStrike.damage).toBe(beforeStrike.damage);
  expect(afterStrike.parts[target.part!]).toBeGreaterThan(beforeStrike.parts[target.part!]!);
  savedBoss.parts[target.part!]=0;
  expect(planAttack(loaded,savedSniper,'W48',target)).toBeNull();
  savedSniper.hp=0;
  recordDefeat(loaded,undefined,savedSniper);
  expect(savedBoss.analysis?.[sniper.id]).toBeUndefined();
});

it('keeps only one analysis per issuer but preserves other issuers, including weaker effects',()=>{
  const {battle,sniper,boss,commander}=start();
  const choices=legalTargets(battle,sniper,'W48');
  const first=choices[0]!.target;
  const second=choices.find(({target})=>target.part!==first.part)!.target;
  boss.analysis={[commander.id]:{bonus:20,part:first.part!}};
  const after=act(battle,command(battle,{type:'attack',id:sniper.id,weapon:'W48',target:first}))!;
  const source=after.units.find(u=>u.id===sniper.id)!;
  source.main=true;
  const replaced=act(after,command(after,{type:'attack',id:source.id,weapon:'W48',target:second}))!;
  const target=replaced.units.find(u=>u.id===boss.id)!;
  expect(target.analysis).toEqual({[commander.id]:{bonus:20,part:first.part},[source.id]:{bonus:30,part:second.part}});
  const movedSource=replaced.units.find(u=>u.id===source.id)!;
  expect(applyElectronicStop(replaced,movedSource)).toBe(true);
  expect(target.analysis).toEqual({[commander.id]:{bonus:20,part:first.part}});
});

it('equips W49 + P39, consumes one non-refillable charge, protects directly and clears on successful EMP',()=>{
  const {battle,campaign,commander,tank,boss,sniper}=start();
  const at={at:tank.at,layer:'ground'} as const;
  expect(planAttack(battle,commander,'W49',{at:commander.at,layer:'ground'})).toBeNull();
  expect(commander.capacity.W49).toBe(4);
  const foe=unit({id:'strike',model:'lightArt',at:[5,4],facing:2},'enemy',1,100);
  foe.at=[6,5];foe.weapons.push('tank');
  battle.units=battle.units.filter(u=>u!==boss);
  battle.units.push(foe);
  expect(cellsOf(foe).some(c=>c.at.join()===tank.at.join())).toBe(false);
  const direct=planAttack(battle,foe,'tank',at)!.hits.find(h=>h.id===tank.id)!.damage;
  const indirect=planAttack(battle,foe,'lightArt',at)!.hits.find(h=>h.id===tank.id)!.damage;
  const after=act(battle,command(battle,{type:'attack',id:commander.id,weapon:'W49',target:at}))!;
  const loaded=load(after,campaign);
  const source=loaded.units.find(u=>u.id===commander.id)!;
  const target=loaded.units.find(u=>u.id===tank.id)!;
  const attacker=loaded.units.find(u=>u.id===foe.id)!;
  const helper=loaded.units.find(u=>u.id===sniper.id)!;
  expect(source.ammo.W49).toBe(3);
  expect(resupplyAmount(helper,weaponFor(helper.model,'W47'),source,'W49')).toBe(0);
  expect(target.barriers).toEqual({[source.id]:30});
  source.at=[0,0]; // Range is checked on issue, not on the following attacks.
  expect(planAttack(loaded,attacker,'tank',at)?.hits.find(h=>h.id===tank.id)?.damage).toBeLessThan(direct);
  expect(planAttack(loaded,attacker,'lightArt',at)?.hits.find(h=>h.id===tank.id)?.damage).toBe(indirect);
  expect(applyElectronicStop(loaded,source)).toBe(true);
  expect(source.electronicStop?.reduced).toBe(true);
  expect(target.barriers?.[source.id]).toBeUndefined();
  clearIssuedSupport(loaded,source);
});
