import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium,devices,expect} from '@playwright/test';

const url=pathToFileURL(resolve('dist/monster-wars-official-internal/index.html')).href;
const browser=await chromium.launch(process.env.MONSTER_WARS_CHROMIUM?{executablePath:process.env.MONSTER_WARS_CHROMIUM}:undefined);
const click=(page,name)=>page.getByRole('button',{name,exact:true}).click();
const cases=[
  ['M26','normal','R17'], ['M28','hard','R19'], ['M35','hard','K23'], ['M37','hard','K26'], ['M38','inferno','R10'], ['M39','inferno','R20'],
  ['M40','inferno','resistStriker'],
];
try{
  for(const [label,device] of [['desktop',{viewport:{width:1280,height:800}}],['landscape touch',devices['Pixel 7 landscape']]]){
    const context=await browser.newContext({...device,offline:true});
    try{
      const page=await context.newPage();
      page.setDefaultTimeout(12000);
      const pageErrors=[];
      page.on('pageerror',error=>pageErrors.push(error.message));
      for(const [mission,difficulty,model] of cases){
        await page.goto(url);
        await click(page,'内部試遊・直接出撃');
        await page.locator('[data-a="direct-select"][data-value="'+mission+':'+difficulty+'"]').click();
        if(mission==='M35'){
          await click(page,'全展開');
          await page.locator('[data-a="add"][data-value="heavyInfantry"]').click();
        }else if(mission==='M40'){
          await click(page,'全展開');
          await page.locator('[data-a="add"][data-value="heavyBeamCar"]').click();
          await page.locator('.select-entry').filter({hasText:'大型光線砲車'}).click();
          const fixed=page.locator('[data-weapon-group="fixed"] [data-weapon-id="largeBeam"]');
          await expect(fixed).toBeVisible();
          await expect(fixed).toContainText('使用上限 7回');
          await expect(fixed).toContainText('移動後は使用不可');
          const merits=page.locator('.formation-merits');
          assert.equal(await merits.getAttribute('open'),null);
          await merits.locator('summary').click();
          assert.notEqual(await merits.getAttribute('open'),null);
          assert.equal(await merits.locator('[data-weapon-id]').count(),0);
          await expect(fixed).toBeVisible();
          await page.locator('[data-a="add"][data-value="coolingCar"]').click();
          await page.locator('[data-a="edit"]').filter({hasText:'冷却兵器車'}).click();
          await expect(page.locator('.formation-unit-summary')).toContainText('Lv60');
          await expect(page.locator('.formation-unit-summary')).toContainText('HP 797 ／ ATK 266');
          const candidate=page.locator('[data-weapon-group="options"] [data-weapon-id="W28"]');
          await expect(candidate).toBeVisible();
          await expect(candidate).toContainText('移動後の威力は80%');
          await expect(candidate).toContainText('再生抑制');
          await page.locator('[data-change="gear"][data-kind="weapons"]').first().selectOption('W28');
          await expect(page.locator('[data-weapon-group="selected"] [data-weapon-id="W28"]')).toContainText('燃焼');
          await expect(page.locator('[data-change="gear"][data-kind="equipment"]').first().locator('option[value="P30"]')).toHaveText(/＋0$/);
          await page.locator('[data-change="gear"][data-kind="equipment"]').first().selectOption('P30');
          const designation=page.locator('[data-change="gear-target"][data-kind="P30"]');
          await expect(designation.locator('option[value="W28:burn"]')).toHaveText(/燃焼/);
          await expect(designation.locator('option[value="W28:regenerationSuppressed"]')).toHaveText(/再生抑制/);
          await designation.selectOption('W28:regenerationSuppressed');
          await click(page,'装備変更を適用');
        }
        await click(page,'配置へ');
        await click(page,'出撃');
        await expect(page.getByRole('button',{name:'移動',exact:true})).toBeVisible();
        const battle=await page.evaluate(({mission,difficulty})=>new Promise((done,fail)=>{
          const request=indexedDB.open('monster-wars-v2-direct-'+difficulty+'-'+mission,1);
          request.onerror=()=>fail(request.error);
          request.onsuccess=()=>{
            const db=request.result, tx=db.transaction('local','readonly');
            const row=tx.objectStore('local').get('progress');
            tx.onerror=()=>{db.close();fail(tx.error);};
            tx.oncomplete=()=>{db.close();done(row.result?.payload.battle);};
          };
        }),{mission,difficulty});
        assert.equal(battle.mission,mission);
        assert.equal(battle.difficulty,difficulty);
        assert.ok(battle.units.some(unit=>unit.side==='enemy'&&unit.model===model&&unit.weapons.length>0));
        if(mission==='M38'){
          // Inferno rev51 keeps R10 as an armed initial unit; R06 and R20 are reinforcements.
          assert.equal(battle.campaignBalance,51);
          assert.ok(!battle.units.some(unit=>unit.model==='R06'));
          assert.ok(!battle.units.some(unit=>unit.model==='R20'));
        }
        if(mission==='M35')assert.ok(battle.units.some(unit=>unit.side==='player'&&unit.model==='heavyInfantry'&&unit.weapons.includes('heavyRifle')));
        if(mission==='M40')assert.ok(battle.units.some(unit=>unit.side==='player'&&unit.model==='heavyBeamCar'&&
          unit.capacity.largeBeam===7&&unit.ammo.largeBeam===7));
        if(mission==='M40')assert.ok(battle.units.some(unit=>unit.side==='player'&&unit.model==='coolingCar'&&
          unit.weapons.includes('W28')&&unit.ammo.W28===3&&unit.equipmentTargets?.P30==='W28:regenerationSuppressed'&&
          unit.hp===797&&unit.maxHp===797&&unit.atk===266));
        console.log(label+' '+mission+' '+difficulty+' passed');
      }
      assert.deepEqual(pageErrors,[]);
    }finally{await context.close();}
  }
}finally{await browser.close();}
