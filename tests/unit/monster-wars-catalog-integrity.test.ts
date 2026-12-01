import { expect, it } from 'vitest';
import { equipment, models, weapons } from '../../src/games/monster-wars/catalog';
import { missionIdsOfficial, officialEquipmentIds, officialWeaponIds } from '../../src/games/monster-wars/official-ids';
import { officialUnlocks, resolveOfficialReward, unlockedOfficialContent } from '../../src/games/monster-wars/official-unlocks';
import { freshCampaign, rosterEntryReady } from '../../src/games/monster-wars/campaign';
import { createBattle } from '../../src/games/monster-wars/battle-state';

it('registers all selection and equipment IDs and validates their definitions',()=>{
  expect(Object.keys(weapons).filter(id=>/^W\d+$/.test(id)).sort()).toEqual(officialWeaponIds);
  expect(Object.keys(equipment).sort()).toEqual(officialEquipmentIds);
  for(const id of officialWeaponIds){
    const weapon=weapons[id]!;
    expect(weapon.name).not.toBe('');
    expect(weapon.range[1]).toBeGreaterThanOrEqual(weapon.range[0]);
    expect(weapon.uses).toBeGreaterThan(0);
    expect(weapon.cost).toBeGreaterThan(0);
    expect(weapon.layers.length).toBeGreaterThan(0);
  }
  for(const item of Object.values(equipment)){
    expect(item.description).not.toBe('');
    expect(item.cost).toBeGreaterThan(0);
  }
});

it('validates the registered models, fixed weapons, parts and gates',()=>{
  for(const [id,model] of Object.entries(models)){
    expect(model.weapons.every(key=>weapons[key]&&!weapons[key].cost),id).toBe(true);
    if(model.slots)expect(model.merits?.length,id).toBe(3);
    expect(model.hp,id).toBeGreaterThan(0);
    expect(model.parts?.every(part=>part.hp>0&&part.cells.length>0)??true,id).toBe(true);
    expect(new Set(model.parts?.map(part=>part.id)).size,id).toBe(model.parts?.length??0);
  }
  expect(new Set(officialUnlocks.map(([name,type])=>type+':'+name)).size).toBe(150);
  expect(officialUnlocks.filter(([id,kind])=>!resolveOfficialReward(id,kind)).every(([,kind])=>kind==='model')).toBe(true);
});

it('resolves adopted Easy gear while preventing unsupported effects at sortie',()=>{
  const owned=unlockedOfficialContent(Object.fromEntries(missionIdsOfficial.map(id=>['easy:'+id,1])));
  expect(owned.filter(id=>/^W\d+$/.test(id)).length).toBe(22);
  expect(owned.filter(id=>equipment[id]).length).toBe(14);
  const pending={model:'assault',weapons:['W02'],equipment:[]};
  expect(rosterEntryReady(pending)).toBe(false);
  const c=freshCampaign('official');
  expect(()=>createBattle({...c,open:[...c.open,'assault','W02'],roster:[pending]},'M01','easy')).toThrow('未接続');
  expect(weapons.W50).toMatchObject({kind:'flightBlock',range:[1,5],cost:4,effectRounds:2});
  expect(models.K22?.affinity?.electric).toBe(75);
});
