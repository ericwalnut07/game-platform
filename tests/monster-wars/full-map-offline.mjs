import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, devices, expect } from '@playwright/test';

const browser=await chromium.launch(process.env.MONSTER_WARS_CHROMIUM?{executablePath:process.env.MONSTER_WARS_CHROMIUM}:undefined);
const url=pathToFileURL(resolve('dist/monster-wars-release/index.html')).href;
function battleSave(page,prepare=false){
  return page.evaluate(prepare=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('monster-wars-official-v2',1);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result;
      const tx=db.transaction('local',prepare?'readwrite':'readonly'),store=tx.objectStore('local');
      const read=store.get('progress');
      tx.oncomplete=()=>{db.close();resolve(read.result.payload.battle);};
      tx.onabort=()=>{db.close();reject(tx.error);};
      if(!prepare)return;
      read.onsuccess=()=>{
        const {checksum:_,...body}=read.result,b=body.payload.battle;
        const tank=b.units.find(u=>u.model==='tank'), infantry=b.units.find(u=>u.model==='infantry'), apc=b.units.find(u=>u.model==='apc'), enemy=b.units.find(u=>u.model==='K01');
        b.units=[tank,infantry,apc,enemy];
        b.terrain.fill('plain');
        Object.assign(tank,{at:[5,8],facing:0,main:true,move:true,moved:0,usedMovement:false,automatic:false});
        Object.assign(infantry,{at:[7,8],main:true,move:true,automatic:false});
        Object.assign(apc,{at:[9,8],main:true,move:true,automatic:false});
        enemy.at=[5,5];
        let hash=2166136261;
        for(const ch of JSON.stringify(body).split(''))hash=Math.imul(hash^ch.charCodeAt(0),16777619);
        store.put({...body,checksum:(hash>>>0).toString(16)},'progress');
      };
    };
  }),prepare);
}
try{
  for(const [name,device] of [['desktop',{viewport:{width:1280,height:800}}],['Android landscape',devices['Pixel 7 landscape']]]){
    const context=await browser.newContext({...device,offline:true});
    try{
      const page=await context.newPage();
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const press=locator=>device.hasTouch?locator.tap():locator.click();
      const button=(label,scope=page)=>scope.getByRole('button',{name:label,exact:true});
      const field=page.locator('.battle-field');
      const popup=field.locator('.map-unit-menu');
      const options=field.locator('.map-options');
      const map=(at)=>field.locator('[data-a="map"][data-value="'+at+'"]');
      const open=()=>press(options.locator('summary'));
      const resume=()=>press(button('戦闘を再開'));
      await page.goto(url);
      await expect(button('標準表示')).toBeDisabled();
      await press(button('マップ全画面'));
      await page.reload();
      await expect(button('マップ全画面')).toBeDisabled();
      for(const label of ['新規開始','編成へ進む','配置へ','出撃'])await press(button(label));
      await expect(page.locator('.map-full')).toBeVisible();
      await expect(page.locator('.battle-sidebar')).toHaveCount(0);
      await expect(popup).toHaveCount(0);
      await expect(options).not.toHaveAttribute('open','');
      const viewport=page.viewportSize(),box=await field.boundingBox();
      assert.ok(box.width>=viewport.width-2&&box.height>=viewport.height-2,JSON.stringify({viewport,box}));
      const autoRound=field.locator('.map-auto-round');
      await expect(autoRound).toHaveCount(0);
      await open();
      await press(button('オート/マニュアル切替',options));
      await press(button('オートへ切替',options));
      await expect.poll(async()=>(await battleSave(page)).units.filter(u=>u.side==='player'&&u.automatic).length).toBe(1);
      await expect(autoRound).toHaveCount(0);
      await press(button('全員オート',options));
      await expect(autoRound).toHaveText('オート行動実行');
      await options.locator('[data-vfx-mode]').selectOption('off');
      await open();
      // Use the actual M01 launch, not a fixed-target fixture, to exercise both teams.
      const autoStart=await battleSave(page);
      const buttonBox=await autoRound.boundingBox();
      assert.ok(box.x+box.width-buttonBox.x-buttonBox.width<=20&&box.y+box.height-buttonBox.y-buttonBox.height<=20,'Auto button is not in the lower right');
      await page.evaluate(()=>{
        window.testBattleEvents=[];
        document.querySelector('#app').addEventListener('battle-presentation',event=>window.testBattleEvents.push(...event.detail.events));
      });
      await press(autoRound);
      await expect.poll(async()=>{
        const b=await battleSave(page);return [b.round,b.side,b.automation??null];
      },{timeout:25000}).toEqual([autoStart.round+1,'player',null]);
      await expect(autoRound).toBeEnabled();
      await expect(autoRound).toHaveText('オート行動実行');
      const actionEvents=await page.evaluate(()=>window.testBattleEvents);
      const acted=(ids)=>actionEvents.some(event=>event.kind==='attack'?ids.includes(event.source):['move','stance'].includes(event.kind)&&ids.includes(event.entity));
      assert.ok(acted(autoStart.units.filter(u=>u.side==='player').map(u=>u.id)),'No friendly action was observed');
      assert.ok(acted(autoStart.units.filter(u=>u.side==='enemy').map(u=>u.id)),'No enemy action was observed');
      const afterAuto=await battleSave(page);
      await page.waitForTimeout(350);
      assert.equal((await battleSave(page)).revision,afterAuto.revision,'A second round started without a click');
      await open();
      await press(button('全員マニュアル',options));
      await expect(autoRound).toHaveCount(0);
      await battleSave(page,true);
      await page.reload();
      await resume();
      const start=await battleSave(page), tank=start.units[0], infantry=start.units[1], apc=start.units[2], enemy=start.units[3];
      const select=async(unit)=>{
        const art=field.locator('.battle-art[data-a="map-actor"][data-value="'+unit.id+'"]');
        if(await art.count())await press(art);
        else await press(map(unit.at));
        await expect(popup).toHaveAttribute('data-unit',unit.id);
      };
      await select(tank);
      for(const label of ['移動','攻撃','防御','待機'])await expect(button(label,popup)).toBeVisible();
      const artBox=await field.locator('.battle-art[data-entity="'+tank.id+'"]').boundingBox();
      const popupBox=await popup.boundingBox();
      assert.ok(popupBox.y+popupBox.height<=artBox.y||popupBox.y>=artBox.y+artBox.height,'Action popup covers the selected illustration');
      await press(button('移動',popup));
      await expect(map([5,7])).toHaveClass(/move/);
      await press(map([5,7]));
      await expect(map([5,7])).toHaveClass(/tap-confirm/);
      assert.equal((await battleSave(page)).revision,start.revision);
      await press(map([5,6]));
      await expect(map([5,7])).not.toHaveClass(/tap-confirm/);
      assert.equal((await battleSave(page)).revision,start.revision);
      await press(map([5,6]));
      await expect.poll(async()=>(await battleSave(page)).units[0].at).toEqual([5,6]);
      await expect(popup).toHaveCount(0);

      await select(tank);
      await press(button('攻撃',popup));
      await press(popup.locator('button[data-a="weapon"]:enabled').first());
      await expect(map(enemy.at)).toHaveClass(/target/);
      const before=await battleSave(page);
      await press(map(enemy.at));
      await expect(map(enemy.at)).toHaveClass(/tap-confirm/);
      assert.equal((await battleSave(page)).revision,before.revision);
      assert.equal((await battleSave(page)).units[3].hp,enemy.hp);
      await press(map(enemy.at));
      await expect.poll(async()=>(await battleSave(page)).units[3].hp).toBeLessThan(enemy.hp);
      await expect(popup).toHaveCount(0);

      await select(infantry);
      const guard=await battleSave(page);
      await press(button('防御',popup));
      await expect.poll(async()=>(await battleSave(page)).units[1].guarding).toBeTruthy();
      await expect.poll(async()=>(await battleSave(page)).revision).toBe(guard.revision+1);
      await expect(popup).toHaveCount(0);
      await select(apc);
      await press(button('待機',popup));
      await expect.poll(async()=>(await battleSave(page)).units[2].move).toBe(false);
      await expect(popup).toHaveCount(0);

      await open();
      for(const label of ['自軍情報','敵軍情報','行動ログ','オート/マニュアル切替','撤退','戻る','ターン終了'])await expect(button(label,options)).toBeVisible();
      await press(button('自軍情報',options));
      await expect(options.locator('.ally-roster')).toBeVisible();
      await press(button('敵軍情報',options));
      await expect(options.locator('.enemy-roster')).toBeVisible();
      await press(button('行動ログ',options));
      await expect(options.locator('.log-scroll')).not.toBeEmpty();
      await press(button('オート/マニュアル切替',options));
      await press(button('全員オート',options));
      await expect.poll(async()=>(await battleSave(page)).units.filter(u=>u.side==='player').every(u=>u.automatic)).toBe(true);
      await press(button('全員マニュアル',options));
      await expect.poll(async()=>(await battleSave(page)).units.filter(u=>u.side==='player').every(u=>!u.automatic)).toBe(true);
      const final=await battleSave(page);
      await press(button('戻る',options));
      await expect(button('戦闘を再開')).toBeVisible();
      await press(button('標準表示'));
      await resume();
      await expect(page.locator('.allied-sidebar')).toBeVisible();
      await expect(page.locator('.opposing-sidebar')).toBeVisible();
      assert.equal((await battleSave(page)).revision,final.revision);
      assert.deepEqual(errors,[]);
      console.log('Full-map preferences, taps, overlays and unchanged standard layout:',name);
    }finally{await context.close();}
  }
}finally{await browser.close();}
