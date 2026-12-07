import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, devices, expect } from '@playwright/test';

const browser=await chromium.launch(process.env.MONSTER_WARS_CHROMIUM?{executablePath:process.env.MONSTER_WARS_CHROMIUM}:undefined);
const url=pathToFileURL(resolve('dist/monster-wars-official-internal/index.html')).href;
const board='.battle-field';
async function activate(page,selector){
  const control=page.locator(selector).first();
  await control.waitFor();
  for(let tries=0;tries<180;tries++){
    if(await control.evaluate(el=>el===document.activeElement)){
      await page.keyboard.press('Enter');
      return;
    }
    await page.keyboard.press('Tab');
  }
  throw Error('Keyboard focus did not reach '+selector);
}
function battleSave(page,prepare=false){
  return page.evaluate(prepare=>new Promise((resolve,reject)=>{
    const request=indexedDB.open('monster-wars-official-v2',1);
    request.onerror=()=>reject(request.error);
    request.onsuccess=()=>{
      const db=request.result, tx=db.transaction('local',prepare?'readwrite':'readonly'), store=tx.objectStore('local');
      const read=store.get('progress');
      tx.oncomplete=()=>{db.close();resolve(read.result.payload.battle);};
      tx.onabort=()=>{db.close();reject(tx.error);};
      if(!prepare)return;
      read.onsuccess=()=>{
        const {checksum:_,...body}=read.result, b=body.payload.battle;
        const tank=b.units.find(u=>u.model==='tank'), enemy=b.units.find(u=>u.model==='K01');
        b.units=[tank,enemy];
        b.terrain.fill('plain');
        Object.assign(tank,{at:[5,8],facing:0,main:true,move:true,moved:0,usedMovement:false});
        enemy.at=[5,5];
        let hash=2166136261;
        for(const ch of JSON.stringify(body).split(''))hash=Math.imul(hash^ch.charCodeAt(0),16777619);
        store.put({...body,checksum:(hash>>>0).toString(16)},'progress');
      };
    };
  }),prepare);
}
const selected=(page,side)=>page.locator('.'+side+'-roster [data-a="unit"][aria-pressed="true"]');
async function point(page,to){
  const from=(await page.locator('.keyboard-cell').getAttribute('data-value')).split(',').map(Number);
  for(const [i,positive,negative] of [[0,'ArrowRight','ArrowLeft'],[1,'ArrowDown','ArrowUp']]){
    const n=to[i]-from[i];
    for(let j=0;j<Math.abs(n);j++)await page.keyboard.press(n>0?positive:negative);
  }
}

try{
  for(const [name,device] of [['desktop',{viewport:{width:1280,height:800}}],['Android landscape',devices['Pixel 7 landscape']]]){
    const context=await browser.newContext({...device,offline:true});
    try{
      const page=await context.newPage();
      const key=key=>page.keyboard.press(key);
      await page.goto(url);
      await activate(page,'[data-a="keyboard-settings"]');
      const settings=page.getByRole('dialog',{name:'キーボード設定'});
      await expect(settings).toBeVisible();
      await activate(page,'[data-bind="detail"]');
      await key('b');
      await expect(settings.locator('[data-bind="detail"]')).toHaveText('b');
      await key('Backspace');
      await page.reload();
      await activate(page,'[data-a="keyboard-settings"]');
      await expect(settings.locator('[data-bind="detail"]')).toHaveText('b');
      await activate(page,'[data-reset]');
      await expect(settings.locator('[data-bind="detail"]')).toHaveText('v');
      await key('Backspace');
      await activate(page,'[data-a="new"]');
      await activate(page,'[data-a="formation"]');
      await activate(page,'[data-a="prepare"]');
      await expect(page.locator(board)).toBeFocused();
      await key('F6');
      await activate(page,'[data-a="launch"]');
      await expect(page.locator(board)).toBeFocused();
      const ally=await selected(page,'ally').locator('.roster-name').textContent();
      await key('v');
      await expect(page.locator('dialog.unit-popup h2')).toHaveText(ally);
      await key('Backspace');
      await expect(page.locator(board)).toBeFocused();
      await expect(selected(page,'ally')).toHaveCount(1);

      const initial=await page.locator('.keyboard-cell').getAttribute('data-value');
      await key('ArrowUp');
      await expect(page.locator('.keyboard-cell')).not.toHaveAttribute('data-value',initial);
      await expect(selected(page,'ally')).toHaveCount(1);
      await key('f');
      const destination=(await page.locator('.board .move[data-a="map"]').first().getAttribute('data-value')).split(',').map(Number);
      await point(page,destination);
      await key('Enter');
      await expect(page.locator('[data-a="confirmmove"]')).toBeVisible();
      await key('Backspace');
      await expect(page.locator('[data-a="confirmmove"]')).toHaveCount(0);
      await expect(page.locator('.board .move[data-a="map"]').first()).toBeVisible();
      await key('Backspace');
      await expect(page.locator('.board .move[data-a="map"]')).toHaveCount(0);

      await key('g');
      await key('1');
      await expect(page.locator('.battle-choice')).toBeVisible();
      await key('Backspace');
      await expect(page.getByText('武装を選択してください。',{exact:false})).toBeVisible();
      await key('Backspace');
      for(const action of ['t','c','Shift+Enter']){
        await key(action);
        await expect(page.locator('.keyboard-confirm')).toBeVisible();
        await key('Backspace');
        await expect(page.locator('.keyboard-confirm')).toHaveCount(0);
        await expect(page.locator(board)).toBeFocused();
      }
      await key('t');
      await page.keyboard.down('Enter');
      await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
      await expect(page.locator('.keyboard-confirm')).toHaveCount(0);
      await expect(selected(page,'ally').locator('.roster-state')).not.toContainText('防御');

      await key('f');
      await point(page,destination);
      await key('Space');
      await expect(page.locator('[data-a="confirmmove"]')).toBeEnabled();
      await key('Enter');
      await expect(page.locator('[data-a="confirmmove"]')).toHaveCount(0);
      await expect(page.locator('[data-a="move"]')).toBeDisabled();

      await key('F6');
      const enemy=page.locator('.enemy-roster [data-a="unit"]').first();
      if(device.hasTouch)await enemy.tap();else await enemy.click();
      const enemyName=await enemy.locator('.roster-name').textContent();
      await key('F6');
      await key('v');
      await expect(page.locator('dialog.unit-popup h2')).toHaveText(enemyName);
      await key('v');
      await expect(selected(page,'enemy')).toHaveCount(1);
      await key('Backspace');
      await expect(selected(page,'enemy')).toHaveCount(0);
      await page.reload();
      await activate(page,'[data-a="continue"]');
      await expect(page.locator(board)).toBeFocused();
      await battleSave(page,true);
      await page.reload();
      await activate(page,'[data-a="continue"]');
      await expect(page.locator(board)).toBeFocused();
      const before=await battleSave(page);
      await key('g');
      await key('1');
      await point(page,[5,5]);
      await key('Enter');
      await expect(page.locator('[data-a="confirmattack"]')).toBeVisible();
      await key('Backspace');
      await expect(page.locator('[data-a="confirmattack"]')).toHaveCount(0);
      await key('Enter');
      await expect(page.locator('[data-a="confirmattack"]')).toBeVisible();
      await page.keyboard.down('Enter');
      await page.keyboard.down('Enter');
      await page.keyboard.up('Enter');
      await expect.poll(async()=>(await battleSave(page)).revision).toBe(before.revision+1);
      await expect(page.locator('[data-a="confirmattack"]')).toHaveCount(0);
      await page.reload();
      const direct=page.locator('[data-a="direct-picker"]').first();
      if(device.hasTouch)await direct.tap();else await direct.click();
      await page.locator('[data-value="M40:normal:2"]').click();
      await activate(page,'[data-a="prepare"]');
      const boss=page.locator('.enemy-roster [data-a="unit"]').filter({hasText:'ジェネシオン'}).first();
      if(device.hasTouch)await boss.tap();else await boss.click();
      await key('F6');
      await key('v');
      await expect(page.locator('dialog.unit-popup h2')).toHaveText('ジェネシオン');
      await activate(page,'dialog.unit-popup [data-unit-tab]:last-child');
      await expect(page.locator('dialog.unit-popup [data-unit-panel]:visible')).toContainText('地上・空中');
      await key('Backspace');
      await expect(selected(page,'enemy')).toHaveCount(1);
      console.log(name+' keyboard-only deployment, commands, cancellation, settings and mixed enemy inspection passed');

    }finally{await context.close();}
  }
}finally{await browser.close();}
