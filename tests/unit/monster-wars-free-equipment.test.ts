import { expect, it } from 'vitest';
import { formationView } from '../../apps/monster-wars/command-view';
import { equipment,loadoutItemCost } from '../../src/games/monster-wars/catalog';
import { directCampaign,freshCampaign,rosterCost,rosterCosts,sortieError } from '../../src/games/monster-wars/campaign';
import { createBattle } from '../../src/games/monster-wars/battle-state';
import { decode,encode } from '../../src/games/monster-wars/save';

it('prices every official extra equipment at zero without reducing model, duplicate or weapon COST',()=>{
  const ids=Object.keys(equipment).filter(id=>/^P\d\d$/.test(id));
  expect(ids).toHaveLength(40);
  expect(ids.map(id=>loadoutItemCost(id,'official')).every(price=>price===0)).toBe(true);
  expect(loadoutItemCost('P09')).toBeGreaterThan(0);
  expect(loadoutItemCost('W09','official')).toBe(2);
  const c=freshCampaign('official'),roster=c.roster.map((e,i)=>i===0?{...e,equipment:['P09']}:e);
  expect(rosterCosts(roster,'official')).toEqual(rosterCosts(c.roster,'official'));
  expect(rosterCosts(roster,'official').some(line=>line.duplicate>0&&line.weapon>0)).toBe(true);
});

it('shows the gear at COST 0, applies its HP effect and retains it through a save',()=>{
  const c=freshCampaign('official');
  const edit={...c.roster[0]!,equipment:['P09']};
  const price=rosterCost(c.roster,c.edition);
  const html=formationView(c,'M01','normal',0,edit);
  expect(html).toMatch(/<option value="P09" selected>[^<]*＋0<\/option>/);
  expect(html).toContain('編成COST '+price+' → '+price);
  const roster=[edit,...c.roster.slice(1)], fitted={...c,roster,nextBattle:2};
  const before=createBattle(c,'M01','normal');
  const b=createBattle({...fitted,nextBattle:1},'M01','normal');
  const player=(battle:typeof b)=>battle.units.find(u=>u.id==='P01')!;
  expect(player(b).maxHp).toBe(Math.floor(player(before).maxHp*115/100));
  expect(decode(encode({campaign:fitted,battle:b},'free-equipment'),'official').payload.campaign.roster[0]?.equipment).toEqual(['P09']);
});

it('still enforces unlocks, selection and the unchanged sortie limit',()=>{
  const c=directCampaign('M01','normal'),base=c.roster[0]!;
  expect(sortieError({...c,roster:[{...base,equipment:['P40']}]},'M01','normal',true)).toContain('使用できない');
  expect(sortieError({...c,roster:Array(20).fill({...base,equipment:['P09']})},'M01','normal',true)).toContain('上限');
});
