import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, devices, expect } from '@playwright/test';

const browser=await chromium.launch(process.env.MONSTER_WARS_CHROMIUM?{executablePath:process.env.MONSTER_WARS_CHROMIUM}:undefined);
const url=pathToFileURL(resolve('dist/monster-wars-release/index.html')).href;

try{
  for(const layout of ['standard','map']){
    const context=await browser.newContext({...devices['Pixel 7 landscape'],offline:true});
    try{
      const page=await context.newPage();
      const cdp=await context.newCDPSession(page);
      await page.goto(url);
      if(layout==='map')await page.getByRole('button',{name:'マップ全画面',exact:true}).tap();
      for(const label of ['新規開始','編成へ進む','配置へ','出撃'])await page.getByRole('button',{name:label,exact:true}).tap();
      const field=page.locator('.battle-field');
      const pane=field.locator('.board-scroller');
      await expect(page.locator('[data-a="launch"]')).toHaveCount(0);
      await expect(pane).toBeVisible();
      const initial=await pane.boundingBox();
      const cx=Math.round(initial.x+initial.width/2);
      const cy=Math.round(initial.y+initial.height/2);
      const read=()=>pane.evaluate((el,[x,y])=>{
        const frame=el.querySelector('.board-frame'),board=frame.querySelector('.board');
        const rect=board.getBoundingClientRect(),cell=parseFloat(frame.style.getPropertyValue('--cell'));
        return {cell,x:(x-rect.left)/cell,y:(y-rect.top)/cell,left:el.scrollLeft,top:el.scrollTop};
      },[cx,cy]);
      const touch=(type,spread)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:spread?[{x:cx-spread,y:cy,id:1},{x:cx+spread,y:cy,id:2}]:[]});
      const pinch=async(from,to)=>{
        await touch('touchStart',from);
        for(let i=1;i<=5;i++)await touch('touchMove',Math.round(from+(to-from)*i/5));
        await touch('touchEnd');
      };
      const before=await read();
      const commandsBefore=await field.locator('.map-unit-menu').count();
      await pinch(28,73);
      await expect.poll(async()=>(await read()).cell).toBeGreaterThan(before.cell*1.4);
      const larger=await read();
      // A centered pinch preserves the world point wherever the enlarged board can scroll.
      assert.ok(Math.abs(larger.x-before.x)<.36&&Math.abs(larger.y-before.y)<.36,JSON.stringify({layout,before,larger}));
      assert.equal(await field.locator('.map-unit-menu').count(),commandsBefore,'pinch should not select a unit');
      await pinch(73,30);
      await expect.poll(async()=>(await read()).cell).toBeLessThan(larger.cell*.8);
      assert.equal(await field.locator('.map-unit-menu').count(),commandsBefore,'release should not activate a command');
      const layoutClass=await page.locator('.battle-workspace').getAttribute('class');
      assert.equal(layoutClass.includes('map-full'),layout==='map');
      console.log('Android two-finger map pinch:',layout);
    }finally{await context.close();}
  }
}finally{await browser.close();}
