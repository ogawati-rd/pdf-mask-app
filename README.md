# PDF暗記アプリ

PDFの任意の場所をマスクし、表示・非表示を切り替えながら学習するブラウザアプリです。PDF本体、マスク、印、最後に開いたページはブラウザ内の IndexedDB に保存します。Service Worker がアプリ本体をキャッシュするため、一度正常に読み込んだ後はオフラインでも利用できます。

## 現在の構成

```text
pdf-mask-app/
├── index.html           # 画面構造と読み込み口
├── style.css            # 画面デザイン
├── app.js               # PDF.js とアプリ本体の起動
├── manifest.json        # PWA設定
├── service-worker.js    # オフライン用キャッシュ
├── pdf.mjs              # PDF.js本体（オフライン利用のため同梱）
├── pdf.worker.mjs       # PDF.js Worker（同上）
├── src/
│   ├── app-core.js      # 画面、PDF表示、マスク操作
│   ├── db.js            # IndexedDBへの保存と移行
│   └── utils.js         # データ形式と共通処理
└── test/                # データ互換性とPWA構成の自動テスト
```

ビルド処理のない小規模な静的PWAなので、公開に必要なファイルをリポジトリ直下に置く構成は妥当です。`pdf.mjs` と `pdf.worker.mjs` をリポジトリに含めるのも、CDNに依存せずオフラインで動かすための意図的な構成です。

## ローカルでの確認

Node.js 20以降と Python 3 を使います。外部パッケージのインストールは不要です。

```sh
npm run validate
npm run serve
```

起動後、`http://localhost:4173/` を開きます。Service Worker は `file://` では動かないため、HTMLファイルを直接開かずローカルサーバー経由で確認してください。

オフライン確認は、オンライン状態で一度アプリを開いてService Workerの登録完了を待ち、その後ブラウザをオフラインにして再読み込みします。PDFと学習データの保存はCache StorageではなくIndexedDBなので、アプリ本体のキャッシュ更新では削除されません。

## ブランチとリリースの運用

- `main`: 公開可能な安定版だけを置く
- `agent/...` または機能名の短期ブランチ: 変更と確認を行い、Pull Request経由で`main`へ統合する
- `backup-2.4`: 既存利用者の安全のため当面は残す。今後の版保存には長期ブランチを増やさず、`v3.1.0`のようなタグを使う

通常の更新手順は次のとおりです。

1. `main`から作業ブランチを作成する
2. 変更後に`npm run validate`を実行する
3. `index.html`の`?v=`と`service-worker.js`のキャッシュ番号を同時に更新する
4. Draft Pull Requestを作り、公開版とオフライン再読み込みを確認する
5. Pull Requestを`main`へ統合し、安定版にはタグを付ける

## データを壊さないための注意

- `src/db.js`の`DB_NAME`、object store名、移行処理は、既存データの互換性確認なしに変更しない
- `schemaVersion`を変更するときは、古いデータからの移行テストを先に追加する
- `pdf.mjs`と`pdf.worker.mjs`は必ず同じPDF.jsリリースの組み合わせで更新する
- Service Workerのキャッシュ名には`pdf-mask-app-`接頭辞を維持し、同じドメインにある別アプリのキャッシュを削除しない
- 公開前に、PDFを開く・マスクを作る・再読み込み後も残る・オフラインで再表示できることを確認する
