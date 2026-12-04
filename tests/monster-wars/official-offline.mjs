import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, devices } from '@playwright/test';

const browser=await chromium.launch(process.env.MONSTER_WARS_CHROMIUM?{executablePath:process.env.MONSTER_WARS_CHROMIUM}:undefined);
const url=pathToFileURL(resolve('dist/monster-wars-official-internal/index.html')).href;
const prototype=pathToFileURL(resolve('dist/monster-wars-offline/index.html')).href;
const click=(page,name)=>page.getByRole('button',{name,exact:true}).click();
const fixture=(name,save)=>({name,mimeType:'application/json',buffer:Buffer.from(JSON.stringify(save))});
function inspect(page,db,write){
  return page.evaluate(({db,write})=>new Promise((resolve,reject)=>{
    const q=indexedDB.open(db,1);
    q.onerror=()=>reject(q.error);
    q.onsuccess=()=>{
      const connection=q.result;
      const tx=connection.transaction('local',write===undefined?'readonly':'readwrite'), store=tx.objectStore('local');
      const req=write===undefined?store.get('progress'):store.put(write,'progress');
      tx.onabort=()=>{connection.close();reject(tx.error);};
      tx.oncomplete=()=>{connection.close();resolve(req.result);};
    };
  }),{db,write});
}
try {
  for(const device of [{viewport:{width:1280,height:800}},devices['Pixel 7 landscape']]){
    const context=await browser.newContext({...device,offline:true});
    try {
      const page=await context.newPage();
      page.on('dialog',dialog=>dialog.accept());
      await page.goto(prototype);
      await click(page,'新規開始');
      await page.locator('[data-value="MVP01"]').waitFor();
      const before=await inspect(page,'monster-wars');
      await page.goto(url);
      await page.getByText('正式版・内部開発ビルド',{exact:true}).waitFor();
      await click(page,'新規開始');
      await page.locator('[data-value="M01"]').waitFor();
      assert.equal(await page.locator('.mission').count(),40);
      assert.equal(await page.locator('[data-value="M02"]').isDisabled(),true);
      const fresh=await inspect(page,'monster-wars-official-v2');
      assert.equal(fresh.edition,'official');
      assert.equal(fresh.payload.campaign.xp,0);
      assert.deepEqual(fresh.payload.campaign.wins,{});
      const {checksum:_,...body}=structuredClone(fresh);
      body.payload.campaign.wins={'normal:M01':1,'normal:M02':1};
      let hash=2166136261;
      for(const code of JSON.stringify(body).split(''))hash=Math.imul(hash^code.charCodeAt(0),16777619);
      const completed={...body,checksum:(hash>>>0).toString(16)};
      await page.locator('#import').setInputFiles(fixture('completed.json',completed));
      await click(page,'作戦司令部');
      assert.equal(await page.locator('.mission[data-value="M40"]').isDisabled(),true);
      const normalBefore=await inspect(page,'monster-wars-official-v2');
      await click(page,'内部試遊・直接出撃');
      assert.equal(await page.locator('[data-a="direct-select"][data-value^="M03:"]').count(),3);
      for(const d of ['normal','hard','inferno']){
        await page.locator('[data-value="M40:'+d+'"]').click();
        await click(page,'配置へ');
        await click(page,'出撃');
        await page.getByRole('button',{name:'移動',exact:true}).waitFor();
        const m40=await inspect(page,'monster-wars-v2-direct-'+d+'-M40');
        assert.equal(m40.payload.battle.stage,1);
        assert.equal(m40.payload.battle.difficulty,d);
        await page.reload();
        await click(page,'内部試遊・直接出撃');
      }
      for(const d of ['normal','hard','inferno'])for(const stage of [1,2]){
        const option=page.locator('[data-value="M40:'+d+':'+stage+'"]');
        await option.click();
        await click(page,'配置へ');
        await click(page,'出撃');
        await page.getByRole('button',{name:'移動',exact:true}).waitFor();
        const battle=(await inspect(page,'monster-wars-v2-direct-'+d+'-M40-'+stage)).payload.battle;
        assert.equal(battle.stage,stage);
        assert.equal(battle.trialStage,stage);
        await page.reload();
        await click(page,'内部試遊・直接出撃');
        await option.click();
        await page.getByRole('button',{name:'移動',exact:true}).waitFor();
        await page.reload();
        await click(page,'内部試遊・直接出撃');
      }
      await page.locator('[data-value="M05:hard"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const airSortie=(await inspect(page,'monster-wars-v2-direct-hard-M05')).payload.battle;
      assert.ok(airSortie.units.some(unit=>unit.side==='player'&&['helicopter','lightHeli'].includes(unit.model)));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M07:normal"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const chapterOne=(await inspect(page,'monster-wars-v2-direct-normal-M07')).payload.battle;
      assert.equal(chapterOne.mission,'M07');
      assert.ok(chapterOne.units.some(unit=>unit.model==='K28'));
      assert.ok(chapterOne.units.some(unit=>unit.model==='K29'));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M10:normal"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const wingSortie=(await inspect(page,'monster-wars-v2-direct-normal-M10')).payload.battle;
      assert.ok(wingSortie.units.some(unit=>unit.model==='K14'));
      assert.ok(wingSortie.units.some(unit=>unit.model==='K15'));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M14:normal"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const bombSortie=(await inspect(page,'monster-wars-v2-direct-normal-M14')).payload.battle;
      assert.ok(bombSortie.units.some(unit=>unit.model==='K16'));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M15:normal"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const bossSortie=(await inspect(page,'monster-wars-v2-direct-normal-M15')).payload.battle;
      assert.ok(bossSortie.units.some(unit=>unit.model==='K22'));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M23:normal"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const thirdChapter=(await inspect(page,'monster-wars-v2-direct-normal-M23')).payload.battle;
      assert.ok(thirdChapter.units.some(unit=>unit.model==='K30'));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M02:hard"]').click();
      await page.getByRole('button',{name:'全展開',exact:true}).click();
      assert.ok(await page.locator('details.model-group[open]').count()>1);
      await page.locator('[data-change="model-category"]').selectOption('attribute');
      await page.getByRole('button',{name:'全展開',exact:true}).click();
      const available=(await inspect(page,'monster-wars-v2-direct-hard-M02')).payload.campaign.open;
      for(const category of ['group','cost','attribute','role','hp','atk','def','move']){
        await page.locator('[data-change="model-category"]').selectOption(category);
        await page.getByRole('button',{name:'全展開',exact:true}).click();
        const groups=await page.locator('details.model-group').evaluateAll(nodes=>nodes.map(node=>
          [...node.querySelectorAll('[data-a="add"]')].map(row=>row.dataset.value)));
        assert.deepEqual([...new Set(groups.flat())].sort(),available.filter(id=>!/^[WP]\d+$/.test(id)).sort());
        assert.ok(groups.every(group=>new Set(group).size===group.length));
        if(category==='role')assert.ok(groups.filter(group=>group.includes('helicopter')).length>1);
      }
      await page.locator('[data-change="model-direction"]').selectOption('desc');
      await page.getByRole('button',{name:'全折りたたみ',exact:true}).click();
      assert.equal(await page.locator('details.model-group[open]').count(),0);
      await page.locator('[data-change="gear"][data-kind="weapons"]').first().selectOption('');
      await click(page,'装備変更を適用');
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const trial=await inspect(page,'monster-wars-v2-direct-hard-M02');
      assert.equal(trial.payload.battle.difficulty,'hard');
      await click(page,'ユニット詳細');
      const popup=page.getByRole('dialog');
      await popup.getByText(/HP .* ATK .* DEF .* MOV/).waitFor();
      await popup.getByRole('button',{name:'武装',exact:true}).click();
      await popup.getByText(/残弾.*CD残り/).first().waitFor();
      await popup.getByRole('button',{name:'閉じる',exact:true}).click();
      await page.locator('.enemy-roster .roster-unit').first().click();
      await click(page,'ユニット詳細');
      await popup.getByRole('button',{name:'特殊・状態',exact:true}).click();
      await popup.getByText(/主行動/).waitFor();
      await popup.getByRole('button',{name:'閉じる',exact:true}).click();
      assert.deepEqual(await inspect(page,'monster-wars-v2-direct-hard-M02'),trial);
      assert.deepEqual(trial.payload.campaign.roster[0].weapons,[]);
      assert.deepEqual(await inspect(page,'monster-wars-official-v2'),normalBefore);
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M02:hard"]').click();
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      assert.deepEqual(await inspect(page,'monster-wars-v2-direct-hard-M02'),trial);
      await page.locator('[data-menu="options"] summary').click();
      await click(page,'撤退');
      await page.getByRole('heading',{name:'内部試遊結果'}).waitFor();
      await click(page,'試遊作戦の選択に戻る');
      await click(page,'通常進行に戻る');
      assert.deepEqual(await inspect(page,'monster-wars-official-v2'),normalBefore);
      await page.locator('#import').setInputFiles(fixture('trial.json',trial));
      await page.getByText('セーブの内容・バージョンを確認できません',{exact:true}).waitFor();
      assert.deepEqual(await inspect(page,'monster-wars-official-v2'),normalBefore);
      await page.locator('#import').setInputFiles(fixture('fresh.json',fresh));
      await click(page,'作戦司令部');
      await click(page,'編成へ進む');
      const formation=page.getByRole('group',{name:'操作モード'});
      assert.equal(await formation.getByRole('button',{name:'マニュアル',exact:true}).getAttribute('aria-pressed'),'true');
      await formation.getByRole('button',{name:'オート',exact:true}).click();
      await formation.locator('[aria-pressed="true"].control-auto').waitFor();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const selectedColor=async(mode,color)=>{
        const selected=page.locator('.board-outline.selected.'+mode);
        await selected.first().waitFor();
        const colors=await selected.evaluateAll(nodes=>nodes.map(node=>getComputedStyle(node).outlineColor));
        assert.ok(colors.length&&colors.every(value=>value===color));
        await page.locator('.unit-control-mode.'+mode).waitFor();
      };
      await selectedColor('control-auto','rgb(109, 218, 136)');
      await click(page,'マニュアルへ切替');
      await selectedColor('control-manual','rgb(50, 140, 239)');
      await click(page,'全員オート');
      await selectedColor('control-auto','rgb(109, 218, 136)');
      await click(page,'全員マニュアル');
      await selectedColor('control-manual','rgb(50, 140, 239)');
      await click(page,'オートへ切替');
      await selectedColor('control-auto','rgb(109, 218, 136)');
      const battle=await inspect(page,'monster-wars-official-v2');
      assert.equal(battle.payload.campaign.roster[0].automatic,true);
      assert.equal(battle.payload.battle.units.find(unit=>unit.id==='P01').automatic,true);
      assert.equal(battle.payload.battle.mission,'M01');
      await page.reload();
      await click(page,'戦闘を再開');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      await selectedColor('control-auto','rgb(109, 218, 136)');

      await page.locator('#import').setInputFiles(fixture('prototype.json',before));
      await page.getByText('セーブの内容・バージョンを確認できません',{exact:true}).waitFor();
      assert.deepEqual(await inspect(page,'monster-wars-official-v2'),battle);

      await page.locator('#import').setInputFiles(fixture('official.json',fresh));
      await page.getByRole('button',{name:'作戦司令部',exact:true}).waitFor();
      const imported=await inspect(page,'monster-wars-official-v2');
      assert.equal(imported.payload.battle,undefined);
      const other=await context.newPage();
      await other.goto(url);
      await other.getByRole('button',{name:'作戦司令部',exact:true}).waitFor();
      await page.locator('#import').setInputFiles(fixture('official-battle.json',battle));
      await page.getByRole('button',{name:'戦闘を再開',exact:true}).waitFor();
      other.on('dialog',dialog=>dialog.accept());
      await other.locator('#import').setInputFiles(fixture('stale.json',fresh));
      await other.getByText('別の画面がセーブを更新しました。再読み込みしてください',{exact:true}).waitFor();
      const current=await inspect(page,'monster-wars-official-v2');
      assert.equal(current.payload.battle.mission,'M01');

      await page.evaluate(()=>{
        const put=IDBObjectStore.prototype.put;
        IDBObjectStore.prototype.put=function(value,key){
          if(key==='progress')throw new Error('test write failure');
          return put.call(this,value,key);
        };
      });
      await page.locator('#import').setInputFiles(fixture('write-failure.json',fresh));
      await page.getByText('test write failure',{exact:true}).waitFor();
      assert.deepEqual(await inspect(page,'monster-wars-official-v2'),current);
      await page.reload();
      await page.getByRole('button',{name:'戦闘を再開',exact:true}).waitFor();
      const corrupt={...current,checksum:'bad'};
      await inspect(page,'monster-wars-official-v2',corrupt);
      await page.reload();
      await page.getByRole('button',{name:'新規開始',exact:true}).waitFor();
      assert.equal(await page.getByRole('button',{name:'新規開始',exact:true}).isDisabled(),true);
      assert.deepEqual(await inspect(page,'monster-wars-official-v2'),corrupt);
      assert.deepEqual(await inspect(page,'monster-wars'),before);
    } finally {
      await context.close();
    }
  }
  console.log('Official offline save isolation and recovery: desktop and landscape touch passed');
} finally {
  await browser.close();
}
