import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { compatible, equipment, loadoutItemCost, models, weapons } from '../../src/games/monster-wars/catalog';
import { missionIdsOfficial, officialEquipmentIds, officialWeaponIds } from '../../src/games/monster-wars/official-ids';
import { officialUnlocks, resolveOfficialReward, unlockedOfficialContent } from '../../src/games/monster-wars/official-unlocks';
import { freshCampaign, rosterCosts, rosterEntryReady, validEntry } from '../../src/games/monster-wars/campaign';
import { genesionForms } from '../../src/games/monster-wars/genesion-forms';
import { hardStages, resolveHardEnemy } from '../../src/games/monster-wars/hard-missions';
import compatibility from '../../docs/monster-wars/official-weapon-compatibility.json';
import { officialModelDesignKeys } from '../../src/games/monster-wars/official-compatibility';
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
  const players=Object.values(models).filter(model=>model.slots);
  expect(players).toHaveLength(60);
  expect(new Set(players.map(model=>model.group)).size).toBe(15);
  expect(officialUnlocks.filter(([id,kind])=>!resolveOfficialReward(id,kind))).toEqual([]);
  const hardEnemies=new Set([...hardStages.values()].flatMap(stage=>[...stage.e,...stage.w].map(e=>e.k)));
  expect([...hardEnemies].filter(key=>!resolveHardEnemy(key)).sort()).toEqual([]);
});

it('uses awarded Normal gear in battle while retaining the ownership gate',()=>{
  const owned=unlockedOfficialContent(Object.fromEntries(missionIdsOfficial.map(id=>['normal:'+id,1])));
  expect(owned.filter(id=>/^W\d+$/.test(id)).length).toBe(22);
  expect(owned.filter(id=>equipment[id]).length).toBe(14);
  expect(owned.filter(id=>models[id]?.slots).length).toBe(40);
  const loadout={model:'assault',weapons:['W02'],equipment:[]};
  expect(rosterEntryReady(loadout)).toBe(true);
  const c=freshCampaign('official');
  expect(()=>createBattle({...c,roster:[loadout]},'M01','normal')).toThrow('使用できない');
  const b=createBattle({...c,open:owned,roster:[loadout]},'M01','normal');
  expect(b.units.find(u=>u.model==='assault')?.ammo.W02).toBe(4);
  expect(weapons.W50).toMatchObject({kind:'flightBlock',range:[1,5],cost:4,effectRounds:2});
  expect(models.K22?.affinity?.electric).toBe(75);
});


it('uses the adopted costs for official loadouts while preserving trial costs',()=>{
  const design=readFileSync('docs/monster-wars/chapter-five-compatibility.md','utf8');
  const line=design.split(/\r?\n/).find(line=>line.startsWith('COST W'))!;
  const amounts=line.split(': ')[1]!.replace('。','').split(',').map(Number);
  expect(officialWeaponIds.map(id=>loadoutItemCost(id,'official'))).toEqual(amounts);
  expect(officialEquipmentIds.map(id=>loadoutItemCost(id,'official'))).toEqual(officialEquipmentIds.map(()=>0));
  const roster=[{model:'tank',weapons:['W09'],equipment:['P09']}];
  expect(rosterCosts(roster)).toEqual([{index:0,base:20,duplicate:0,weapon:3,gear:4,total:27}]);
  expect(rosterCosts(roster,'official')).toEqual([{index:0,base:20,duplicate:0,weapon:2,gear:0,total:22}]);
});

it('registers Genesion forms and the adopted Trigenos air occupancy',()=>{
  expect(Object.keys(genesionForms)).toHaveLength(6);
  expect(genesionForms['fusion-collapse']).toMatchObject({defense:20,regeneration:0,fusion:0});
  expect(models.B04).toMatchObject({hp:7000,def:55});
  expect(models.B04?.parts).toHaveLength(19);
  expect(models.K23?.airCells).toEqual([[0,0],[1,0],[2,0]]);
  expect(models.K23?.parts?.find(part=>part.id==='shell')).toMatchObject({layer:'ground',hp:1200});
});


it('matches every adopted official weapon pairing and preserves the trial table',()=>{
  const players=Object.keys(models).filter(id=>models[id]!.slots).sort();
  const keys=Object.entries(officialModelDesignKeys);
  expect(keys.map(([id])=>id).sort()).toEqual(players);
  expect(keys.map(([,name])=>name).sort()).toEqual(Object.keys(compatibility.allowedByModelName).sort());
  let allowed=0;
  for(const [id,name] of keys){
    const design=compatibility.allowedByModelName[name];
    const actual=officialWeaponIds.filter(weapon=>compatible(id,weapon,'official'));
    expect(actual,name).toEqual([...design].sort());
    allowed+=actual.length;
  }
  expect([allowed,players.length*officialWeaponIds.length-allowed]).toEqual([458,2542]);
  expect(compatible('infantry','W33','official')).toBe(true);
  expect(compatible('infantry','W33')).toBe(false);
});

it('requires an equipped finite selection weapon for P23 and keeps trial loadouts valid',()=>{
  const c=freshCampaign('official');
  c.open=[...c.open,'P23'];
  const entry={model:'infantry',weapons:['W01'],equipment:['P23']};
  expect(validEntry(c,entry)).toBe(true);
  expect(validEntry(c,{...entry,weapons:[]})).toBe(false);
  expect(validEntry({...c,edition:undefined},{...entry,weapons:[]})).toBe(true);
});
