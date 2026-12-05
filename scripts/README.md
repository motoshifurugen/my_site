# 短歌収集システム

X（旧Twitter）APIを使用して、特定のユーザーの投稿から「#短歌」を含むツイートを自動収集し、Supabase（PostgreSQL）に保存するシステムです。

## 機能概要

- X APIのUser Timeline エンドポイントで新着ツイートを取得
- 「#短歌」を含む投稿から短歌部分を自動抽出
- 抽出した短歌をSupabaseデータベースに保存
- GitHub Actionsによる定期実行
- レート制限対応とエラーハンドリング

## セットアップ

### 1. 依存関係のインストール

```bash
cd scripts
pip install -r requirements.txt
```

### 2. データベースのセットアップ

Supabaseの SQL Editor で、`scripts/migrations/` のSQLを番号順に実行してください。

| ファイル                  | 役割                                                                                                                                               |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `001_init.sql`            | `tanka` と `metadata` を作り、`since_id` の初期値を入れる                                                                                          |
| `002_tanka_tagging.sql`   | `tags`、`tag_dictionary`、`tanka_tags`、`tanka_embeddings` を作る。1首につけるタグを3つまでに制限するトリガーも作る                                |
| `003_seed_tags.sql`       | 季語・感情・テーマ・場所のタグと、`tag_dictionary` のキーワードを入れる                                                                            |
| `004_add_new_tags.sql`    | テーマタグ（発言、学校、夜、日常、死、色、酒）とそのキーワードを足す                                                                               |
| `005_adjust_tags.sql`     | 「死」タグを消し、「自然」タグのキーワードの優先度を上げる                                                                                         |
| `006_tanka_likes.sql`     | `tanka_likes`、いいね数のビュー `tanka_like_counts`、いいねの状態確認・追加・削除の関数を作る                                                      |
| `007_api_rate_limits.sql` | likes/highscore API のレート制限用に `api_rate_limits` と判定関数 `check_api_rate_limit` を作る                                                    |
| `008_enable_rls.sql`      | 全テーブルで Row Level Security を有効にし、anon と authenticated の読み取りを `tanka`、`tags` と、いいね数のビュー `tanka_like_counts` だけに絞る |

`008_enable_rls.sql` を本番に流すには CEO の承認が要ります。適用と戻し方の手順は [ARCHITECTURE.md の「Applying 008_enable_rls.sql and rolling it back」](../ARCHITECTURE.md#applying-008_enable_rlssql-and-rolling-it-back)にあります。

`fetch_and_store_tanka_supabase.py` は起動時に、002 で作る `tag_dictionary` を読みます。

### 3. GitHub Secrets の設定

リポジトリの Settings > Secrets and variables > Actions で以下のシークレットを設定してください：

| シークレット名              | 説明                                |
| --------------------------- | ----------------------------------- |
| `X_BEARER_TOKEN`            | X API v2のBearer Token              |
| `X_USER_ID`                 | 収集対象のTwitterユーザーID（数値） |
| `SUPABASE_URL`              | SupabaseプロジェクトのURL           |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabaseのサービスロールキー        |

#### X API認証情報の取得方法

1. [X Developer Portal](https://developer.x.com/)でアプリを作成
2. API v2のBearer Tokenを取得
3. 対象ユーザーのUser IDを取得（数値形式）

#### Supabase認証情報の取得方法

1. [Supabase](https://supabase.com/)でプロジェクトを作成
2. Settings > API でURL とService Role Keyを取得

## 短歌抽出ルール

投稿テキストから短歌を抽出する際の優先順位：

1. **【】がある場合**: 最後の「】」の直後から最初の「#」の直前まで（なければ末尾まで）
2. **#短歌アプリがある場合**: 先頭から最初のスラッシュ「/」の直前まで（なければ最初の「#」の直前まで、それもなければ投稿全体）
3. **その他**: 投稿全体

抽出例：

```
【お題：春】
桜咲く
風に舞い散る
花びらが
心に残る
美しき春
#短歌 #春

→ 抽出結果: "桜咲く\n風に舞い散る\n花びらが\n心に残る\n美しき春"
```

## 実行方法

### GitHub Actionsでの自動実行

- **手動実行**: リポジトリの Actions タブから「Fetch Tanka from X API to Supabase」ワークフローを手動実行
- **定期実行**: 毎日UTC 0:00（JST 9:00）に自動実行

### ローカルでの実行

```bash
cd scripts

# 環境変数を設定（.envファイルを作成するか直接export）
export X_BEARER_TOKEN="your_bearer_token"
export X_USER_ID="your_user_id"
export SUPABASE_URL="your_supabase_url"
export SUPABASE_SERVICE_ROLE_KEY="your_service_role_key"

# スクリプト実行
python fetch_and_store_tanka_supabase.py
```

### .envファイルを使用する場合

```bash
# scripts/.env ファイルを作成
cat > .env << EOF
X_BEARER_TOKEN=your_bearer_token
X_USER_ID=your_user_id
SUPABASE_URL=your_supabase_url
SUPABASE_SERVICE_ROLE_KEY=your_service_role_key
EOF

python fetch_and_store_tanka_supabase.py
```

### 短歌の自動タグ付け（auto_tag_tanka.py）

`tag_dictionary` のキーワードで短歌にタグをつけ、`tanka_tags` に保存します。環境変数は `SUPABASE_URL` と `SUPABASE_SERVICE_ROLE_KEY` を使います。

| 引数      | 既定値     | 説明                                                                                 |
| --------- | ---------- | ------------------------------------------------------------------------------------ |
| `--mode`  | `untagged` | `untagged` はタグのない短歌だけを処理する。`retag` は `tanka` の短歌のタグをつけ直す |
| `--limit` | なし       | 処理する件数の上限。指定しなければ全件を処理する                                     |

```bash
cd scripts

# タグのない短歌を全件処理
python auto_tag_tanka.py

# 既存の短歌を50件だけ処理し直す
python auto_tag_tanka.py --mode retag --limit 50
```

### 過去の短歌の収集（backfill_historical_tanka.py）

過去の短歌ツイートを遡って取得し、`tanka` に upsert します。`metadata` の `since_id` は更新しないので、定期実行には影響しません。環境変数は `fetch_and_store_tanka_supabase.py` と同じ4つを使います。

| 引数            | 既定値 | 説明                                                                 |
| --------------- | ------ | -------------------------------------------------------------------- |
| `--until-id`    | なし   | このツイートIDより古いツイートを取得する。指定しなければ最新から遡る |
| `--max-batches` | `10`   | 取得するバッチ数の上限                                               |

```bash
cd scripts

# 最新から遡って最大10バッチ取得
python backfill_historical_tanka.py

# 指定したIDより古いツイートを1バッチだけ取得
python backfill_historical_tanka.py --until-id 1234567890123456789 --max-batches 1
```

ツイートを取得できたときは、最後に次に渡す `--until-id` の値と、次の実行まで15分以上空けるよう勧めるメッセージをログに出します。

## テスト実行

`scripts/tests/` のテストを全件実行します。

```bash
cd scripts
python3 -m unittest discover -s tests
```

1ファイルだけ実行する場合は `-p` でファイル名を指定します。

```bash
cd scripts
python3 -m unittest discover -s tests -p test_extract.py -v
```

## 実行頻度の推奨設定

- **推奨頻度**: 1日1回（現在の設定）
- **理由**:
  - X APIのレート制限（User Timeline: 75 requests/15分）
  - 短歌投稿の頻度を考慮
  - GitHub Actionsの使用量節約

頻度を変更する場合は `.github/workflows/fetch_tanka_supabase.yml` の cron 設定を編集してください。

```yaml
schedule:
  - cron: '0 */6 * * *' # 6時間ごと
  - cron: '0 0 * * 0' # 週1回（日曜日）
```

## データベーススキーマ

### tankaテーブル

| カラム名      | 型                       | 説明               |
| ------------- | ------------------------ | ------------------ |
| tweet_id      | BIGINT (PK)              | ツイートID         |
| author_id     | BIGINT                   | 投稿者のユーザーID |
| created_at    | TIMESTAMP WITH TIME ZONE | ツイート投稿日時   |
| original_text | TEXT                     | 元の投稿テキスト   |
| tanka         | TEXT                     | 抽出された短歌     |
| extracted_at  | TIMESTAMP WITH TIME ZONE | 抽出処理日時       |

### metadataテーブル

| カラム名   | 型                       | 説明             |
| ---------- | ------------------------ | ---------------- |
| key        | VARCHAR(255) (PK)        | メタデータのキー |
| value      | TEXT                     | メタデータの値   |
| updated_at | TIMESTAMP WITH TIME ZONE | 更新日時         |

`tanka` と `metadata` は `001_init.sql` で作ります。

### その他のテーブル

列の定義は、作るマイグレーションを見てください。

| テーブル名         | 内容                                                                                    | 作るマイグレーション      |
| ------------------ | --------------------------------------------------------------------------------------- | ------------------------- |
| `tags`             | タグのマスター                                                                          | `002_tanka_tagging.sql`   |
| `tag_dictionary`   | キーワードとタグの対応                                                                  | `002_tanka_tagging.sql`   |
| `tanka_tags`       | 短歌とタグの多対多の関係                                                                | `002_tanka_tagging.sql`   |
| `tanka_embeddings` | 短歌の埋め込みベクトル。pgvector が使えれば `vector(1536)`、使えなければ `float[]` の列 | `002_tanka_tagging.sql`   |
| `tanka_likes`      | 短歌へのいいね。同じIPは1首に1回まで                                                    | `006_tanka_likes.sql`     |
| `api_rate_limits`  | API への書込みを IP とエンドポイントごとに記録する                                      | `007_api_rate_limits.sql` |

## トラブルシューティング

### よくあるエラー

1. **認証エラー**: GitHub Secretsが正しく設定されているか確認
2. **レート制限エラー**: 実行頻度を下げるか、時間をおいて再実行
3. **データベース接続エラー**: Supabaseの認証情報とネットワーク設定を確認

### ログの確認

GitHub Actionsの実行ログで以下の情報を確認できます：

- 取得したツイート数
- 抽出・保存した短歌数
- since_idの更新状況
- エラーの詳細

### ローカル開発

ローカルで開発・テストする場合：

```bash
# 仮想環境の作成（推奨）
python -m venv venv
source venv/bin/activate  # Windows: venv\Scripts\activate

# 依存関係のインストール
pip install -r requirements.txt

# テスト実行（全件）
python3 -m unittest discover -s tests

# スクリプト実行
python fetch_and_store_tanka_supabase.py
```

## ライセンス

このプロジェクトは親プロジェクトのライセンスに従います。

## 貢献

バグ報告や機能改善の提案は、GitHubのIssuesでお知らせください。
