import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium,devices,expect } from '@playwright/test';

const url=pathToFileURL(resolve('dist/monster-wars-release/index.html')).href;
const browser=await chromium.launch(process.env.MONSTER_WARS_CHROMIUM?{executablePath:process.env.MONSTER_WARS_CHROMIUM}:undefined);
try{
  for(const [name,device] of [['desktop',{viewport:{width:1280,height:800}}],['Android landscape',devices['Pixel 7 landscape']]]){
    const context=await browser.newContext({...device,offline:true});
    try{
      const page=await context.newPage();
      const errors=[];page.on('pageerror',error=>errors.push(error.message));
      const press=l=>device.hasTouch?l.tap():l.click();
      const button=(label,scope=page)=>scope.getByRole('button',{name:label,exact:true});
      const dialog=page.getByRole('dialog',{name:'情報録',exact:true});
      const search=dialog.getByRole('searchbox',{name:'情報録を検索'});
      const open=async(scope)=>{
        await press(scope.getByText('オプション',{exact:true}));
        await press(button('情報録',scope));await expect(dialog).toBeVisible();
        assert.ok(await dialog.evaluate(d=>d.scrollWidth<=d.clientWidth+1&&d.getBoundingClientRect().bottom<=innerHeight));
      };
      const close=async()=>{await press(button('閉じる',dialog));await expect(dialog).toHaveCount(0);};
      await page.goto(url);
      await expect(button('情報録')).toHaveCount(0);
      await open(page.locator('header'));
      await search.fill('築城工兵');const army=dialog.locator('[data-record="fortEngineer"]');
      await expect(army).toContainText('HP 130');
      await press(army.locator('summary'));await expect(army).toContainText('陣地構築');
      await press(button('敵',dialog));await search.fill('ジェネシオン');await expect(dialog.locator('[data-record="B04"]')).toBeVisible();
      await press(button('武装',dialog));await dialog.getByRole('combobox',{name:'情報録の分類'}).selectOption('砲撃');await search.fill('重戦車砲');
      await expect(dialog.locator('[data-record="heavy"]')).toBeVisible();
      await dialog.getByRole('combobox',{name:'情報録の分類'}).selectOption('爆撃');await search.fill('W20');
      const cluster=dialog.locator('[data-record="W20"]');
      await press(cluster.locator('summary'));await expect(cluster.locator('dd').filter({hasText:/^2 ／ Hard M20/})).toBeVisible();
      await press(button('追加装備',dialog));await search.fill('P23');
      const ammo=dialog.locator('[data-record="P23"]');
      await press(ammo.locator('summary'));await expect(ammo).toContainText('弾薬+2');await expect(ammo).toContainText('編成COST 0');
      await press(button('功績',dialog));await search.fill('築城工兵');
      const merit=dialog.locator('[data-record="fortEngineer"]');await press(merit.locator('summary'));await expect(merit).toContainText('5 → 15 → 29 → 48 → 72');
      for(const name of ['攻撃種別','付随効果','追加装備','マガジン','育成・難易度']){
        await press(button(name,dialog));await expect(dialog.locator('.info-record-card').first()).toBeVisible();
      }
      await press(button('マガジン',dialog));await search.fill('MG09');const mg=dialog.locator('[data-record="MG09"]');
      await press(mg.locator('summary'));await expect(mg).toContainText('DEF無視＋60pt');
      await search.fill('該当なし123');await expect(dialog.getByText('一致する項目がありません。')).toBeVisible();
      await close();
      if(device.hasTouch)await press(button('マップ全画面'));
      await press(button('新規開始'));
      await open(page.locator('.command-options'));await close();
      for(const label of ['編成へ進む','配置へ','出撃'])await press(button(label));
      const map=page.locator('.battle-field');await expect(map).toBeVisible();
      await open(page.locator('.battle-workspace'));await press(button('付随効果',dialog));await search.fill('陣地構築');
      const fort=dialog.locator('[data-record="fortify"]');await press(fort.locator('summary'));await expect(fort).toContainText('ATK×7');
      await close();await expect(map).toBeVisible();
      assert.deepEqual(errors,[]);
      console.log(name+' options, canonical entries, search, and return to battle passed');
    }finally{await context.close();}
  }
}finally{await browser.close();}
