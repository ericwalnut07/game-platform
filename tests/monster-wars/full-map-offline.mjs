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
        Object.assign(tank,{at:[5,prepare==='silent'?6:8],facing:0,main:true,move:true,moved:0,usedMovement:false,automatic:false});
        Object.assign(infantry,{at:[7,8],main:true,move:true,automatic:false});
        Object.assign(apc,{at:[9,8],main:true,move:true,automatic:false});
        enemy.at=[5,5];
        if(prepare==='silent')enemy.hp=1;
        if(prepare==='fort'||prepare==='fort-auto'){
          Object.assign(infantry,{model:'fortEngineer',atk:55,weapons:['fortGun','fortify'],capacity:{fortify:3},ammo:{fortify:3},at:[7,8]});
          Object.assign(tank,{at:[4,8]});
          Object.assign(apc,{at:[10,8]});
          if(prepare==='fort-auto'){
            Object.assign(infantry,{automatic:true,move:false,weapons:['fortify']});
            Object.assign(tank,{at:[9,7],automatic:true,main:false});
            Object.assign(apc,{at:[12,8]});
            Object.assign(enemy,{model:'R02',weapons:['armSoldoGun'],at:[7,5],atk:55,facing:2});
          }
        }
        if(prepare==='orders'){
          Object.assign(tank,{automatic:true});
          Object.assign(infantry,{automatic:true});
          Object.assign(apc,{automatic:false,order:{kind:'focus',target:enemy.id}});
          for(const [model,at] of [['facility',[3,6]],['transport',[9,6]]]){
            const {order:_,automatic:_automatic,...objective}=apc;
            b.units.push({...objective,id:model,model,at,main:false,move:false,weapons:[],ammo:{},capacity:{}});
          }
        }
        if(prepare==='valneck'){
          Object.assign(tank,{model:'heavy',weapons:['heavy'],at:[8,8],facing:0,ammo:{},capacity:{}});
          Object.assign(infantry,{at:[5,6]});
          Object.assign(apc,{at:[11,7]});
          Object.assign(enemy,{model:'valneck',at:[6,10],weapons:['valneckLongArm','valneckJaw','valneckBeam']});
        }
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
      await press(button('新規開始'));
      const commandOptions=page.locator('.command-options');
      await press(commandOptions.locator('summary'));
      await press(button('戻る',commandOptions));
      await expect(button('作戦司令部')).toBeVisible();
      await expect(button('新規開始')).toHaveCount(0);
      const returnToCommand=async(where)=>{
        await press(button('戻る',where));await expect(button('作戦司令部')).toBeVisible();
        await press(button('作戦司令部'));await expect(button('編成へ進む')).toBeVisible();
      };
      await press(button('作戦司令部'));
      if(!device.hasTouch){
        const header=page.locator('header');
        await press(button('兵種育成'));await returnToCommand(header);
        await press(button('図鑑'));await returnToCommand(header);
        await press(button('編成へ進む'));await press(button('お気に入り編成'));await returnToCommand(header);
        await press(button('編成へ進む'));await press(commandOptions.locator('summary'));await returnToCommand(commandOptions);
        await press(button('編成へ進む'));await press(button('配置へ'));
        const setupOptions=field.locator('..').locator('[data-menu="options"]');
        await press(setupOptions.locator('summary'));await returnToCommand(setupOptions);
      }
      for(const label of ['編成へ進む','配置へ','出撃'])await press(button(label));
      await expect(page.locator('.map-full')).toBeVisible();
      await expect(page.locator('.battle-sidebar')).toHaveCount(0);
      await expect(popup).toHaveCount(0);
      await expect(options).not.toHaveAttribute('open','');
      const viewport=page.viewportSize(),box=await field.boundingBox();
      assert.ok(box.width>=viewport.width-2&&box.height>=viewport.height-2,JSON.stringify({viewport,box}));
      const autoRound=field.locator('.map-auto-round');
      await expect(autoRound).toHaveCount(0);
      const initial=await battleSave(page);
      const first=initial.units.find(u=>u.side==='player');
      const firstTile=map(first.at), round=field.locator('.map-round');
      await expect(round).toHaveText(initial.round+' / 12');
      const roundBox=await round.boundingBox();
      assert.ok(roundBox.x-box.x<=20&&roundBox.y-box.y<=20);
      await expect(firstTile).toHaveClass(/mode-ground-manual/);
      const held=field.locator('.sprite[data-hold-unit="'+first.id+'"] .marker').first();
      const cdp=device.hasTouch?await context.newCDPSession(page):null;
      const hold=async(ms,dx=0)=>{
        await held.scrollIntoViewIfNeeded();
        const rect=await held.boundingBox();
        const x=Math.round(rect.x+rect.width/2),y=Math.round(rect.y+rect.height/2);
        if(cdp){
          const touch=(type,points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points});
          await touch('touchStart',[{x,y}]);
          if(dx)await touch('touchMove',[{x:x+dx,y}]);
          await page.waitForTimeout(ms);
          await touch('touchEnd',[]);
        }else{
          await page.mouse.move(x,y);await page.mouse.down();
          if(dx)await page.mouse.move(x+dx,y);
          await page.waitForTimeout(ms);await page.mouse.up();
        }
      };
      await hold(100);
      assert.equal((await battleSave(page)).revision,initial.revision,'A normal tap toggled automation');
      await hold(1100,20);
      assert.equal((await battleSave(page)).revision,initial.revision,'Panning toggled automation');
      await hold(1100);
      await expect.poll(async()=>(await battleSave(page)).units.filter(u=>u.side==='player'&&u.automatic).length).toBe(1);
      await expect(firstTile).toHaveClass(/mode-ground-auto/);
      await expect(field.locator('.board-outline.mode-ground-auto').first()).toHaveCSS('box-shadow',/109, 218, 136/);
      await expect(popup).toHaveCount(0);
      await expect(autoRound).toBeEnabled();
      await open();
      await press(button('オート/マニュアル切替',options));
      await expect(options.locator('.map-options-info button')).toHaveText(['全員オート','全員マニュアル']);
      await options.locator('[data-vfx-mode]').selectOption('off');
      await open();
      const mixed=await battleSave(page);
      await press(autoRound);
      await expect.poll(async()=>{
        const b=await battleSave(page),unit=b.units.find(u=>u.id===first.id);
        return [b.round,b.side,b.automation??null,unit.main,unit.move];
      }).toEqual([mixed.round,'player',null,false,false]);
      assert.deepEqual((await battleSave(page)).units.filter(u=>u.side==='player'&&!u.automatic),
        mixed.units.filter(u=>u.side==='player'&&!u.automatic),'Manual units acted during the auto batch');
      await expect(autoRound).toBeDisabled();
      await open();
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
      const barBox=await popup.boundingBox();
      assert.ok(box.y+box.height-barBox.y-barBox.height<=20,'Action bar is not fixed at the bottom');
      const title=popup.locator('.map-model-name');
      await expect(title).toHaveText('標準戦車');
      const titleBox=await title.boundingBox(), attackBox=await button('攻撃',popup).boundingBox();
      assert.ok(titleBox.x+titleBox.width<=attackBox.x);
      assert.ok(Math.abs(titleBox.y+titleBox.height/2-attackBox.y-attackBox.height/2)<8);
      // Repeat the board press after the first tap opened the action bar.
      const unitTap=unit=>press(field.locator('[data-a="map-actor"][data-value="'+unit.id+'"].sprite .marker').first());
      const dialog=page.getByRole('dialog');
      await page.waitForTimeout(850);
      await unitTap(tank);
      await expect(dialog).toHaveCount(0);
      await unitTap(tank);
      await expect(dialog.getByRole('heading',{name:'標準戦車',exact:true})).toBeVisible();
      await expect(dialog.getByRole('button',{name:'能力・相性',exact:true})).toBeVisible();
      await expect(dialog.getByRole('button',{name:'武装',exact:true})).toBeVisible();
      const dialogBox=await dialog.boundingBox();
      assert.ok(Math.abs(dialogBox.x+dialogBox.width/2-viewport.width/2)<3);
      assert.ok(Math.abs(dialogBox.y+dialogBox.height/2-viewport.height/2)<3);
      await press(button('閉じる',dialog));await expect(dialog).toHaveCount(0);
      await expect(popup).toHaveAttribute('data-unit',tank.id);
      await unitTap(infantry);
      await expect(dialog).toHaveCount(0);
      await unitTap(enemy);
      await expect(dialog).toHaveCount(0);
      await unitTap(enemy);
      await expect(dialog.getByRole('heading',{name:'グラッカー',exact:true})).toBeVisible();
      await press(button('閉じる',dialog));await expect(dialog).toHaveCount(0);
      await expect(popup).toHaveCount(0);
      assert.equal((await battleSave(page)).revision,start.revision,'Inspection changed battle state');
      await select(tank);
      await press(button('移動',popup));
      await expect(map([5,7])).toHaveClass(/move/);
      const cancel=await button('取り消す',popup).boundingBox();
      const moveBar=await popup.boundingBox();
      assert.ok(Math.abs(cancel.y+cancel.height/2-moveBar.y-moveBar.height/2)<5);
      assert.ok(box.y+box.height-moveBar.y-moveBar.height<=20);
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
      const count=field.locator('.damage-number[data-target="'+enemy.id+'"]');
      const before=await battleSave(page);
      await press(map(enemy.at));
      await expect(count).toHaveCount(0);
      await expect(map(enemy.at)).toHaveClass(/tap-confirm/);
      assert.equal((await battleSave(page)).revision,before.revision);
      assert.equal((await battleSave(page)).units[3].hp,enemy.hp);
      await press(map(enemy.at));
      await expect(count).toBeVisible();
      await expect(dialog).toHaveCount(0);
      await expect(count).toHaveAttribute('data-cell',String(enemy.at));
      const remainingHp=(await battleSave(page)).units[3].hp;
      assert.ok(remainingHp<enemy.hp);
      await expect(count).toHaveText('−'+(enemy.hp-remainingHp));
      assert.equal(await count.evaluate(el=>getComputedStyle(el).animationDuration),'0.6s');
      await expect(count).toHaveCount(0,{timeout:2000});
      await expect(popup).toHaveCount(0);

      await select(infantry);
      const guard=await battleSave(page);
      await press(button('防御',popup));
      await expect.poll(async()=>(await battleSave(page)).units[1].guarding).toBeTruthy();
      await expect.poll(async()=>(await battleSave(page)).revision).toBe(guard.revision+1);
      await expect(popup).toHaveCount(0);
      await select(apc);
      await press(button('待機',popup));
      await expect.poll(async()=>{
        const b=await battleSave(page);return [b.round,b.side];
      }).toEqual([start.round+1,'player']);
      await expect(round).toHaveText((start.round+1)+' / 12');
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
      await press(page.locator('[data-menu="options"] summary'));
      const damageToggle=page.getByRole('checkbox',{name:'ダメージ表記'});
      await expect(damageToggle).toBeChecked();
      await press(damageToggle);
      await expect(damageToggle).not.toBeChecked();
      await battleSave(page,'silent');
      await page.reload();
      await resume();
      const standardOptions=page.locator('[data-menu="options"] summary');
      await press(standardOptions);
      await expect(page.getByRole('checkbox',{name:'ダメージ表記'})).not.toBeChecked();
      await press(standardOptions);
      const standardBefore=await battleSave(page);
      // On the standard layout the same scheduler ends a turn after all three units Wait.
      for(const unit of standardBefore.units.filter(u=>u.side==='player')){
        await press(page.locator('button[data-a="unit"][data-value="'+unit.id+'"]').first());
        await press(button('待機'));
      }
      await expect.poll(async()=>{
        const b=await battleSave(page);return [b.round,b.side];
      }).toEqual([standardBefore.round+1,'player']);
      await battleSave(page,'silent');
      await page.reload();await resume();
      await page.evaluate(()=>{
        window.damageBadges=0;
        new MutationObserver(records=>{
          for(const {addedNodes} of records)for(const node of addedNodes){
            if(node instanceof HTMLElement)window.damageBadges+=Number(node.matches('.damage-number'))+node.querySelectorAll('.damage-number').length;
          }
        }).observe(document.querySelector('#app'),{childList:true,subtree:true});
      });
      const silentBefore=await battleSave(page);
      await press(page.locator('button[data-a="weapon"]:enabled').first());
      await press(page.locator('button[data-a="target"][data-value^="ground,5,5,"]').first());
      await press(page.locator('button[data-a="confirmattack"]'));
      await expect.poll(async()=>(await battleSave(page)).units[3].hp).toBeLessThan(silentBefore.units[3].hp);
      assert.equal(await page.evaluate(()=>window.damageBadges),0);
      if(!(await battleSave(page)).result){
        page.once('dialog',dialog=>dialog.accept());
        await press(standardOptions);
        await press(button('撤退'));
      }
      await expect(page.locator('.result-screen')).toBeVisible();
      const finished=await battleSave(page);
      await press(button('戻る',page.locator('.result-actions')));
      await expect(button('戦闘結果を表示')).toBeVisible();
      await press(button('戦闘結果を表示'));
      await expect(page.locator('.result-screen')).toBeVisible();
      assert.equal((await battleSave(page)).revision,finished.revision);
      assert.deepEqual(errors,[]);
      console.log('Full-map preferences, taps, overlays and unchanged standard layout:',name);
      const duel=await browser.newContext({...device,offline:true});
      try{
        const view=await duel.newPage();
        const find=label=>button(label,view);
        await view.goto(url);
        await press(find('マップ全画面'));
        await press(find('新規開始'));
        for(const label of ['編成へ進む','配置へ','出撃'])await press(find(label));
        await battleSave(view,'valneck');
        await view.reload();await press(find('戦闘を再開'));
        const onMap=at=>view.locator('.cell[data-value="'+at+'"]');
        const piece=view.locator('.sprite[data-hold-unit] .marker.player').first();
        const aimBar=view.locator('.map-unit-menu');
        const takeAim=async()=>{
          await press(find('攻撃'));
          await press(aimBar.getByRole('button',{name:/重戦車砲/}));
        };
        const tankArt=view.locator('.battle-art[data-model="heavy"]');
        await expect(tankArt).toHaveAttribute('data-art-facing','NE');
        await expect(tankArt).toHaveClass(/art-heavy-NE/);
        await press(piece);await takeAim();
        await expect(aimBar.locator('.aim-conditions')).toContainText('前方・側方（実際の向き ↗）');
        await expect(aimBar.getByRole('status')).toHaveText('射程・射線・向き・対象層を満たすマスがありません');
        await expect(onMap([6,10])).not.toHaveClass(/target/);
        await press(find('取り消す'));
        await press(find('移動'));
        await press(onMap([8,8]));
        await press(find('↖'));
        await press(onMap([8,8]));
        await expect.poll(async()=>(await battleSave(view)).units[0].facing).toBe(3);
        await expect(tankArt).toHaveAttribute('data-art-facing','NW');
        await expect(tankArt).toHaveClass(/art-heavy-NW/);
        await press(piece);await takeAim();
        await expect(onMap([6,10])).toHaveClass(/target/);
        await press(onMap([6,10]));
        await expect(aimBar.locator('.map-aim-preview').last()).toContainText('地上 ヴァルネック');
        await press(onMap([6,10]));
        await expect.poll(async()=>(await battleSave(view)).units[3].hp).toBeLessThan(150);
        await expect(tankArt).toHaveClass(/art-heavy-NW/);
        console.log('Heavy tank turning and hitting a shared-layer Valneck square:',name);
      }finally{await duel.close();}

      const construction=await browser.newContext({...device,offline:true});
      try{
        const view=await construction.newPage();
        const find=label=>button(label,view);
        await view.goto(url);
        await press(find('マップ全画面'));
        await press(find('新規開始'));
        for(const label of ['編成へ進む','配置へ','出撃'])await press(find(label));
        const onMap=at=>view.locator('.cell[data-value="'+at+'"]');
        const aimBar=view.locator('.map-unit-menu');
        await battleSave(view,'fort');
        await view.reload();await press(find('戦闘を再開'));
        await press(view.locator('.sprite[data-entity="P05"] .marker'));await press(find('攻撃'));
        await press(aimBar.getByRole('button',{name:/陣地構築/}));
        await press(onMap([7,7]));
        await expect(aimBar.locator('.map-aim-preview').last()).toContainText('陣地2×2 ／ HP 385');
        await expect(view.locator('.board-outline.area')).toHaveCount(4);
        await press(onMap([7,7]));
        const perimeter=view.locator('.fort-perimeter[data-fort="7,7"]');
        await expect(perimeter).toBeVisible();
        await expect(perimeter).toHaveCSS('border-top-color','rgb(232, 173, 255)');
        await expect(onMap([8,8])).toHaveAttribute('aria-label',/構築陣地 2×2.*HP 385\/385/);
        await expect(view.locator('.fort-hp')).toHaveText('陣地 385/385');
        await view.reload();await press(find('戦闘を再開'));
        await expect(perimeter).toBeVisible();
        await expect(onMap([8,8])).toHaveAttribute('aria-label',/HP 385\/385/);
        console.log('Constructed and reloaded a single 2×2 fortification perimeter:',name);

        const autoContext=await browser.newContext({...device,offline:true});
        try{
          const auto=await autoContext.newPage(), choose=label=>button(label,auto);
          await auto.goto(url);
          for(const label of ['マップ全画面','新規開始','編成へ進む','配置へ','出撃'])await press(choose(label));
          await battleSave(auto,'fort-auto');
          await auto.reload();await press(choose('戦闘を再開'));
          await press(choose('オート行動実行'));
          await expect.poll(async()=>{
            const b=await battleSave(auto);
            const tank=b.units.find(u=>u.model==='tank');
            const fort=Object.entries(b.fortifications??{}).find(([,f])=>f.size===2&&f.side==='player');
            if(!fort||!tank)return false;
            const [x,y]=fort[0].split(',').map(Number);
            const [tx,ty]=tank.at;
            return tx>=x&&tx<=x+1&&ty>=y&&ty<=y+1&&!(tx===9&&ty===7);
          }).toBe(true);
          await expect(auto.locator('.fort-perimeter')).toHaveCount(1);
          console.log('Auto constructed and moved nearby tank into protection:',name);
        }finally{await autoContext.close();}
      }finally{await construction.close();}

      for(const full of [true,false]){
        const tactics=await browser.newContext({...device,offline:true});
        try{
          const view=await tactics.newPage(), choose=label=>button(label,view);
          const inOptions=()=>view.locator('.map-options');
          const byAction=(key,val)=>view.locator('[data-a="'+key+'"][data-value="'+val+'"]');
          const openOrders=async()=>{
            if(full&&!await inOptions().getAttribute('open').then(x=>x!==null))await press(inOptions().locator('summary'));
            await press(choose('作戦指示'));
          };
          const receipt=async()=>{const b=await battleSave(view);return b.units.filter(v=>v.side==='player'&&!['facility','transport'].includes(v.model)).map(v=>v.order??null);};
          await view.goto(url);
          if(full)await press(choose('マップ全画面'));
          for(const label of ['新規開始','編成へ進む','配置へ','出撃'])await press(choose(label));
          const before=await battleSave(view,'orders'), enemy=before.units.find(v=>v.side==='enemy');
          await view.reload();await press(choose('戦闘を再開'));
          await openOrders();
          await press(choose('全体指示（オート2機）'));
          await press(choose('集中攻撃'));
          if(full)await expect(inOptions()).not.toHaveAttribute('open','');
          await press(byAction('map','5,5'));
          const focus={kind:'focus',target:enemy.id};
          await expect.poll(receipt).toEqual([focus,focus,focus]);
          if(full)await press(inOptions().locator('summary'));
          await press(choose('護衛'));
          // The guardee, itself automatic, holds position while the other auto unit escorts it.
          const lead=before.units.find(v=>v.model==='tank');
          await press(byAction('map','5,8'));
          await expect.poll(receipt).toEqual([{kind:'guardPoint',at:[5,8]},{kind:'guard',target:lead.id},focus]);
          if(full)await press(inOptions().locator('summary'));
          await press(choose('護衛'));
          await press(byAction('map','6,8'));
          const point={kind:'guardPoint',at:[6,8]};
          await expect.poll(receipt).toEqual([point,point,focus]);
          if(full)await press(inOptions().locator('summary'));
          await press(choose('護衛'));
          await press(byAction('map','4,7'));
          const facility={kind:'guard',target:'facility'};
          await expect.poll(receipt).toEqual([facility,facility,focus]);
          if(full)await press(inOptions().locator('summary'));
          await press(choose('護衛'));
          await press(byAction('order-target','transport').filter({visible:true}));
          const transport={kind:'guard',target:'transport'};
          await expect.poll(receipt).toEqual([transport,transport,focus]);
          if(full)await press(inOptions().locator('summary'));
          await press(choose('護衛'));
          await press(byAction('map','6,8'));
          await expect.poll(receipt).toEqual([point,point,focus]);
          await view.reload();await press(choose('戦闘を再開'));
          await expect(byAction('map','6,8')).toHaveAttribute('aria-label',/護衛地点/);
          await openOrders();
          await press(choose('個別指示'));
          await press(byAction('order-unit',lead.id));
          await press(choose('自由行動'));
          await expect.poll(receipt).toEqual([{kind:'free'},point,focus]);
          console.log('Applied group focus, escort or point; saved and reloaded point; kept manual orders:',name,full?'full map':'standard');
        }finally{await tactics.close();}
      }

    }finally{await context.close();}
  }
}finally{await browser.close();}
