# chobo

A browser-only household finance dashboard for visualizing hledger transaction JSON.

### カラースキームの帰属

Kanagawa（Dragon / Lotus）と Tokyo Night（Night / Day）の配色をダッシュボード向けに調整しています。出典とライセンスは [配色の帰属表記](public/licenses/palettes.txt) を参照してください。

### 複数の取引 JSON

複数選ぶと読み込めたファイルを自動で連結し、全期間を集計します。「追加」は表示中の帳簿にだけ連結します。ヘッダーのファイルメニューから単独表示やチェックによる組み合わせの変更ができます。連結中のファイルを削除すると残った対象で再集計します。

取引期間が重なる場合（同日を含む）や、後続ファイルに開始残高（`equity:opening-balance`・`equity:opening-balances` とその子科目）がある場合は確認を求めます。確認までは現在の表示を維持し、初回と表示対象の削除時は先頭の有効な対象を単独表示します。連結では全取引を取引日順に集計し、重複や開始残高も除外しません。帳簿の整合性は hledger で確認してください。
