import {expect,it} from 'vitest';
import {compatible,designatedEquipment,designationTargets,equipment,models,weapons} from '../../src/games/monster-wars/catalog';
import {directCampaign,rosterEntryReady,sortieError,validEntry} from '../../src/games/monster-wars/campaign';
import {createBattle,playerUnits} from '../../src/games/monster-wars/battle-state';
import {officialModelDesignKeys} from '../../src/games/monster-wars/official-compatibility';
import {decode,encode} from '../../src/games/monster-wars/save';
import {weaponEffects} from '../../apps/monster-wars/vfx/weapons';
import type {RosterEntry} from '../../src/games/monster-wars/types';

const ids=(kind:'W'|'P',count:number)=>Array.from({length:count},(_,i)=>kind+String(i+1).padStart(2,'0'));
const weaponIds=ids('W',50), equipmentIds=ids('P',40);
const scenario={mission:'M40',difficulty:'inferno',stage:2} as const;
const c=directCampaign(scenario.mission,scenario.difficulty);
const modelIds=Object.keys(officialModelDesignKeys);

function deploy(entry:RosterEntry,label:string){
  expect(validEntry(c,entry),label+': valid official loadout').toBe(true);
  expect(rosterEntryReady(entry),label+': modeled effects wired').toBe(true);
  const campaign={...c,roster:[entry]};
  expect(sortieError(campaign,scenario.mission,scenario.difficulty,true,2),label).toBe('');
  const battle=createBattle(campaign,scenario.mission,scenario.difficulty,true,2);
  const save=encode({campaign:{...campaign,nextBattle:2},battle},label,undefined,scenario);
  const restored=decode(JSON.parse(JSON.stringify(save)),'official',scenario).payload.battle!;
  return playerUnits(restored)[0]!;
}

it('deploys and restores every selectable weapon in a genuinely compatible official loadout',()=>{
  expect(Object.keys(weapons).filter(id=>/^W\d\d$/.test(id)).sort()).toEqual(weaponIds);
  for(const id of weaponIds){
    expect(c.open,id+': content unlocked by the internal rehearsal rules').toContain(id);
    expect(weaponEffects[id],id+': VFX registration').toBeDefined();
    const model=modelIds.find(model=>!!models[model]?.slots?.[0]&&compatible(model,id,'official'));
    expect(model,id+': at least one adopted compatible model').toBeDefined();
    const u=deploy({model:model!,weapons:[id],equipment:[]},id);
    expect(u.weapons,id).toContain(id);
    const uses=weapons[id]!.uses;
    if(uses!==undefined)expect(u.ammo[id],id+': starting charges').toBe(uses);
  }
});

it('deploys and restores every add-on including a legal designation when one is required',()=>{
  expect(Object.keys(equipment).filter(id=>/^P\d\d$/.test(id)).sort()).toEqual(equipmentIds);
  for(const id of equipmentIds){
    const designator=designatedEquipment.find(value=>value===id);
    let entry:RosterEntry|undefined;
    for(const model of modelIds){
      const slots=models[model]?.slots;
      if(!slots?.[1])continue;
      const variants=[[],...(slots[0]?weaponIds.filter(w=>compatible(model,w,'official')).map(w=>[w]):[])];
      for(const selected of variants){
        const pos:RosterEntry={model,weapons:selected,equipment:[id]};
        if(!validEntry(c,pos))continue;
        if(designator){
          const target=designationTargets(designator,model,selected)[0];
          if(!target)continue;
          pos.equipmentTargets={[designator]:target};
        }
        entry=pos;
        break;
      }
      if(entry)break;
    }
    expect(entry,id+': a legal loadout can actually be assembled').toBeDefined();
    const deployed=deploy(entry!,id);
    expect(deployed.equipment,id).toContain(id);
    expect(deployed.equipmentTargets,id).toEqual(entry?.equipmentTargets);
  }
});
