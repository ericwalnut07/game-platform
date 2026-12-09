import { expect,it } from 'vitest';
import { directCampaign,entryToAdd,freshCampaign,removeRosterEntry,rosterCost,validEntry } from '../../src/games/monster-wars/campaign';
import type { RosterEntry } from '../../src/games/monster-wars/types';
import { decode,encode } from '../../src/games/monster-wars/save';
import { formationView } from '../../apps/monster-wars/command-view';

const sortie={mission:'M40',difficulty:'normal'} as const;
const configured:RosterEntry={model:'infantry',weapons:['W01'],equipment:['P09'],magazine:'MG01'};
const other:RosterEntry={model:'infantry',weapons:[],equipment:[],magazine:'MG02'};
it('restores committed weapons, gear and magazine by model after an export/import, with an accurate COST preview',()=>{
  const c={...directCampaign('M40','normal'),roster:[{...configured,automatic:true},other]};
  expect(validEntry(c,c.roster[0]!)).toBe(true);
  const removed=removeRosterEntry(c,0);
  expect(c.roster).toHaveLength(2);
  expect(removed.roster).toEqual([other]);
  const save=encode({campaign:removed},'memory',undefined,sortie);
  const restored=decode(JSON.parse(JSON.stringify(save)),'official',sortie).payload.campaign;
  expect(entryToAdd(restored,'infantry')).toEqual(configured);
  const delta=rosterCost([...restored.roster,configured],restored.edition)-rosterCost(restored.roster,restored.edition);
  expect(formationView(restored,'M40','normal',0,undefined,true)).toContain('data-value="infantry">追加 ＋'+delta);
  const copy=entryToAdd(restored,'infantry');
  copy.weapons.length=0;
  expect(entryToAdd(restored,'infantry')).toEqual(configured);
  expect(entryToAdd(removeRosterEntry(restored,0),'infantry')).toEqual(other);
});
it('retains valid equipment designations and never makes them invalid by removing an entry',()=>{
  const entry:RosterEntry={model:'heavyBeamCar',weapons:['W39'],equipment:['P24'],equipmentTargets:{P24:'largeBeam'}};
  const lateSortie={mission:'M40',difficulty:'inferno'} as const;
  const c={...directCampaign('M40','inferno'),roster:[entry]};
  expect(validEntry(c,entry)).toBe(true);
  const removed=removeRosterEntry(c,0);
  expect(entryToAdd(removed,entry.model)).toEqual(entry);
  const e=encode({campaign:removed},'target',undefined,lateSortie);
  expect(decode(e,'official',lateSortie).payload.campaign.lastLoadout?.[entry.model]).toEqual(entry);
  const bad={...removed,lastLoadout:{[entry.model]:{...entry,equipmentTargets:{P24:'not-a-weapon'}}}};
  expect(()=>decode(encode({campaign:bad},'bad',undefined,lateSortie),'official',lateSortie)).toThrow();
});
it('loads existing saves without any remembered setup and does not restore unavailable loadouts',()=>{
  const c=freshCampaign('official');
  const e=decode(encode({campaign:c},'before'),'official');
  expect(e.payload.campaign.lastLoadout).toBeUndefined();
  expect(entryToAdd({...c,lastLoadout:{infantry:configured}},'infantry')).toEqual({
    model:'infantry',weapons:[],equipment:[],
  });
  expect(removeRosterEntry(c,99)).toBe(c);
});
