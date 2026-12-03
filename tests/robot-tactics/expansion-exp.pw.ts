import { expect, test, type Page } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import type { RobotOfflineSave } from "../../src/games/robot-tactics/offlineSession";
const app=pathToFileURL(resolve("dist/robot-tactics-offline/index.html")).href;
const fixture=pathToFileURL(resolve("test-results/robot-offline-fixture/index.html")).href;
async function saved(page:Page):Promise<RobotOfflineSave>{
  return page.evaluate(()=>new Promise<RobotOfflineSave>((resolve,reject)=>{
    const r=indexedDB.open("robot-tactics-offline",1);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction("checkpoints"),read=tx.objectStore("checkpoints").get("save");read.onerror=()=>reject(read.error);read.onsuccess=()=>{db.close();resolve(JSON.parse(read.result as string) as RobotOfflineSave);};};
  }));
}
async function replace(page:Page,next:RobotOfflineSave){
  await page.evaluate(raw=>new Promise<void>((resolve,reject)=>{const r=indexedDB.open("robot-tactics-offline",1);r.onerror=()=>reject(r.error);r.onsuccess=()=>{const db=r.result,tx=db.transaction("checkpoints","readwrite");tx.objectStore("checkpoints").put(raw,"save");tx.oncomplete=()=>{db.close();resolve();};tx.onerror=()=>reject(tx.error);};}),JSON.stringify(next));
}
for(const [difficulty,first,repeat] of [["Hardest",2188,485],["Inferno",3365,975]] as const)test(`${difficulty} M10 shows final first/repeat EXP, commits once and restores its receipt`,async({page,context})=>{
  await context.setOffline(true);await page.goto(fixture+"?profile=expansion");
  await page.getByRole("button",{name:"ミッション選択（裏）",exact:true}).click();
  await page.getByRole("button",{name:/^M10 /}).click();
  const list=page.getByLabel("裏ミッション一覧");
  await expect(list.getByText("初回クリア EXP 2188 · 再クリア EXP 485",{exact:true})).toBeVisible();
  await expect(list.getByText("初回クリア EXP 3365 · 再クリア EXP 975",{exact:true})).toBeVisible();
  const exp=(await saved(page)).progress.exp;
  await list.getByRole("button",{name:difficulty,exact:true}).click();
  await page.getByRole("button",{name:"勝利リザルトを検証",exact:true}).click();
  await expect(page.getByText(`初回クリア報酬 +${first} EXP`,{exact:true})).toBeVisible();
  await expect(page.getByText(`合計獲得EXP ${first}`,{exact:true})).toBeVisible();
  await expect(page.getByRole("region",{name:"副目標報酬",exact:true})).toHaveCount(0);
  expect((await saved(page)).progress.exp).toBe(exp+first);
  await page.reload();await expect(page.getByText(`合計獲得EXP ${first}`,{exact:true})).toBeVisible();expect((await saved(page)).progress.exp).toBe(exp+first);
  await page.getByRole("button",{name:"もう一度プレイ",exact:true}).click();await page.getByRole("button",{name:"勝利リザルトを検証",exact:true}).click();
  await expect(page.getByText(`再クリア報酬 +${repeat} EXP`,{exact:true})).toBeVisible();
  expect((await saved(page)).progress.exp).toBe(exp+first+repeat);
  await page.reload();await expect(page.getByText(`合計獲得EXP ${repeat}`,{exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
});

async function seed(page:Page,coreLevel:number,partLevel:number,exp:number){
  const s=await saved(page),levels: Readonly<Record<string,number>>={...s.progress.partLevels,"light-blade":partLevel};
  const party=s.progress.party.map(c=>({...c,coreLevel,basic:Object.fromEntries(Object.entries(c.basic).map(([slot,p])=>[slot,{...p,level:levels[p.partId]!}])) as unknown as typeof c.basic}));
  await replace(page,{...s,progress:{...s.progress,exp,party,partLevels:levels}});await page.reload();
}
async function core(page:Page){await page.getByRole("button",{name:"機体カスタマイズ",exact:true}).click();await page.getByRole("button",{name:/^コアA ·/}).click();}
async function blade(page:Page){
  await page.getByRole("navigation",{name:"装備カテゴリー",exact:true}).getByRole("button",{name:"武器①",exact:true}).click();
  const family=page.locator('.custom-weapon-family[data-weapon-family="slash"] > button');if(await family.getAttribute("aria-expanded")!=="true")await family.click();
  await page.getByRole("button",{name:/^ライトブレード · 共有Lv/}).click();
}

test("real offline upgrade UI crosses Lv41/Lv10, spends shared EXP exactly and persists insufficient/max guards",async({page,context})=>{
  await context.setOffline(true);const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));await page.goto(app);
  await expect(page.getByRole("heading",{name:"ホーム",exact:true})).toBeVisible();
  await seed(page,41,10,885);await core(page);
  const growth=page.getByRole("region",{name:"コア強化",exact:true});
  await expect(growth).toContainText("Lv41 → Lv42 · 必要EXP 365");await growth.getByRole("button",{name:"コアを強化する",exact:true}).click();
  await expect(growth).toContainText("Lv42 → Lv43 · 必要EXP 370");expect((await saved(page)).progress.exp).toBe(520);
  await blade(page);const parts=page.getByRole("region",{name:"パーツ強化",exact:true});
  await expect(parts).toContainText("共有Lv10 → Lv11 · 必要EXP 520");await parts.getByRole("button",{name:"パーツを強化する",exact:true}).click();
  await expect(parts).toContainText("共有Lv11 → Lv12 · 必要EXP 575");await expect(parts.getByRole("button",{name:"パーツを強化する",exact:true})).toBeDisabled();
  const after=await saved(page);expect(after.progress.exp).toBe(0);expect(after.progress.party.map(c=>c.basic.weapon1.level)).toEqual([11,11,11]);expect(after.progress.party[0]!.coreLevel).toBe(42);
  await page.reload();await core(page);await blade(page);await expect(parts).toContainText("必要EXP 575");await expect(parts).toContainText("共有EXPが不足しています。");
  await seed(page,99,19,655);await core(page);await expect(growth).toContainText("Lv99 → Lv100 · 必要EXP 655");await growth.getByRole("button",{name:"コアを強化する",exact:true}).click();
  await expect(growth).toContainText("最大Lvです。");await expect(growth.getByRole("button",{name:"コアを強化する",exact:true})).toHaveCount(0);expect((await saved(page)).progress.exp).toBe(0);
  await seed(page,100,19,1015);await core(page);await blade(page);await expect(parts).toContainText("共有Lv19 → Lv20 · 必要EXP 1015");await parts.getByRole("button",{name:"パーツを強化する",exact:true}).click();
  await expect(parts).toContainText("最大Lvです。");await expect(parts.getByRole("button",{name:"パーツを強化する",exact:true})).toBeDisabled();expect((await saved(page)).progress.exp).toBe(0);
  await page.reload();expect((await saved(page)).progress.partLevels["light-blade"]).toBe(20);expect(errors).toEqual([]);
});
