import {expect,it} from 'vitest';
import {formationView} from '../../apps/monster-wars/command-view';
import {weaponDescription} from '../../apps/monster-wars/presentation';
import {directCampaign} from '../../src/games/monster-wars/campaign';

it('keeps fixed and compatible unlocked optional weapons outside the merits disclosure',()=>{
  const c=directCampaign('M40','inferno');
  c.roster=[{model:'heavyBeamCar',weapons:['W39'],equipment:['P24'],equipmentTargets:{P24:'largeBeam'}}];
  const page=formationView(c,'M40','inferno',0,undefined,true);
  expect(page).not.toContain('武装・功績の詳細');
  const disclosure=page.match(/<details class="formation-merits"><summary>功績を表示<\/summary>([\s\S]*?)<\/details>/)?.[1];
  expect(disclosure).toBeTruthy();
  expect(disclosure).not.toContain('data-weapon-id');
  expect(page).toContain('data-weapon-group="fixed"');
  expect(page).toContain('data-weapon-id="largeBeam"');
  expect(page).toContain('使用上限 9回');
  expect(page).toContain('移動後は使用不可');
  expect(page).toContain('対象のDEFを35%無視');
  expect(page).toContain('data-weapon-group="selected"');
  expect(page).toContain('data-weapon-id="W39"');
  expect(page).toContain('data-weapon-group="options"');
  expect(page).not.toContain('data-weapon-id="W45"');
});

it('explains use, effects, targeting and control restrictions using the same catalogue as combat',()=>{
  expect(weaponDescription('precisionBomber','precisionBomberBomb').conditions).toEqual(expect.arrayContaining(['地上のみ対象','空中からのみ使用可','使用上限 6回']));
  expect(weaponDescription('emTank','W29').effects).toContain('再生抑制：対象の自己再生と外部回復を弱める（基本3手番、耐性あり）');
  expect(weaponDescription('emCannonCar','W39').conditions).toEqual(expect.arrayContaining(['移動後は使用不可（その場での向き変更のみなら使用可）','使用後は移動不可','射線が必要']));
  expect(weaponDescription('fireSupportCar','W33').effects).toContain('機械系の対象に電磁障害を付与し、ATKを低下');
  expect(weaponDescription('reconDrone','W48').conditions).toContain('未破壊の部位を指定');
  expect(weaponDescription('heavyFighter','W24').conditions).toContain('着弾点の左／右を指定');
  expect(weaponDescription('repair','repair').effects[0]).toContain('施設も対象');
});
