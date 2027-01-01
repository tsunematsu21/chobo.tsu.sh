# chobo

A browser-only household finance dashboard for visualizing hledger transaction JSON.

### カラースキームの帰属

Kanagawa（Dragon / Lotus）と Tokyo Night（Night / Day）の配色をダッシュボード向けに調整しています。出典とライセンスは [配色の帰属表記](public/licenses/palettes.txt) を参照してください。

### 使い方

hledger から JSON を書き出し、chobo でファイルを選択してください。複数ファイルの読み込みにも対応しています。読み込み後は「設定 → ファイル管理」から表示対象を変更できます。

帳簿はブラウザ内だけで処理し、外部へ送信しません。再読み込みすると消去されます。
