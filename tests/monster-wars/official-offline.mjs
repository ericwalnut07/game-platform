import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { chromium, devices, expect } from '@playwright/test';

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
async function reachPlayerRound(page,db,round){
  const end=page.getByRole('button',{name:'ターン終了',exact:true});
  let b=(await inspect(page,db)).payload.battle;
  while(b.round<round){
    assert.equal(b.result,undefined,'The sortie ended before the expected reinforcements');
    await end.click();
    await end.waitFor();
    const next=b.round+1;
    await expect.poll(async()=>(await inspect(page,db)).payload.battle?.round,{timeout:20000}).toBe(next);
    b=(await inspect(page,db)).payload.battle;
  }
  return b;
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
      await click(page,'図鑑');
      await click(page,'マガジン');
      await expect(page.getByRole('heading',{name:'高威力'})).toBeVisible();
      assert.equal(await page.getByText('？？？ ／ 未取得',{exact:true}).count(),8);
      await click(page,'図鑑を閉じる');
      const fresh=await inspect(page,'monster-wars-official-v2');
      assert.equal(fresh.edition,'official');
      assert.equal(fresh.payload.campaign.xp,0);
      assert.deepEqual(fresh.payload.campaign.wins,{});
      const {checksum:_,...body}=structuredClone(fresh);
      body.payload.campaign.wins={'normal:M01':1,'normal:M02':1};
      body.payload.campaign.levels={'戦車':98000}; // exact Lv50 from an earlier official save
      body.payload.campaign.xp=66020;
      let hash=2166136261;
      for(const code of JSON.stringify(body).split(''))hash=Math.imul(hash^code.charCodeAt(0),16777619);
      const completed={...body,checksum:(hash>>>0).toString(16)};
      await page.locator('#import').setInputFiles(fixture('completed.json',completed));
      await expect.poll(async()=> (await inspect(page,'monster-wars-official-v2'))?.payload.campaign.wins).toEqual(completed.payload.campaign.wins);
      await click(page,'作戦司令部');
      assert.equal(await page.locator('.mission[data-value="M40"]').isDisabled(),true);
      await page.locator('[data-a="difficulty"][data-value="hard"]').click();
      assert.equal(await page.locator('.mission[data-value="M01"]').isDisabled(),false);
      await expect(page.locator('.mission-detail')).toContainText('推奨Lv 21');
      await expect(page.locator('.mission-detail')).toContainText('編成上限 163');
      await expect(page.locator('.mission-detail')).toContainText('初回 3600 EXP ／ 再挑戦 1440 EXP');
      await click(page,'兵種育成');
      const tanks=page.locator('.training-unit').filter({has:page.getByRole('heading',{name:/^戦車 ・ Lv/})});
      await expect(tanks).toContainText('Lv50 → Lv51');
      await expect(tanks).toContainText('必要 5600 EXP');
      for(let l=51;l<=60;l++){
        await tanks.getByRole('button',{name:'レベルアップ',exact:true}).click();
        await expect(tanks.getByRole('heading')).toContainText('Lv'+l);
      }
      await expect(tanks).toContainText('最大レベル（Lv60）');
      assert.equal(await tanks.getByRole('button',{name:'レベルアップ',exact:true}).count(),0);
      await expect.poll(async()=> (await inspect(page,'monster-wars-official-v2'))?.payload.campaign.levels['戦車']).toBe(164020);
      await click(page,'育成を閉じる');
      const normalBefore=await inspect(page,'monster-wars-official-v2');
      await click(page,'内部試遊・直接出撃');
      assert.equal(await page.locator('[data-a="direct-select"][data-value^="M03:"]').count(),3);
      for(const d of ['normal','hard','inferno']){
        await page.locator('[data-value="M40:'+d+'"]').click();
        if(d==='normal'){
          await page.locator('.select-entry').filter({hasText:'標準歩兵'}).first().click();
          const dbKey='monster-wars-v2-direct-normal-M40';
          const infantryIndex=await page.locator('.select-entry[aria-pressed="true"]').getAttribute('data-value');
          const cost=await page.locator('[data-cost]').getAttribute('data-cost');
          const slot=page.getByLabel('マガジン（COST 0）');
          await slot.selectOption('MG09');
          await expect(page.getByText(/対装甲.*適用武装 アサルトライフル/)).toBeVisible();
          await click(page,'装備変更を適用');
          await expect.poll(async()=> (await inspect(page,dbKey)).payload.campaign.roster[Number(infantryIndex)].magazine).toBe('MG09');
          await expect(page.locator('[data-a="apply-gear"]')).toHaveCount(0);
          assert.equal(await page.locator('[data-cost]').getAttribute('data-cost'),cost);
          await slot.selectOption('MG01');
          await click(page,'装備変更を適用');
          await expect.poll(async()=> (await inspect(page,dbKey)).payload.campaign.roster[Number(infantryIndex)].magazine).toBe('MG01');
          await expect(page.locator('[data-a="apply-gear"]')).toHaveCount(0);
          assert.equal(await page.locator('[data-cost]').getAttribute('data-cost'),cost);
          const weapons=page.locator('select[data-kind="weapons"]').first();
          await weapons.selectOption('W01');
          const gear=page.locator('select[data-kind="equipment"]').first();
          await gear.selectOption('P09');
          await click(page,'装備変更を適用');
          await expect.poll(async()=> (await inspect(page,dbKey)).payload.campaign.roster[Number(infantryIndex)])
            .toMatchObject({model:'infantry',weapons:['W01'],equipment:['P09'],magazine:'MG01'});
          await expect(page.locator('[data-a="apply-gear"]')).toHaveCount(0);
          await page.locator('[data-a="remove"][data-value="'+infantryIndex+'"]').click();
          await expect.poll(async()=> (await inspect(page,dbKey)).payload.campaign.lastLoadout?.infantry)
            .toMatchObject({model:'infantry',weapons:['W01'],equipment:['P09'],magazine:'MG01'});
          await page.reload();
          await click(page,'内部試遊・直接出撃');
          await page.locator('[data-value="M40:normal"]').click();
          const add=page.locator('[data-a="add"][data-value="infantry"]');
          const group=page.locator('details.model-group').filter({has:add});
          if(await group.getAttribute('open')===null)await group.locator('summary').click();
          await add.click();
          await expect.poll(async()=> (await inspect(page,dbKey)).payload.campaign.roster.at(-1))
            .toMatchObject({model:'infantry',weapons:['W01'],equipment:['P09'],magazine:'MG01'});
        }
        await click(page,'配置へ');
        await click(page,'出撃');
        await page.getByRole('button',{name:'移動',exact:true}).waitFor();
        const m40=await inspect(page,'monster-wars-v2-direct-'+d+'-M40');
        assert.equal(m40.payload.battle.stage,1);
        assert.equal(m40.payload.battle.difficulty,d);
        if(d==='normal')assert.ok(m40.payload.battle.units.some(u=>u.model==='infantry'&&u.magazine==='MG01'));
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
      const wingKey='monster-wars-v2-direct-normal-M10';
      const wingSortie=(await inspect(page,wingKey)).payload.battle;
      assert.equal(wingSortie.campaignBalance,4);
      assert.ok(wingSortie.units.some(unit=>unit.id==='M10-N-E10'));
      assert.ok(!wingSortie.units.some(unit=>unit.id==='M10-N-E01'||unit.id==='M10-N-E02'));
      const beforeWing=await reachPlayerRound(page,wingKey,2);
      assert.deepEqual(beforeWing.spawned,[]);
      const secondWing=await reachPlayerRound(page,wingKey,3);
      assert.deepEqual([...secondWing.spawned].sort(),['M10-N-E01','M10-N-E02']);
      assert.ok(secondWing.units.some(unit=>unit.id==='M10-N-E01'&&unit.model==='K15'));
      assert.ok(secondWing.units.some(unit=>unit.id==='M10-N-E02'&&unit.model==='K14'));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M10:normal"]').click();
      await page.getByRole('button',{name:'ターン終了',exact:true}).waitFor();
      assert.deepEqual((await inspect(page,wingKey)).payload.battle,secondWing);
      // Same units and footprint, with only their flight state changed in a test save.
      const originalWingSave=await inspect(page,wingKey);
      const checkWingArt=async(layer)=>{
        for(const [id,model] of [['M10-N-E01','K15'],['M10-N-E02','K14']]){
          const art=page.locator('.battle-art[data-entity="'+id+'"]');
          await expect(art).toHaveCount(1);
          await expect(art).toHaveAttribute('data-model',model);
          await expect(art).toHaveCSS('background-image',/^url\("data:image\/webp;base64,/);
          await expect(page.locator('html')).toHaveClass(new RegExp('art-ready-'+model+'-(?:SE|NE|SW|NW)'));
          const geometry=await art.evaluate(el=>{
            const css=getComputedStyle(el),box=el.getBoundingClientRect();
            return [el.style.getPropertyValue('--x'),el.style.getPropertyValue('--y'),css.getPropertyValue('--lift'),Number(css.zIndex),box.width];
          });
          assert.ok(geometry.slice(0,2).every(value=>value.trim()!==''&&Number.isFinite(Number(value))),'Artwork has an invalid board position: '+geometry);
          assert.ok(geometry[4]>0);
          assert.equal(Number(geometry[2]),layer==='air'?.75:0);
          assert.equal(geometry[3]>4*secondWing.size,layer==='air');
          await expect(page.locator('.air-shadow[data-entity="'+id+'"]')).toHaveCount(layer==='air'?1:0);
          await expect(page.locator('.sprite.'+layer+'[data-entity="'+id+'"] [role="meter"]')).toHaveCount(1);
        }
      };
      const reopenWing=async()=>{
        await page.reload();
        await click(page,'内部試遊・直接出撃');
        await page.locator('[data-value="M10:normal"]').click();
        await page.getByRole('button',{name:'ターン終了',exact:true}).waitFor();
      };
      try{
        for(const layer of ['ground','air','ground']){
          const {checksum:_,...body}=structuredClone(originalWingSave);
          for(const unit of body.payload.battle.units)if(unit.model==='K14'||unit.model==='K15')unit.flightLayer=layer;
          let hash=2166136261;
          const data=JSON.stringify(body);
          for(let i=0;i<data.length;i++)hash=Math.imul(hash^data.charCodeAt(i),16777619);
          await inspect(page,wingKey,{...body,checksum:(hash>>>0).toString(16)});
          await reopenWing();
          await checkWingArt(layer);
          const selectLayer=value=>page.locator('.layer-commands [data-a="view-layer"][data-value="'+value+'"]').click();
          await selectLayer(layer==='air'?'ground':'air');
          await expect(page.locator('.battle-art:is([data-model="K14"],[data-model="K15"])')).toHaveCount(0);
          await selectLayer(layer);
          await checkWingArt(layer);
          await selectLayer('both');
        }
      }finally{await inspect(page,wingKey,originalWingSave);}

      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M14:normal"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const bombKey='monster-wars-v2-direct-normal-M14';
      const bombSortie=(await inspect(page,bombKey)).payload.battle;
      assert.equal(bombSortie.campaignBalance,3);
      assert.ok(!bombSortie.units.some(unit=>unit.model==='K16'));
      const bomberWave=await reachPlayerRound(page,bombKey,4);
      assert.ok(bomberWave.spawned.includes('M14-N-E01'));
      assert.ok(bomberWave.units.some(unit=>unit.id==='M14-N-E01'&&unit.model==='K16'));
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
      const thirdKey='monster-wars-v2-direct-normal-M23';
      const thirdChapter=(await inspect(page,thirdKey)).payload.battle;
      assert.equal(thirdChapter.campaignBalance,3);
      assert.ok(!thirdChapter.units.some(unit=>unit.id==='M23-N-E01'));
      const beforeThirdWave=await reachPlayerRound(page,thirdKey,3);
      assert.ok(!beforeThirdWave.spawned.includes('M23-N-E01'));
      const thirdWave=await reachPlayerRound(page,thirdKey,4);
      assert.ok(thirdWave.spawned.includes('M23-N-E01'));
      assert.ok(thirdWave.units.some(unit=>unit.id==='M23-N-E01'&&unit.model==='K30'));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M23:normal"]').click();
      await page.getByRole('button',{name:'ターン終了',exact:true}).waitFor();
      assert.deepEqual((await inspect(page,thirdKey)).payload.battle,thirdWave);
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M22:inferno"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const commanderSortie=(await inspect(page,'monster-wars-v2-direct-inferno-M22')).payload.battle;
      assert.equal(commanderSortie.mission,'M22');
      assert.equal(commanderSortie.difficulty,'inferno');
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M24:normal"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const titanSortie=(await inspect(page,'monster-wars-v2-direct-normal-M24')).payload.battle;
      assert.ok(titanSortie.units.some(unit=>unit.model==='R18'));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M20:normal"]').click();
      await expect(page.getByText(/経路の側面から護衛/)).toBeVisible();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByText(/輸送車HP 600\/600/).waitFor();
      assert.ok(await page.locator('.board-outline.escort-route').count()>1);
      const convoySortie=(await inspect(page,'monster-wars-v2-direct-normal-M20')).payload.battle;
      const transport=convoySortie.units.find(unit=>unit.model==='transport');
      assert.ok(transport);
      const transportArt=page.locator('.battle-art[data-model="transport"]');
      await expect(transportArt).toBeVisible();
      await expect(transportArt).toHaveAttribute('data-entity',transport.id);
      const directions=['NE','SE','SW','NW'];
      await expect(transportArt).toHaveAttribute('data-art-facing',directions[transport.facing]);
      await expect(transportArt).toHaveClass(new RegExp('art-transport-'+directions[transport.facing]));
      await expect(transportArt).toHaveCSS('background-image',/^url\("data:image\/webp;base64,/);
      await expect(page.locator('html')).toHaveClass(/art-ready-transport-(?:SE|NE|SW|NW)/);
      const advancedConvoy=await reachPlayerRound(page,'monster-wars-v2-direct-normal-M20',3);
      const advancedTransport=advancedConvoy.units.find(unit=>unit.id===transport.id);
      assert.ok(advancedTransport.escortIndex>transport.escortIndex);
      assert.notEqual(advancedTransport.facing,transport.facing,'The transport has turned at the first corner');
      await expect(transportArt).toHaveAttribute('data-art-facing',directions[advancedTransport.facing]);
      await expect(transportArt).toHaveClass(new RegExp('art-transport-'+directions[advancedTransport.facing]));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M29:normal"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const defenseSortie=(await inspect(page,'monster-wars-v2-direct-normal-M29')).payload.battle;
      assert.equal(defenseSortie.mission,'M29');
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M34:inferno"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const airDb='monster-wars-v2-direct-inferno-M34';
      const airBattle=(await inspect(page,airDb)).payload.battle;
      assert.equal(airBattle.campaignBalance,19);
      assert.equal(airBattle.units.filter(unit=>unit.side==='enemy').length,6);
      assert.ok(airBattle.units.some(unit=>unit.model==='K15'&&unit.flightLayer==='air'));
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M35:hard"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const trigenos=(await inspect(page,'monster-wars-v2-direct-hard-M35')).payload.battle.units.find(unit=>unit.model==='K23');
      assert.equal(trigenos.weapons.length,9);
      assert.ok(trigenos.parts.heatHead>0&&trigenos.parts.coldHead>0&&trigenos.parts.beamHead>0);
      await page.reload();
      await click(page,'内部試遊・直接出撃');
      await page.locator('[data-value="M32:normal"]').click();
      await click(page,'配置へ');
      await click(page,'出撃');
      await page.getByRole('button',{name:'移動',exact:true}).waitFor();
      const fusionSortie=(await inspect(page,'monster-wars-v2-direct-normal-M32')).payload.battle;
      assert.ok(fusionSortie.units.some(unit=>unit.model==='B03'));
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
        assert.deepEqual([...new Set(groups.flat())].sort(),available.filter(id=>!/^(?:W|P|MG)\d+$/.test(id)).sort());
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
      assert.equal(trial.payload.battle.campaignBalance,29);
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
      await expect.poll(async()=> (await inspect(page,'monster-wars-official-v2'))?.payload.campaign.wins).toEqual({});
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
