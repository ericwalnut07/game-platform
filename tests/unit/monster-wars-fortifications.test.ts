import { expect, it } from 'vitest';
import { planAttack } from '../../src/games/monster-wars/attack';
import { act, command, legalTargets } from '../../src/games/monster-wars/battle';
import { createBattle, unit } from '../../src/games/monster-wars/battle-state';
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
  expect(planAttack(b,engineer,'fortify',target)?.construct?.percent).toBe(40);
  const next=act(b,command(b,{type:'attack',id:engineer.id,weapon:'fortify',target}))!;
  expect(next.fortifications).toEqual({'5,5':{source:engineer.id,side:'player',percent:40}});
  expect(next.terrain[site[1]*b.size+site[0]]).toBe('road');
  expect(next.units[0]).toMatchObject({main:false,move:true,ammo:{fortify:2}});
  expect(next.stats).toEqual({});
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
