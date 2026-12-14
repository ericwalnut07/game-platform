import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, devices, expect } from '@playwright/test';

const browser=await chromium.launch(process.env.MONSTER_WARS_CHROMIUM?{executablePath:process.env.MONSTER_WARS_CHROMIUM}:undefined);
const url=pathToFileURL(resolve('dist/monster-wars-release/index.html')).href;
const click=(page,name)=>page.getByRole('button',{name,exact:true}).click();
try{
  for(const profile of [{viewport:{width:1280,height:800}},devices['Pixel 7 landscape']]){
    const context=await browser.newContext({...profile,offline:true,acceptDownloads:true});
    try{
      const page=await context.newPage(),errors=[],requests=[];
      page.on('pageerror',error=>errors.push(error.message));
      page.on('request',request=>{if(/^https?:/.test(request.url()))requests.push(request.url());});
      await page.goto(url);
      await expect(page.getByText('オフライン完成版',{exact:true})).toBeVisible();
      await expect(page.locator('[data-a="direct-picker"],[data-a="preview-open"],[data-a="vfx-open"]')).toHaveCount(0);
      await click(page,'新規開始');
      await expect(page.locator('.mission')).toHaveCount(40);
      await expect(page.locator('.mission[data-value="M02"]')).toBeDisabled();
      const final=page.locator('.mission[data-value="M40"]');
      for(const [difficulty,text] of [['hard','推奨Lv 40 ／ 未解禁 ／ 8280 EXP'],['inferno','推奨Lv 60 ／ 未解禁 ／ 23670 EXP']]){
        const tab=page.locator('[data-a="difficulty"][data-value="'+difficulty+'"]');
        if(profile.hasTouch)await tab.tap();else await tab.click();
        await expect(final).toBeDisabled();await expect(final).toContainText(text);
      }
      await expect(page.locator('.mission-detail')).toContainText('Normalクリア数 0 / 40');
      await page.locator('[data-a="difficulty"][data-value="normal"]').click();
      await click(page,'編成へ進む');
      await click(page,'配置へ');
      await click(page,'出撃');
      await expect(page.locator('.battle-field')).toBeFocused();
      const ally=page.locator('.ally-roster [data-a="unit"][aria-pressed="true"]');
      await page.keyboard.press('v');
      await expect(page.locator('dialog.unit-popup h2')).toHaveText(await ally.locator('.roster-name').textContent());
      await page.keyboard.press('Backspace');
      // Wait for the close handler to remove the dialog and restore map focus before pressing P.
      await expect(page.locator('dialog.unit-popup')).toHaveCount(0);
      await expect(page.locator('.battle-field')).toBeFocused();
      await expect(page.locator('.battle-art[data-entity][data-art-facing]').first()).toBeVisible();
      await page.keyboard.press('p');
      await expect(page.locator('.battle-field')).not.toBeFocused();
      await page.keyboard.press('p');
      await expect(page.locator('.battle-field')).toBeFocused();
      await page.reload();
      await click(page,'戦闘を再開');
      await expect(page.locator('.battle-field')).toBeFocused();
      // A save from the previous rules can already have all Normal wins and no Hard wins.
      // Import that shape using the public UI and confirm no extra playthrough is required.
      const progress=await page.evaluate(()=>new Promise((resolve,reject)=>{
        const req=indexedDB.open('monster-wars-official-v2',1);
        req.onerror=()=>reject(req.error);
        req.onsuccess=()=>{
          const db=req.result;
          const data=db.transaction('local','readonly').objectStore('local').get('progress');
          data.onsuccess=()=>{db.close();resolve(data.result);};
          data.onerror=()=>{db.close();reject(data.error);};
        };
      }));
      const {checksum:_,...existing}=progress;
      const campaign={...existing.payload.campaign,wins:Object.fromEntries(Array.from({length:40},(_,i)=>[
        'normal:M'+String(i+1).padStart(2,'0'),1,
      ]))};
      const olderSave={...existing,payload:{campaign}};
      let checksum=2166136261;
      for(const ch of JSON.stringify(olderSave).split(''))checksum=Math.imul(checksum^ch.charCodeAt(0),16777619);
      await page.reload();
      page.once('dialog',dialog=>dialog.accept());
      await page.locator('#import').setInputFiles({name:'normal-cleared.json',mimeType:'application/json',
        buffer:Buffer.from(JSON.stringify({...olderSave,checksum:(checksum>>>0).toString(16)}))});
      await expect(page.getByRole('button',{name:'作戦司令部',exact:true})).toBeVisible();
      await click(page,'作戦司令部');
      const inferno=page.locator('[data-a="difficulty"][data-value="inferno"]');
      if(profile.hasTouch)await inferno.tap();else await inferno.click();
      await expect(page.locator('.mission:not(:disabled)')).toHaveCount(40);
      await expect(final).toContainText('推奨Lv 60 ／ 初回 ／ 23670 EXP');
      assert.deepEqual(errors,[]);
      assert.deepEqual(requests,[]);
    }finally{await context.close();}
  }
  console.log('Standalone release PC and Android landscape: 40-stage menu including M40 rewards and gate, keyboard, sprite, offline save resume and no developer entry points passed');
}finally{await browser.close();}
