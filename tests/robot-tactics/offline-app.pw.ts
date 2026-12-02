import { expect, test } from "@playwright/test";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import { readFile } from "node:fs/promises";
const app = pathToFileURL(resolve("dist/robot-tactics-offline/index.html")).href;
const fixture = pathToFileURL(resolve("test-results/robot-offline-fixture/index.html")).href;

test("real standalone artifact boots fully offline with four menus and no network requests", async ({ page, context }) => {
  await context.setOffline(true); const requests: string[] = [], errors: string[] = [];
  page.on("request", r => { if (/^https?:|^wss?:/.test(r.url())) requests.push(r.url()); }); page.on("pageerror", e => errors.push(e.message));
  await page.goto(app); await expect(page.getByRole("heading", { name: "ホーム", exact: true })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "メインメニュー" }).getByRole("button")).toHaveCount(4);
  await page.getByRole("button", { name: "ミッション選択", exact: true }).click();
  await expect(page.getByLabel("ミッション一覧").locator("section")).toHaveCount(30);
  await page.getByRole("button", { name: /^M01 / }).click();
  await expect(page.getByRole("button", { name: "Easy", exact: true })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Normal 🔒", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Easy", exact: true }).click();
  await expect(page.getByRole("grid", { name: "戦場マップ", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "オプション", exact: true }).click();
  page.once("dialog", d => d.accept()); await page.getByRole("button", { name: "ホーム画面に戻る", exact: true }).click();
  await page.getByRole("button", { name: "ミッション選択", exact: true }).click();
  await page.getByRole("button", { name: /^M02 / }).click();
  await expect(page.getByRole("button", { name: /^M01 / })).toHaveAttribute("aria-expanded", "false");
  await expect(page.getByRole("button", { name: "Easy 🔒", exact: true })).toBeDisabled();
  await page.reload(); await expect(page.getByText("共有EXP 0 · クリア 0/90")).toBeVisible();
  expect(requests).toEqual([]); expect(errors).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  for (const b of await page.getByRole("button").all()) expect((await b.boundingBox())!.height).toBeGreaterThanOrEqual(44);
});
test("offline checkpoint resumes directly, confirms retry/abandon and never exposes home editing", async ({ page, context }) => {
  await context.setOffline(true); await page.goto(fixture);
  await page.getByRole("button", { name: "ミッション選択", exact: true }).click(); await page.getByRole("button", { name: /^M01 / }).click(); await page.getByRole("button", { name: "Easy", exact: true }).click();
  for (let n = 1; n <= 3; n++) { await page.getByRole("button", { name: "次の確定行動を検証" }).click(); await expect(page.getByText(`確定済み行動 ${n}件`)).toBeVisible(); }
  await page.reload(); await expect(page.getByText("確定済み行動 3件")).toBeVisible();
  await expect(page.getByRole("heading", { name: "ホーム", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "機体カスタマイズ", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "オプション" }).click();
  page.once("dialog", d => d.dismiss()); await page.getByRole("button", { name: "再挑戦", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  page.once("dialog", d => d.accept()); await page.getByRole("button", { name: "再挑戦", exact: true }).click(); await expect(page.getByText("確定済み行動 0件")).toBeVisible();
  await page.getByRole("button", { name: "オプション" }).click(); page.once("dialog", d => d.accept()); await page.getByRole("button", { name: "ホーム画面に戻る", exact: true }).click();
  await expect(page.getByRole("heading", { name: "ホーム", exact: true })).toBeVisible();
  await page.reload(); await expect(page.getByText("共有EXP 0 · クリア 0/90")).toBeVisible();
});
test("atomic result survives reload, unlocks according to the catalog and replays for repeat EXP", async ({ page, context }) => {
  await context.setOffline(true); await page.goto(fixture); await page.getByRole("button", { name: "ミッション選択", exact: true }).click(); await page.getByRole("button", { name: /^M01 / }).click(); await page.getByRole("button", { name: "Easy", exact: true }).click();
  await page.getByRole("button", { name: "勝利リザルトを検証" }).click(); await expect(page.getByText("合計獲得EXP 80", { exact: true })).toBeVisible();
  await page.reload(); await expect(page.getByText("合計獲得EXP 80", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "もう一度プレイ" }).click(); await page.getByRole("button", { name: "勝利リザルトを検証" }).click(); await expect(page.getByText("合計獲得EXP 31", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "ミッション選択へ" }).click(); await expect(page.getByRole("button", { name: "Normal", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "ホーム", exact: true }).click(); await expect(page.getByText("共有EXP 111 · クリア 1/90")).toBeVisible();
});
test("backup file roundtrip, validation and overwrite cancellation protect existing data", async ({ page, context }) => {
  await context.setOffline(true); await page.goto(fixture); await page.getByRole("button", { name: "ミッション選択", exact: true }).click(); await page.getByRole("button", { name: /^M01 / }).click(); await page.getByRole("button", { name: "Easy", exact: true }).click(); await page.getByRole("button", { name: "勝利リザルトを検証" }).click();
  await page.getByRole("button", { name: "カスタマイズへ" }).click(); await page.getByRole("button", { name: "ホーム", exact: true }).click(); await page.getByRole("button", { name: "設定", exact: true }).click();
  const downloaded = page.waitForEvent("download"); await page.getByRole("button", { name: "バックアップを書き出す" }).click(); const download = await downloaded; const raw = await readFile((await download.path())!, "utf8");
  expect(JSON.parse(raw).progress.exp).toBe(80); expect(JSON.parse(raw).battle).toBeNull();
  const input = page.getByLabel("バックアップを読み込む");
  await input.setInputFiles({ name: "broken.json", mimeType: "application/json", buffer: Buffer.from("{") }); await expect(page.getByRole("alert")).toContainText("バックアップを読み込めません");
  const data = JSON.parse(raw); data.progress.exp = 999; const modified = Buffer.from(JSON.stringify(data));
  page.once("dialog", d => d.dismiss()); await page.getByLabel("バックアップを読み込む").setInputFiles({ name: "cancel.json", mimeType: "application/json", buffer: modified });
  await page.getByRole("button", { name: "ホーム", exact: true }).click(); await expect(page.getByText("共有EXP 80 · クリア 1/90")).toBeVisible();
  await page.getByRole("button", { name: "設定", exact: true }).click(); page.once("dialog", d => d.accept()); await page.getByLabel("バックアップを読み込む").setInputFiles({ name: "import.json", mimeType: "application/json", buffer: modified });
  await page.getByRole("button", { name: "ホーム", exact: true }).click(); await expect(page.getByText("共有EXP 999 · クリア 1/90")).toBeVisible();
});

test("result shows the official condition even when missed, separate EXP, and never changes repeat payouts", async ({page,context}) => {
  await context.setOffline(true);
  await page.goto(fixture);
  await page.getByRole("button",{name:"ミッション選択",exact:true}).click();
  await page.getByRole("button",{name:/^M01 /}).click();
  await page.getByRole("button",{name:"Easy",exact:true}).click();
  await page.getByRole("button",{name:"勝利リザルトを検証"}).click();
  const reward=page.getByRole("region",{name:"ミッション結果・報酬内訳"});
  await expect(reward.getByRole("region",{name:"メイン報酬"})).toContainText("ミッションクリアEXP +80 EXP");
  await expect(reward.getByRole("region",{name:"副目標報酬"})).toContainText("副目標①：出撃時の自機3機の武器①②に斬撃・連射・狙撃を含めてクリア");
  await expect(reward.getByRole("region",{name:"副目標報酬"})).toContainText("未達成");
  await expect(reward.getByRole("region",{name:"副目標報酬"})).toContainText("+0 EXP");
  await expect(reward.getByRole("region",{name:"メイン報酬"})).toContainText("軽量ランス");
  await expect(reward.getByText("合計獲得EXP 80")).toBeVisible();
  await page.reload();
  await expect(reward.getByText("合計獲得EXP 80")).toBeVisible();
  await page.getByRole("button",{name:"もう一度プレイ"}).click();
  await page.getByRole("button",{name:"副目標達成リザルトを検証"}).click();
  await expect(reward.getByRole("region",{name:"メイン報酬"})).toContainText("ミッションクリアEXP +31 EXP");
  await expect(reward.getByRole("region",{name:"副目標報酬"})).toContainText("達成");
  await expect(reward.getByRole("region",{name:"副目標報酬"})).toContainText("+30 EXP");
  await expect(reward.getByText("合計獲得EXP 61")).toBeVisible();
  await page.reload();
  await expect(reward.getByText("合計獲得EXP 61")).toBeVisible();
  await page.getByRole("button",{name:"もう一度プレイ"}).click();
  await page.getByRole("button",{name:"副目標達成リザルトを検証"}).click();
  await expect(reward.getByRole("region",{name:"副目標報酬"})).toContainText("達成・報酬受取済み");
  await expect(reward.getByRole("region",{name:"副目標報酬"})).toContainText("+0 EXP");
  await expect(reward.getByText("合計獲得EXP 31")).toBeVisible();
  await page.getByRole("button",{name:"ミッション選択へ"}).click();
  await page.getByRole("button",{name:"ホーム",exact:true}).click();
  await expect(page.getByText("共有EXP 172 · クリア 1/90")).toBeVisible();
});

test("expansion menu unlocks both difficulties, resumes and shows only first-clear equipment", async ({ page, context }) => {
  await context.setOffline(true);
  await page.goto(fixture + "?profile=expansion");
  await page.getByRole("button", { name: "ミッション選択（裏）" }).click();
  const missions = page.getByLabel("裏ミッション一覧");
  await expect(missions.locator("section")).toHaveCount(30);
  await missions.getByRole("button", { name: /^M30 / }).click();
  for (const difficulty of ["Hardest", "Inferno"]) await expect(missions.getByRole("button", { name: difficulty, exact: true })).toBeDisabled();
  const first = missions.getByRole("button", { name: /^M01 / });
  await first.click();
  await expect(missions.getByRole("button", { name: "Inferno", exact: true })).toBeEnabled();
  await expect(missions.getByText(/初回報酬 プラズマブレード/)).toBeVisible();
  await missions.getByRole("button", { name: "Hardest", exact: true }).click();
  await page.getByRole("button", { name: "次の確定行動を検証" }).click();
  await expect(page.getByText("確定済み行動 1件")).toBeVisible();
  await page.reload();
  await expect(page.getByText("確定済み行動 1件")).toBeVisible();
  await page.getByRole("button", { name: "勝利リザルトを検証" }).click();
  const rewards = page.getByRole("region", { name: "ミッション結果・報酬内訳" });
  await expect(rewards.getByRole("region", { name: "メイン報酬" })).toContainText("プラズマブレード");
  await expect(rewards.getByRole("region", { name: "副目標報酬" })).toHaveCount(0);
  await page.reload();
  await expect(rewards.getByText(/プラズマブレード/)).toBeVisible();
  await page.getByRole("button", { name: "もう一度プレイ" }).click();
  await page.getByRole("button", { name: "勝利リザルトを検証" }).click();
  await expect(rewards.getByText(/プラズマブレード/)).toHaveCount(0);
  await page.getByRole("button", { name: "ミッション選択へ" }).click();
  await expect(first).toContainText("Hardest済");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

for (const difficulty of ["Easy", "Normal", "Hard", "Hardest", "Inferno"]) {
  test(`production M30 sortie opens and resumes on ${difficulty}`, async ({ browser, page, context }) => {
    const fixtureContext = await browser.newContext();
    let backup: Buffer;
    try {
      await fixtureContext.setOffline(true);
      const fixturePage = await fixtureContext.newPage();
      await fixturePage.goto(fixture + "?profile=expansion");
      await fixturePage.getByRole("button", { name: "設定", exact: true }).click();
      const downloaded = fixturePage.waitForEvent("download");
      await fixturePage.getByRole("button", { name: "バックアップを書き出す" }).click();
      backup = await readFile((await (await downloaded).path())!);
    } finally {
      await fixtureContext.close();
    }
    await context.setOffline(true);
    await page.goto(app);
    await page.getByRole("button", { name: "設定", exact: true }).click();
    page.once("dialog", dialog => dialog.accept());
    await page.getByLabel("バックアップを読み込む").setInputFiles({
      name: "m30-progress.json",
      mimeType: "application/json",
      buffer: backup,
    });
    await page.getByRole("button", { name: "ホーム", exact: true }).click();
    const expansion = difficulty === "Hardest" || difficulty === "Inferno";
    const menu = expansion ? "ミッション選択（裏）" : "ミッション選択";
    await page.getByRole("button", { name: menu, exact: true }).click();
    const missions = page.getByLabel(expansion ? "裏ミッション一覧" : "ミッション一覧");
    await missions.getByRole("button", { name: /^M30 / }).click();
    await missions.getByRole("button", { name: difficulty, exact: true }).click();
    const objective = page.getByLabel("ミッション目標", { exact: true });
    await expect(page.getByRole("grid", { name: "戦場マップ", exact: true })).toBeVisible();
    await expect(objective).toHaveText(expansion ? "M30 第1段階：R20までに敵を殲滅（0/20）" : "M30：R20までに敵を殲滅（0/20）");
    await page.reload();
    await expect(page.getByRole("grid", { name: "戦場マップ", exact: true })).toBeVisible();
    await expect(objective).toContainText("R20までに敵を殲滅");
  });
}

test("friendly AI readonly details open from roster and map, pause automation and resume after closing",async({page,context})=>{
  await context.setOffline(true);const errors:string[]=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto(app);await page.getByRole("button",{name:"ミッション選択",exact:true}).click();
  await page.getByRole("button",{name:/^M01 /}).click();await page.getByRole("button",{name:"Easy",exact:true}).click();
  const roster=page.getByRole("button",{name:"友軍1 の位置を表示",exact:true});
  await roster.click();const dialog=page.getByRole("dialog",{name:"友軍AI詳細",exact:true});
  await expect(dialog).toBeVisible();await expect(dialog).toContainText("前衛援護型");await expect(dialog).toContainText("防御型Ⅰ");
  await expect(dialog).toContainText("コアLv1");await expect(dialog).toContainText("スタンダードソード");await expect(dialog).toContainText("ライトピストル");
  await expect(dialog).toContainText("CAP");await expect(dialog).toContainText("0個：+0%");
  await expect(dialog.getByRole("table")).toContainText("70 ＋ 0 ＝ 70");
  const box=await dialog.boundingBox();expect(box!.width).toBeLessThanOrEqual(page.viewportSize()!.width);expect(box!.height).toBeLessThanOrEqual(page.viewportSize()!.height);
  await dialog.getByRole("button",{name:"閉じる",exact:true}).click();await expect(dialog).toHaveCount(0);
  await expect(roster).toBeFocused();
  // Grid cell metadata comes from the actual Core position, including any preceding AI movement.
  const mapCell=page.locator('[role="gridcell"][data-unit-id="friendly-1"]');
  await expect(mapCell).toBeVisible();await mapCell.click();
  await expect(dialog).toBeVisible();await page.keyboard.press("Escape");await expect(dialog).toHaveCount(0);
  await page.reload();await roster.click();await expect(dialog).toContainText("スタンダードソード");
  await dialog.getByRole("button",{name:"閉じる",exact:true}).click();expect(errors).toEqual([]);
});
