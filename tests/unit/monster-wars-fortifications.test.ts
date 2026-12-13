import { expect, it } from 'vitest';
import { canConstructFortification, fortificationEntryAt, fortificationDurability, legacyFortMaxHp } from '../../src/games/monster-wars/fortifications';
import { planAttack, resolveAttack } from '../../src/games/monster-wars/attack';
import { act, command, legalTargets } from '../../src/games/monster-wars/battle';
import { createBattle, effectiveAttack, unit } from '../../src/games/monster-wars/battle-state';
import { freshCampaign, rosterEntryReady } from '../../src/games/monster-wars/campaign';
import { decode, encode } from '../../src/games/monster-wars/save';
import { timeline } from '../../apps/monster-wars/vfx/timeline';

const site=[5,5] as const;
function fixture(withFort=false){
  const c=freshCampaign('official');
  const b=createBattle(c,'M01','normal');
  b.terrain.fill('plain');
  b.terrain[site[1]*b.size+site[0]]='road';
  const engineer=unit({id:'engineer',model:'fortEngineer',at:[5,6],facing:0},'player',1,100);
  const ally=unit({id:'ally',model:'tank',at:[...site],facing:0},'player',1,100);
  const foe=unit({id:'foe',model:'R02',at:[5,3],facing:2},'enemy',1,100);
  foe.main=true;
  b.units=[engineer,ally,foe];
  if(withFort)b.fortifications={[String(site)]:{source:engineer.id,side:'player',percent:30}};
  return {b,c,engineer,ally,foe};
}
const target={at:[...site] as [number,number],layer:'ground' as const};
it('constructs an adjacent road overlay and consumes a main action and one finite support charge',()=>{
  const {b,c,engineer}=fixture();
  const withP27={...c,roster:[{model:'fortEngineer',weapons:[],equipment:['P27']}]};
  expect(unit(engineer,'player',1,100,withP27,0).capacity.fortify).toBe(5);
  expect(rosterEntryReady({model:engineer.model,weapons:[],equipment:[]})).toBe(true);
  expect(legalTargets(b,engineer,'fortify').map(x=>x.target.at)).toContainEqual([4,6]);
  expect(planAttack(b,engineer,'fortify',{...target,layer:'air'})).toBeNull();
  expect(planAttack(b,engineer,'fortify',{...target,at:[3,6]})).toBeNull();
  engineer.ranks=[0,0,5];
  engineer.atk=61;
  engineer.disruptionThrough=b.round;
  expect(effectiveAttack(b,engineer)).toBeCloseTo(48.8); // Temporary penalties do not change construction HP.
  expect(planAttack(b,engineer,'fortify',target)).toMatchObject({
    construct:{percent:40,hp:427},area:[[5,5],[6,5],[5,6],[6,6]],
  });
  const next=act(b,command(b,{type:'attack',id:engineer.id,weapon:'fortify',target}))!;
  expect(next.fortifications).toEqual({'5,5':{source:engineer.id,side:'player',percent:40,size:2,hp:427,maxHp:427}});
  expect(next.terrain[site[1]*b.size+site[0]]).toBe('road');
  expect(next.units[0]).toMatchObject({main:false,move:true,ammo:{fortify:2}});
  expect(next.stats).toEqual({});
  expect(next.log.some(line=>line.includes('陣地構築 HP 427/427'))).toBe(true);
  next.units[0]!.atk=33; // Later stat changes never recalculate an existing fort.
  expect(fortificationDurability(next.fortifications!['5,5']!)).toEqual({hp:427,maxHp:427});
  const saved=decode(encode({campaign:{...c,nextBattle:2},battle:next},'new-fort'),'official');
  expect(saved.payload.battle?.fortifications).toEqual(next.fortifications);
  expect(timeline(b,next,'normal').effects.some(e=>e.id==='EF16')).toBe(true);
  expect(planAttack(next,{...next.units[0]!,main:true},'fortify',target)).toBeNull();
});

it('rejects forests, defensive terrain, hostile-occupied cells, and facilities',()=>{
  const {b,engineer,ally}=fixture();
  for(const t of ['forest','fort','water'] as const){
    b.terrain[site[1]*b.size+site[0]]=t;
    expect(planAttack(b,engineer,'fortify',target)).toBeNull();
  }
  b.terrain[site[1]*b.size+site[0]]='plain';
  ally.side='enemy';
  expect(planAttack(b,engineer,'fortify',target)).toBeNull();
  ally.side='player';ally.model='facility';
  expect(planAttack(b,engineer,'fortify',target)).toBeNull();
});

it('persists after the engineer is defeated, credits actual mitigation once, and does not shield enemies',()=>{
  const {b,c,engineer,ally,foe}=fixture(true);
  engineer.hp=0;b.side='enemy';
  const raw=planAttack({...b,fortifications:undefined},foe,'armSoldoGun',target)!;
  const covered=planAttack(b,foe,'armSoldoGun',target)!;
  expect(covered.hits[0]!.damage).toBeLessThan(raw.hits[0]!.damage);
  expect(b.stats).toEqual({});
  expect(planAttack({...b,fortifications:{'5,5':{source:engineer.id,side:'enemy',percent:30}}},foe,'armSoldoGun',target)?.hits[0]?.damage).toBe(raw.hits[0]!.damage);
  const saved=decode(JSON.parse(JSON.stringify(encode({campaign:{...c,nextBattle:2},battle:b},'terrain'))),'official').payload.battle!;
  expect(saved.fortifications).toEqual(b.fortifications);
  const next=act(saved,command(saved,{type:'attack',id:foe.id,weapon:'armSoldoGun',target}))!;
  expect(next.stats.fortEngineer).toMatchObject({fortUses:1,fortReduction:Math.min(ally.hp,raw.hits[0]!.damage)-Math.min(ally.hp,covered.hits[0]!.damage)});
});

it('validates all four cells and prevents overlapping footprints',()=>{
  const {b,engineer,foe}=fixture();
  expect(canConstructFortification(b,engineer,[b.size-1,b.size-1])).toBe(false);
  b.terrain[6*b.size+6]='forest';
  expect(planAttack(b,engineer,'fortify',target)).toBeNull();
  b.terrain[6*b.size+6]='plain';
  foe.at=[6,6];
  expect(planAttack(b,engineer,'fortify',target)).toBeNull();
  foe.at=[5,3];
  b.fortifications={'6,6':{source:engineer.id,side:'player',percent:30,size:2,hp:300}};
  expect(planAttack(b,engineer,'fortify',target)).toBeNull();
});

it('reduces and wears shared HP once per affected ally, then removes the whole area',()=>{
  const {b,c,engineer,ally}=fixture();
  const other=unit({id:'other',model:'tank',at:[6,5],facing:0},'player',1,100);
  const foe=unit({id:'foe',model:'R12',at:[5,1],facing:2},'enemy',1,100);
  engineer.at=[1,8];
  b.side='enemy';
  b.units=[engineer,ally,other,foe];
  b.fortifications={'5,5':{source:engineer.id,side:'player',percent:30,size:2,hp:427,maxHp:427}};
  const shot=()=>planAttack(b,foe,'demolisherRocket',target)!;
  const raw=planAttack({...b,fortifications:undefined},foe,'demolisherRocket',target)!;
  const protectedShot=shot();
  expect(protectedShot.hits.map(h=>h.forts)).toEqual([['5,5'],['5,5']]);
  expect(protectedShot.hits.map(h=>h.damage)).toEqual(raw.hits.map(h=>Math.floor(h.damage*.7)));
  const received=protectedShot.hits.reduce((sum,h)=>sum+Math.min(h.damage,ally.hp),0);
  const fort=b.fortifications['5,5']!;
  fort.hp=received+1; // Exercise mutual protection when both units are caught in one blast.
  resolveAttack(b,foe,'demolisherRocket',protectedShot);
  expect(fort.hp).toBe(1);
  expect(fortificationEntryAt(b,[6,6])?.fort.hp).toBe(1);
  const saved=decode(encode({campaign:{...c,nextBattle:2},battle:b},'damaged-fort'),'official');
  expect(saved.payload.battle?.fortifications?.['5,5']).toMatchObject({hp:1,maxHp:427});
  expect(b.log.some(line=>line.includes('構築陣地 6,6 HP 1/427'))).toBe(true);
  delete foe.cooldown.demolisherRocket;
  other.hp=other.maxHp;
  const second=shot();
  resolveAttack(b,foe,'demolisherRocket',second);
  expect(b.fortifications?.['5,5']).toBeUndefined();
  for(const cell of [[5,5],[5,6],[6,5],[6,6]] as const)expect(fortificationEntryAt(b,[...cell])).toBeUndefined();
  expect(b.log.some(line=>line.includes('構築陣地 6,6 破壊'))).toBe(true);
});

it('does not wear a fort when no protected ground unit is hit',()=>{
  const {b,engineer,ally}=fixture();
  const foe=unit({id:'foe',model:'R12',at:[5,1],facing:2},'enemy',1,100);
  b.side='enemy';
  b.units=[engineer,ally,foe];
  engineer.at=[1,8];
  ally.at=[4,5];
  b.fortifications={'5,5':{source:engineer.id,side:'player',percent:30,size:2,hp:legacyFortMaxHp}};
  const blast=planAttack(b,foe,'demolisherRocket',target)!;
  expect(blast.hits).toHaveLength(1);
  expect(blast.hits[0]?.forts).toBeUndefined();
  resolveAttack(b,foe,'demolisherRocket',blast);
  expect(b.fortifications['5,5']?.hp).toBe(legacyFortMaxHp);
});

it('keeps both the earlier flat 300 HP 2×2 save and the original full 1×1 save',()=>{
  const {b,c,engineer}=fixture(true);
  const roundTrip=()=>decode(encode({campaign:{...c,nextBattle:2},battle:b},'durability'),'official').payload.battle!;
  const original=roundTrip();
  expect(fortificationDurability(original.fortifications!['5,5']!)).toEqual({hp:300,maxHp:300});
  expect(fortificationEntryAt(original,[6,5])).toBeUndefined();
  b.fortifications!['5,5']={source:engineer.id,side:'player',percent:30,size:2,hp:142};
  const previous=roundTrip();
  expect(fortificationDurability(previous.fortifications!['5,5']!)).toEqual({hp:142,maxHp:300});
  expect(fortificationEntryAt(previous,[6,5])?.fort).toBe(previous.fortifications!['5,5']);
  b.fortifications!['5,5']!.maxHp=140;
  expect(roundTrip).toThrow();
});
