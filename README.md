# chobo

A browser-only household finance dashboard for visualizing hledger transaction JSON.

### カラースキームの帰属

Kanagawa（Dragon / Lotus）と Tokyo Night（Night / Day）の配色をダッシュボード向けに調整しています。出典とライセンスは [配色の帰属表記](public/licenses/palettes.txt) を参照してください。

### 複数の取引 JSON

「JSONを選択」で複数選ぶか、ヘッダーの「ファイル」から追加します。最初に読み込めたファイルを表示し、追加した帳簿は「単独表示」で切り替えます。同名・再選択のファイルも個別に扱います。取引やファイルを自動で除外しません。

同じ帳簿の年別・四半期別ファイルをまとめるには、対象をチェックして「連結」を選びます。全取引を取引日順で集計し、重複や開始残高も除外しません。取引期間の重なり（同日を含む）や、後続ファイルの開始残高（`equity:opening-balance`・`equity:opening-balances` とその子科目）を検出した場合だけ、追加の確認が必要です。

帳簿の整合性や繰越の扱いは hledger で確認してください。連結中のファイルを削除すると、残った帳簿の単独表示に戻ります。
