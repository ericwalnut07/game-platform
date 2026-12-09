# 全40ミッション・3難易度の調整と検証

調整、勝利の再現、解禁と育成を引き継ぐ連続プレイを別々に記録する。各ミッション・難易度の調整は、出現位置・集団増援 → 敵数 → ステータスと技、の順で検討する。個々の敵の順番待ちにならないこと、出現前に必須敵を飛ばしていないことを戦闘ログで確認する。

- Normal：推奨レベルの基本4編成（無料装備・互換マガジン込み）のうち2編成程度で基本戦術の勝利を確認する。4編成すべてが勝てるまで緩和する必要はない。
- Hard：推奨レベルで、編成か戦術の工夫による勝利を確認する。標準条件や同一編成の簡易戦術と比較する。
- Inferno：推奨レベルで、対策編成と戦術の組み合わせによる勝利を確認する。標準編成と、同編成で簡易戦術を使った結果を分ける。
- 同じ敵の同じ技は、性能自体を変更する場合に全難易度で統一する。解禁される技の集合や個別の難易度補正は別に確認する。
- 全体の完了判定：同じ統合版で120条件の個別検証を保存し、課題と例外を解決したうえで、初回セーブから解禁・報酬・育成を引き継いで通し検証する。M40は第1段階から第2段階まで一続きで確認する。個別出撃で勝てることは、そこまでの育成・報酬で到達できることを保証しない。

## 初回スクリーニングの再実行

手元の確定版から新規ディレクトリへ出力。各モードともゲーム本体と同じCoreを使う。以下は各面の勝利経路を探す一次試験であり、四つの基本編成や人間の試遊を代替しない。

```sh
REVISION=$(git rev-parse HEAD)
OUT=$(mktemp -d)
RUNNER="$OUT/campaign.mjs"
node_modules/.bin/esbuild tests/monster-wars/campaign-verification.ts \
  --bundle --platform=node --format=esm --outfile="$RUNNER"

for D in normal hard inferno; do
  COUNTER=1
  [ "$D" != normal ] || COUNTER=0
  MW_REVISION="$REVISION" MW_CAMPAIGN_LOADOUT=1 MW_CAMPAIGN_COUNTER="$COUNTER" \
    MW_CAMPAIGN_COUNTER_JOINT=1 MW_CAMPAIGN_COUNTER_AUDIT=1 \
    node "$RUNNER" snapshot "$D" 1 40 "$OUT/$D"
done

MW_REVISION="$REVISION" MW_CAMPAIGN_LOADOUT=1 MW_CAMPAIGN_STRICT_EARNED=1 \
  MW_CAMPAIGN_COUNTER_AUDIT=1 \
  node "$RUNNER" earned normal 1 40 "$OUT/earned-normal"

node tests/monster-wars/campaign-matrix-report.mjs "$OUT" "$REVISION"
```

初回連続試験で行き詰まった面は勝利済みセーブから別フォルダに再試行する。編成・戦術を変えて突破できた場合は、同じ保存データを引き継ぎ、個別出撃への置き換えは行わない。未検証行、打切り、出撃不可を勝利にも敗北にも足さない。統合後の結果は、調整前の試験数と混ぜない。
