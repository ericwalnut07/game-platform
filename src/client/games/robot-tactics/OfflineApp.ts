import { areRobotExpansionMissionsUnlocked, getRobotExpansionExpRewards, getRobotExpansionFirstClearEquipment, robotExpansionMissionId } from "../../../games/robot-tactics/expansionRewards";
import type { RobotExpansionEnemyKey } from "../../../games/robot-tactics/expansionEnemyPresets";
import { getRobotSubobjectiveText } from "../../../games/robot-tactics/subobjectives";
import { robotResultRewardBreakdown } from "./RobotResultRewards";
import { createRobotPerformanceUi, renderRobotPerformanceScreen, type RobotPerformanceUiState } from "./PerformanceScreen";
import { getRobotStagePlan } from "../../../games/robot-tactics/stageCatalog";
import { getRobotPartyCapBlock } from "../../../games/robot-tactics/equipment";
import { renderRobotCustomization, type RobotCustomizationUiState } from "./CustomizationScreen";
import { getRobotOfflineAvailability, getRobotOfflineEquipmentName, isRobotMissionUnlocked, ROBOT_DIFFICULTIES, robotMissionId, robotMissionRow } from "../../../games/robot-tactics/offlineProgress";
import { RobotOfflineSession, ROBOT_OFFLINE_SAVE_MAX_BYTES, type RobotOfflineBattle, type RobotOfflineSave } from "../../../games/robot-tactics/offlineSession";
import type { RobotStageKey } from "../../../games/robot-tactics/types";

export interface RobotOfflineAppOptions {
  readonly session: RobotOfflineSession;
  readonly storageNotice?: string;
  /** Only a complete, validated engine/UI adapter may mount a real battle here. */
  readonly mountBattle?: (root: HTMLElement, battle: RobotOfflineBattle, changed: () => void, run: (action: () => Promise<unknown>) => Promise<boolean>) => (() => void) | RobotOfflineBattleMount;
}
export interface RobotOfflineBattleMount {
  update(battle: RobotOfflineBattle, busy: boolean): void;
  pause(paused: boolean): void;
  /** Optional read-only final animation after result/rewards have been saved. */
  finish?(battle: RobotOfflineBattle, presented: () => void): void;
  dispose(): void;
}
type Route = "home" | "missions" | "expansion" | "party" | "performance" | "rules" | "settings";
const difficultyName = { easy: "Easy", normal: "Normal", hard: "Hard", hardest: "Hardest", inferno: "Inferno" };
const expansionDifficulties = ["hardest", "inferno"] as const;

/** Offline-only application shell. Never imported by the shared site's registry/router. */
export async function mountRobotOfflineApp(root: HTMLElement, options: RobotOfflineAppOptions): Promise<() => void> {
  const doc = root.ownerDocument, win = doc.defaultView!, session = options.session;
  let route: Route = "home", expanded: number | null = null, missionScroll = 0, message = "", busy = false, disposed = false;
  let battleMount: RobotOfflineBattleMount | (() => void) | undefined, mountedBattleId: string | null = null, optionsOpen = false;
  const customizationUi: RobotCustomizationUiState = { coreId: null, expandedFrameId: null, category: "frame", expandedPartId: null, expandedWeaponFamily: null, addonMovementType: null, addonFilter: "all", addonSort: "catalog", scrollTop: 0 };
  let presentingResultId: string | null = null, presentedResultId: string | null = null;
  let performanceUi: RobotPerformanceUiState | null = null;
  let statusElement: HTMLElement | null = null;
  function disposeBattle() { if (typeof battleMount === "function") battleMount(); else battleMount?.dispose(); battleMount = undefined; mountedBattleId = null; }
  function node<K extends keyof HTMLElementTagNameMap>(tag: K, text?: string, className?: string) {
    const e = doc.createElement(tag); if (text !== undefined) e.textContent = text; if (className) e.className = className; return e;
  }
  function button(label: string, action: () => void, disabled = false): HTMLButtonElement {
    const b = node("button", label); b.type = "button"; b.disabled = disabled || busy; b.onclick = action; return b;
  }
  const notify = (text: string) => { message = text; render(); };
  const statusText = () => message || (busy ? "保存中…" : options.storageNotice ?? "");
  async function run(action: () => Promise<unknown>) {
    if (busy || disposed) return false;
    busy = true;
    let succeeded = false;
    try { render(); await action(); message = ""; succeeded = true; } catch (error) { message = error instanceof Error ? error.message : "処理に失敗しました。"; }
    finally { busy = false; render(); }
    return succeeded;
  }
  function navigate(next: Route) {
    if (session.state.battle) return;
    const p = session.state.progress, capBlock = getRobotPartyCapBlock(p.party, getRobotOfflineAvailability(p));
    if ((next === "missions" || next === "expansion") && capBlock) { notify(capBlock); return; }
    void run(async () => { if (session.state.result) await session.dismissResult(); if (next === "party" && route !== "party") { customizationUi.coreId = null; customizationUi.expandedFrameId = null; customizationUi.expandedPartId = null; customizationUi.expandedWeaponFamily = null; customizationUi.addonMovementType = null; customizationUi.category = "frame"; customizationUi.scrollTop = 0; } if (next === "performance" && route !== "performance") performanceUi = createRobotPerformanceUi(session.state.progress); route = next; });
  }
  function download(raw: string) {
    const url = URL.createObjectURL(new Blob([raw], { type: "application/json" })), a = node("a");
    a.href = url; a.download = "robot-tactics-backup-v2.json"; a.click(); win.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  async function importFile(file: File) {
    if (file.size > ROBOT_OFFLINE_SAVE_MAX_BYTES) throw new Error("バックアップのサイズが大きすぎます。");
    const raw = await file.text();
    let imported: RobotOfflineSave;
    try { imported = session.inspectBackup(raw); } catch { throw new Error("バックアップを読み込めません。形式・バージョン・内容を確認してください。"); }
    if (win.confirm(`現在の進行データを上書きしますか？\n読み込み後の共有EXP：${imported.progress.exp}`)) await session.importBackup(raw, true);
  }
  function start(key: RobotStageKey, expansionDifficulty?: RobotExpansionEnemyKey["difficulty"]) {
    expanded = key.missionNumber;
    const p = session.state.progress, capBlock = getRobotPartyCapBlock(p.party, getRobotOfflineAvailability(p));
    if (capBlock) { notify(capBlock); return; }
    if (!session.runtime || !options.mountBattle || session.runtime.readiness(key, expansionDifficulty).length) { notify("このミッションの戦闘機能は準備中です。進行データは変更していません。"); return; }
    void run(() => session.start(key, expansionDifficulty));
  }
  function render() {
    if (disposed) return;
    const state = session.state, terminal = session.terminalPresentation;
    if (state.result && terminal && mountedBattleId === terminal.departure.battleId && battleMount && typeof battleMount !== "function" && battleMount.finish && presentedResultId !== mountedBattleId) {
      if (presentingResultId !== mountedBattleId) {
        presentingResultId = mountedBattleId;
        for (const control of root.querySelectorAll<HTMLButtonElement>("header button")) control.disabled = true;
        if (statusElement) statusElement.textContent = "結果を保存しました";
        battleMount.finish(terminal, () => { presentedResultId = terminal.departure.battleId; presentingResultId = null; render(); });
      }
      return;
    }
    if (state.battle && mountedBattleId === state.battle.departure.battleId && battleMount && typeof battleMount !== "function") {
      for (const control of root.querySelectorAll<HTMLButtonElement>("header button")) control.disabled = busy;
      if (statusElement) { statusElement.textContent = statusText(); statusElement.setAttribute("role", message ? "alert" : "status"); }
      battleMount.update(state.battle, busy); battleMount.pause(optionsOpen);
      return;
    }
    disposeBattle();
    const shell = node("div", undefined, "robot-offline-shell"), header = node("header"), main = node("main");
    header.append(node("h1", "ターン制タクティクス"));
    if (!state.battle && !state.result) header.append(button(route === "home" ? "設定" : "ホーム", () => navigate(route === "home" ? "settings" : "home")));
    if (state.battle) {
      const b = state.battle;
      shell.classList.add("battle-active"); main.classList.add("robot-battle-host");
      header.append(button("オプション", () => {
        // Rendering options must pause automatic scheduling in the battle view.
        optionsOpen = true;
        if (typeof battleMount === "function") disposeBattle(); else battleMount?.pause(true);
        const dialog = node("dialog"), title = node("h2", "戦闘オプション"); dialog.append(title);
        dialog.append(button("再挑戦", () => { if (win.confirm("現在の戦闘を破棄し、出撃時の構成で再挑戦しますか？")) { optionsOpen = false; dialog.close(); void run(() => session.retry(true)); } }), button("ホーム画面に戻る", () => { if (win.confirm("ミッションを放棄しますか？戦闘状態は破棄され、報酬EXPは獲得しません。")) { optionsOpen = false; dialog.close(); route = "home"; void run(() => session.abandon(true)); } }), button("閉じる", () => dialog.close()));
        dialog.onclose = () => { optionsOpen = false; dialog.remove(); render(); }; shell.append(dialog); dialog.showModal();
      }));
      main.setAttribute("aria-label", "戦闘画面");
      if (options.mountBattle) { const target = node("div"); main.append(target); battleMount = options.mountBattle(target, b, render, run); mountedBattleId = b.departure.battleId; if (typeof battleMount !== "function") battleMount.pause(optionsOpen); }
      else main.append(node("p", "保存された戦闘を復元する機能が必要です。保存データを保持しています。"));
    } else if (state.result) {
      const result = state.result, { key, expansionDifficulty } = result.departure;
      const receipt = robotResultRewardBreakdown(result, state.progress);
      const screen = node("section", undefined, "robot-result-breakdown"); screen.setAttribute("aria-label", "ミッション結果・報酬内訳");
      screen.append(
        node("h2", result.result === "won" ? "勝利" : "敗北"),
        node("p", `M${String(key.missionNumber).padStart(2, "0")} · ${getRobotStagePlan(key).title} · ${difficultyName[expansionDifficulty ?? key.difficulty]} · R${result.endedRound}終了`, "robot-result-stage"),
      );
      const mainReward = node("section", undefined, "robot-result-main");
      mainReward.setAttribute("aria-label", "メイン報酬");
      mainReward.append(node("h3", "メイン報酬"));
      mainReward.append(node("p", `${expansionDifficulty && receipt.firstClear !== null ? receipt.firstClear ? "初回クリア報酬" : "再クリア報酬" : "ミッションクリアEXP"} +${receipt.mainExp ?? "内訳確認不可"} EXP`, "robot-result-main-exp"));
      if (receipt.mainNewEquipment.length) mainReward.append(node("p", `今回の解放：${receipt.mainNewEquipment.join("、")}`, "robot-result-new-equipment"));
      screen.append(mainReward);
      if (receipt.condition) {
        const side = node("section", undefined, "robot-result-subobjective");
        side.setAttribute("aria-label", "副目標報酬");
        side.append(node("h3", "副目標報酬"), node("p", `副目標①：${receipt.condition}`, "robot-result-subobjective-condition"));
        const status = receipt.subobjectiveStatus === "earned" ? "達成" : receipt.subobjectiveStatus === "previously-received" ? "達成・報酬受取済み" : "未達成";
        side.append(node("p", status, "robot-result-subobjective-status " + (receipt.subobjectiveStatus === "missed" ? "robot-result-status-missed" : receipt.subobjectiveStatus === "previously-received" ? "robot-result-status-claimed" : "robot-result-status-earned")));
        side.append(node("p", `+${receipt.subobjectiveExp ?? "内訳確認不可"} EXP`, "robot-result-subobjective-exp"));
        if (receipt.subobjectiveNewEquipment.length) side.append(node("p", `追加パーツ「${receipt.subobjectiveNewEquipment.join("、")}」獲得`, "robot-result-subobjective-equipment"));
        else if (receipt.subobjectiveStatus === "previously-received") side.append(node("p", "追加報酬：受取済み", "robot-result-subobjective-equipment"));
        else side.append(node("p", "追加報酬：獲得なし", "robot-result-subobjective-equipment"));
        screen.append(side);
      }
      if (receipt.mainExp === null || receipt.subobjectiveExp === null) screen.append(node("p", "保存済みEXPと報酬表の内訳が一致しないため、合計値のみを正本として表示しています。", "robot-result-mismatch"));
      screen.append(node("p", `合計獲得EXP ${receipt.totalExp}`, "result-exp"));
      main.append(screen);
      const unlocked = [...result.unlocked.map(id => { const [d, n] = id.split("-"); return `M${n} ${difficultyName[d as keyof typeof difficultyName]}`; }), ...result.equipmentUnlocked.map(getRobotOfflineEquipmentName)];
      main.append(node("p", unlocked.length ? `新たな解放：${unlocked.join("、")}` : "新たな解放なし"));
      const controls = node("div", undefined, "menu"); controls.append(button("もう一度プレイ", () => start(key, expansionDifficulty)), button("ミッション選択へ", () => { expanded = key.missionNumber; navigate(expansionDifficulty ? "expansion" : "missions"); }), button("カスタマイズへ", () => navigate("party"))); main.append(controls);
    } else if (route === "home") {
      main.append(node("h2", "ホーム"), node("p", `共有EXP ${state.progress.exp} · クリア ${state.progress.cleared.length}/90`, "muted"));
      const menu = node("nav", undefined, "menu"); menu.setAttribute("aria-label", "メインメニュー");
      for (const [label, next] of [["ミッション選択", "missions"], ["機体カスタマイズ", "party"], ["性能チェック", "performance"], ["ゲームルール", "rules"]] as const) menu.append(button(label, () => navigate(next)));
      if (session.runtime?.supportsExpansion && areRobotExpansionMissionsUnlocked(state.progress)) {
        menu.insertBefore(button("ミッション選択（裏）", () => navigate("expansion")), menu.children[1] ?? null);
      }
      main.append(menu, node("p", "端末内に自動保存", "muted"));
    } else if (route === "expansion") {
      main.append(node("h2", "ミッション選択（裏）"));
      const list = node("div", undefined, "missions");
      list.setAttribute("aria-label", "裏ミッション一覧");
      for (let missionNumber = 1; missionNumber <= 30; missionNumber++) {
        const key = { missionNumber, difficulty: "hard" as const };
        const section = node("section"), stage = getRobotStagePlan(key);
        const cleared = (difficulty: RobotExpansionEnemyKey["difficulty"]) =>
          state.progress.expansionCleared?.includes(robotExpansionMissionId({ missionNumber, difficulty })) ?? false;
        const clears = expansionDifficulties.filter(cleared).map(difficulty => difficultyName[difficulty]);
        const heading = button(`M${String(missionNumber).padStart(2, "0")} ${stage.title.replace(/^M\d+\s*/, "")} · ${clears.length ? clears.join("/") + "済" : "未クリア"}`, () => {
          missionScroll = main.scrollTop;
          expanded = expanded === missionNumber ? null : missionNumber;
          render();
        });
        heading.setAttribute("aria-expanded", String(expanded === missionNumber));
        section.append(heading);
        if (expanded === missionNumber) {
          const choices = node("div", undefined, "difficulty-list");
          for (const difficulty of expansionDifficulties) {
            const detail = node("div");
            const blocked = session.runtime?.readiness(key, difficulty) ?? ["準備中"];
            detail.append(button(difficultyName[difficulty], () => { missionScroll = main.scrollTop; start(key, difficulty); }, blocked.length > 0));
            const exp = getRobotExpansionExpRewards({ missionNumber, difficulty });
            detail.append(node("small", `初回クリア EXP ${exp.firstClearExp} · 再クリア EXP ${exp.repeatClearExp}`));
            if (blocked.length) detail.append(node("small", blocked.join("、")));
            else if (!cleared(difficulty)) {
              const rewards = getRobotExpansionFirstClearEquipment({ missionNumber, difficulty });
              if (rewards.length) detail.append(node("small", "初回報酬 " + rewards.map(getRobotOfflineEquipmentName).join("、")));
            }
            choices.append(detail);
          }
          section.append(choices);
        }
        list.append(section);
      }
      main.append(list);
      win.requestAnimationFrame(() => { if (!disposed) main.scrollTop = missionScroll; });
    } else if (route === "missions") {
      main.append(node("h2", "ミッション選択")); const list = node("div", undefined, "missions"); list.setAttribute("aria-label", "ミッション一覧");
      for (let n = 1; n <= 30; n++) {
        const key = { missionNumber: n, difficulty: "easy" as const }, section = node("section"), stage = getRobotStagePlan(key);
        const clears = ROBOT_DIFFICULTIES.filter(d => state.progress.cleared.includes(robotMissionId({ ...key, difficulty: d }))).map(d => difficultyName[d]);
        const b = button(`M${String(n).padStart(2, "0")} ${stage.title.replace(/^M\d+\s*/, "")} · ${clears.length ? clears.join("/") + "済" : "未クリア"}`, () => { missionScroll = main.scrollTop; expanded = expanded === n ? null : n; render(); });
        b.setAttribute("aria-expanded", String(expanded === n)); b.setAttribute("aria-controls", `mission-${n}-difficulties`); section.append(b);
        if (expanded === n) {
          const choices = node("div", undefined, "difficulty-list"); choices.id = `mission-${n}-difficulties`;
          for (const difficulty of ROBOT_DIFFICULTIES) {
            const selected = { ...key, difficulty }, row = robotMissionRow(selected), unlocked = isRobotMissionUnlocked(state.progress, selected), cleared = state.progress.cleared.includes(row.id);
            const detail = node("div"); detail.append(button(`${difficultyName[difficulty]}${unlocked ? "" : " 🔒"}`, () => { missionScroll = main.scrollTop; start(selected); }, !unlocked));
            detail.append(node("small", unlocked ? `${cleared ? "再クリア" : "初クリア"} EXP ${cleared ? row.repeatClear.exp : row.firstClear.exp}${!cleared && row.firstClear.unlock ? " · " + getRobotOfflineEquipmentName(row.firstClear.unlock.id) : ""}` : difficulty === "hard" ? "Easy全30面クリアで解放" : difficulty === "normal" ? `Easy M${String(n).padStart(2, "0")}クリアで解放` : `Easy M${String(n - 1).padStart(2, "0")}クリアで解放`));
            const subobjective = getRobotSubobjectiveText(n, difficulty === "easy");
            if (subobjective) {
              // Main clear and subobjective completion are separate histories.
              // Reuse the canonical difficulty-specific mission ID; no save changes.
              const achieved = state.progress.subobjectives.includes(row.id);
              const label = achieved || session.runtime && !session.runtime.readiness(selected).length
                ? "副目標" : "副目標（戦闘準備中）";
              const status = node("div", undefined, "mission-subobjective");
              status.dataset.missionId = row.id;
              status.append(node("small", `${label}：${subobjective}`, "mission-subobjective-text"));
              if (achieved) {
                const done = node("span", "済", "mission-subobjective-done");
                done.setAttribute("aria-label", "副目標達成済");
                status.append(done);
              }
              detail.append(status);
            }
            choices.append(detail);
          }
          section.append(choices);
        }
        list.append(section);
      }
      main.append(list); win.requestAnimationFrame(() => { if (!disposed) main.scrollTop = missionScroll; });
    } else if (route === "settings") {
      main.append(node("h2", "設定・データ管理"), node("p", "バックアップはPC・スマートフォン間で移行できます。端末のデータを削除すると、バックアップなしでは復元できません。"));
      main.append(button("バックアップを書き出す", () => { try { download(session.exportBackup()); } catch { notify("バックアップを書き出せませんでした。"); } }));
      const label = node("label", "バックアップを読み込む"), input = node("input"); input.type = "file"; input.accept = ".json,application/json"; input.disabled = busy;
      input.onchange = () => { const file = input.files?.[0]; if (file) void run(() => importFile(file)); }; label.append(input); main.append(label);
    } else if (route === "party") {
      main.append(renderRobotCustomization(doc, state, customizationUi, { busy, refresh: render, apply: (change, expectedRevision) => { void run(() => session.customize({ change, expectedRevision })); } }));
      main.onscroll = () => { customizationUi.scrollTop = main.scrollTop; };
      const scrollTop = customizationUi.scrollTop;
      win.requestAnimationFrame(() => { if (!disposed && main.isConnected) main.scrollTop = scrollTop; });
    } else if (route === "performance") {
      performanceUi ??= createRobotPerformanceUi(state.progress);
      main.append(renderRobotPerformanceScreen(doc, state.progress, performanceUi));
      main.onscroll = () => { if (performanceUi) performanceUi.scrollTop = main.scrollTop; };
    } else {
      main.append(node("h2", "ゲームルール"));
      for (const text of ["ミッションを選び、操作機3機と友軍AIで目標達成を目指します。", "手番はSPD順。移動先や対象をマップで選び、実行操作で確定します。", "特殊行動や連携は、ENと発動条件を確認して使用します。", "挟撃（EN50）は味方2機で敵の隣接マスを挟みます。縦・横に加え、左上と右下／右上と左下の斜め配置でも使用できます。連携技拡張パーツが必要です。", "友軍AIを味方機一覧またはマップから選ぶと、装備・CAP・強化パーツ補正の詳細を確認できます。", "打撃の通常攻撃は敵機を後方へ1マス押します。壁や別の敵機が押し出し先にあると、攻撃対象はその場で固定10ダメージを受けます。衝突破砕装置を装備すると固定20になり、追突先の敵機にも固定20が入ります。追突はDEFを無視し、ダメージ軽減は適用します。", "各ミッションの目標と制限ラウンドを確認してください。", "確定行動ごとに自動保存します。中断後は戦闘へ直接復帰します。", "戦闘オプションの『ホーム画面に戻る』は放棄です。戦闘の続きへ戻ることはできません。"] ) main.append(node("p", text));
    }
    const status = node("p", statusText(), "app-status"); status.setAttribute("role", message ? "alert" : "status");
    statusElement = status;
    shell.append(header, main, status); root.replaceChildren(shell);
  }
  try { await session.load(); render(); }
  catch { root.replaceChildren(node("h1", "保存データを開けませんでした"), node("p", "データは削除していません。対応する版で再起動するか、端末内保存を確認してください。")); }
  return () => { disposed = true; disposeBattle(); root.replaceChildren(); };
}
