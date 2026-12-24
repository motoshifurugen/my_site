# my_site 見た目の整理 モック（2026-12-16）

状態: 2026-12-24 に CEO が OK を出した。判断を待つ点の 4 つは、どれも案のとおりにする。

CEO の指示「無駄な罫線を消す・余白を広げる・角丸を調整・重複している要素を整理」の4点で、my_site のいまの画面を調べ、案を作った。手本は dashboard の同じ刷新（furugen-island-os #189・PR #192）。数値はそのまま写さず、my_site のトークンと画面に合わせて決めた。

pen.dev を使わなかった理由: pen.dev の CLI はプロンプトから新しい画面を作る道具で、本番のスクショを地に敷いて同じ位置で比べる作りにできないため、HTML で作った。

## 見る順

| PNG                       | 画面                       | 中身                                                 |
| ------------------------- | -------------------------- | ---------------------------------------------------- |
| `1-top-compare.png`       | トップ（空のヒーローの下） | News の二重の字下げ・角丸・余白                      |
| `2-blog-compare.png`      | /blog の最初の画面         | 全幅の線・見出しの二重・section の余白の重なり・枠線 |
| `3-post-compare.png`      | 記事の頭                   | 記事の面の二重の余白・h2 の下線・空行                |
| `4-post-body-compare.png` | 記事の中ほど               | 埋め込み・引用・コードの枠と角丸                     |

左が本番（2026-12-16 撮影）、右が案。`after/*.png` は案だけを 390x844・2倍で撮ったもの。`current/` は本番 9 画面を 390（2倍）と 1280 幅で撮ったもの。

## 観点ごとの問題

数は `src/app` から rpg・game・yomoyo・my-kitchen の画面とテストを除いて数えた（rpg と game は別の世界観、yomoyo と my-kitchen は別製品の法務ページのため）。

### 1. 罫線（22 か所）

| 場所                                                                                    | 中身                                                                                                                          | 案                                        |
| --------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `components/atoms/AnimatedLine.tsx:76`                                                  | ページ見出しの下の全幅の黒い線。ArticleList:131・profile・skills・contact・_tanka・Footer(ダーク)・MaintenanceTemplate で使う | 消す                                      |
| `components/templates/Footer.tsx:57-62`                                                 | フッターの区切り線（スマホは横・PC は縦）                                                                                     | 消す                                      |
| `components/templates/ArticleContent.module.css:17-28`                                  | 記事の h2 の下の緑の線。一覧の「すべて」・共有・関連記事の h2 にも効く                                                        | 消す（判断 1）                            |
| `ArticleContent.module.css:77-101`                                                      | 引用の左の太い棒（4px）                                                                                                       | 灰色の面にする                            |
| `ArticleContent.module.css:123-128`                                                     | 表のマス目の線                                                                                                                | 残す（表の読み取りに要る）                |
| `components/molecules/EmbedArticle.module.css:2`                                        | リンク埋め込みの 0.5px の枠                                                                                                   | 灰色の面にする                            |
| `components/molecules/ChannelCard.tsx:18`                                               | Zenn・note の案内の枠                                                                                                         | 面で分ける                                |
| `components/organisms/RelatedArticles.tsx:29`                                           | 関連記事の枠                                                                                                                  | 面で分ける                                |
| `components/organisms/ArticleShare.tsx:16`                                              | 共有ボタンの枠                                                                                                                | 面で分ける                                |
| `components/molecules/TagCountList.tsx:28`                                              | カテゴリの枠                                                                                                                  | 白い面にする                              |
| `components/molecules/PostSearchBox.tsx:29`・`InputText.tsx:25`・`InputLongText.tsx:29` | 入力欄の枠                                                                                                                    | 白い面にする。フォーカスは輪郭で出す      |
| `components/molecules/GithubLinkButton.tsx:26`                                          | メニューの GitHub ボタンの枠                                                                                                  | 消す                                      |
| `components/molecules/TextArrowLinkButton.tsx:31`                                       | 「プロフィール →」の丸い枠                                                                                                    | 白い面の丸にする                          |
| `components/atoms/SubmitButton.tsx:13`                                                  | 送信ボタンの薄い枠                                                                                                            | 消す（地の色で足りる）                    |
| `components/organisms/SkillTimeline.tsx:15`                                             | 経歴の左の線（4px）                                                                                                           | 残す（時間の流れを表す）。幅は 2px にする |

### 2. 余白

- `components/templates/ArticleList.tsx:133` と `components/organisms/ChannelLinks.tsx:15`: section の中に section があり、`globals.css:54` の `section { py-12 }` が二重に効く。「ブログ」から「他の場所でも書いています」まで 96px 以上空き、スマホで最初の記事が画面の2つ目まで下がる。
- `globals.css:56-58`: section の中の h2 に一律 `my-8` が付き、見出しの上の余白が section の余白に足される。
- `components/templates/ArticleContent.module.css:7`: 記事全体が `white-space: pre-wrap`。MDX の改行がそのまま空行になり、引用の上下に約 50px、h2 の前後に 40〜60px のばらつきが出る。
- `components/templates/ArticleContent.tsx:82`: スマホで page の 16px と記事の面の 24px が重なり、本文の幅が 310px しかない。
- `components/organisms/MessageBoard.tsx:20,25`: News の箱の 16px の中で各行がさらに 16px 入り、見出しと行の左端がずれる。上下の余白は `my-20`（80px）で、ほかの段と合わない。
- `components/organisms/BlogGrid.tsx:27`: カードの間 32px、`BlogCard.tsx:27` のカードの内側 20px。外が広く中が狭い。
- 余白の値の種類: section の 48/64px、h2 の 32px、AnimatedLine の 32px、News の 80px、カードの 32px と、段が決まっていない。

### 3. 角丸（tailwind 7 種＋CSS 直書き 8 種）

数: `rounded-lg` 23・`rounded-full` 13・`rounded` 13・`rounded-md` 10・`rounded-xl` 4・`rounded-2xl` 4・`rounded-sm` 1。CSS では `0.3rem`（CodeBlock）・`0.25rem`（インラインコード）・`0.5rem`（EmbedArticle）など 8 か所。

- 同じ「面」でも、カード・記事・目次・プロフィールは 8px（`rounded-lg`）、News は 6px（`MessageBoard.tsx:20`）、短歌のカードは 12px（`TankaCard.tsx:62`）。
- 押す所は、ボタンが 4px（`BlogGrid.tsx:38`・`ArticleList.tsx:58`）、入力が 6px（`PostSearchBox.tsx:29`）、共有が 8px（`ArticleShare.tsx:16`）。
- コードは 4.8px（`CodeBlock.module.css`）。

### 4. 重複

| 重複                                                                | 場所                                                 | 案                                                                                                    |
| ------------------------------------------------------------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| 一覧の見出しが「ブログ」と「すべて」の2つ                           | `ArticleList.tsx:128`・`:65`                         | 「ブログ」1つにする。タグで絞ったときだけ「ブログ」の横に『タグ』と解除を出す                         |
| Zenn・note のリンクが一覧の上とフッターの2か所                      | `ChannelLinks.tsx`・`Footer.tsx:64-90`               | 一覧の下へ移す（判断 2）                                                                              |
| GitHub のリンクがメニュー・フッター・PC のプロフィールカードの3か所 | `Header.tsx:132`・`Footer.tsx`・`ProfileCard.tsx:33` | メニューからは外さず枠だけ消す。プロフィールカードの GitHub・X は残す（記事の書き手の紹介として読む） |
| 全カードに「ブログ」の札。ページ名も「ブログ」                      | `BlogCard.tsx:44`・`Tags.tsx:16`                     | 残す。カテゴリとして押すと絞れるため                                                                  |
| トップの一言がプロフィールにも同じ文で出る                          | `MainMessage.tsx`・`(pages)/profile`                 | 残す（入口が別のため）                                                                                |
| トップのタイトルの部品が2つ描かれ、幅で片方を隠している             | `page.tsx:17-23`                                     | 見た目は変わらない。実装のときに1つにする                                                             |

## 決めた数値

| 項目             | 値                                                                 | 根拠                                                                                 |
| ---------------- | ------------------------------------------------------------------ | ------------------------------------------------------------------------------------ |
| 角丸・面         | 12px（カード・記事・News・目次・プロフィール・埋め込み・フォーム） | dashboard #189 の面 12px。いまの 8px は文字の大きさに対して角が立って見える          |
| 角丸・押す所     | 10px（ボタン・入力・共有・コードの枠・引用の面）                   | dashboard #189 の押す所 10px                                                         |
| 角丸・札         | 6px（タグ・カテゴリ・News の種別・コードのファイル名）             | dashboard #189 の札 6px。いまは丸い札（`rounded-full`）なので判断 3                  |
| 角丸・棒         | 4px（インラインコード・グラフの棒）                                | dashboard #189 の棒 4px。いまのインラインコードと同じ                                |
| 角丸・丸         | 50%（アイコンだけのボタン・アバター）                              | いまのまま                                                                           |
| 余白の段         | 8 / 12 / 16 / 20 / 24 / 32 / 48 / 64px                             | tailwind の 2/3/4/5/6/8/12/16。ui-ux-pro-max の `spacing-scale`（4/8 の刻み）        |
| ページの左右     | 16px（いまのまま）                                                 | dashboard と同じ。記事だけスマホで 20px（判断 4）                                    |
| section の間     | スマホ 48px・PC 64px。入れ子で足さない                             | いまの `py-12 md:py-16` を1回だけ効かせる                                            |
| カードの内側・間 | 内側 24px・間 24px                                                 | 内側を 20 から 24 に広げ、間を 32 から 24 に詰めて、外と中の差をなくす               |
| 記事の h2        | 上 48px・下 0（本文の上の 16px で離す）・20px 太字                 | 線の代わりに余白と大きさで区切る                                                     |
| 記事の段落       | 間 16px・行の高さ 1.9                                              | いまの `.articleParagraph` の値。pre-wrap の空行をなくし、この値だけにする           |
| 罫線             | 残すのは表のマス目・経歴の線（2px）・フォーカスの輪郭だけ          | 意味を持つ線だけ残す（dashboard #189 と同じ考え）                                    |
| 面の分け方       | 地 #F6F6F6 の上は白、白の上は #F6F6F6                              | `tailwind.config.ts` の `main-white` と `white`。影 `shadow-card` はカードにだけ残す |

色は `tailwind.config.ts` から、書体は `layout.tsx` と同じ `@fontsource-variable`（Noto Sans JP・DM Sans）から写した。ui-ux-pro-max では product「Portfolio/Personal」（Minimalism）と UX の `whitespace-balance`・`spacing-scale`・`touch-target-size` を引いた。

## 判断を待つ点（2026-12-24 にすべて案に決まった）

1. 記事の h2 の下の線: 消す（案）／細く薄くして残す
2. Zenn・note の案内: 一覧の下へ移す（案）／一覧の上に1行の文字リンクで残す／消してフッターだけにする
3. 札の形: 6px の角丸（案・dashboard とそろう）／いまの丸い札のまま
4. スマホの記事: 白い面を画面の端まで広げる（案・本文 350px）／いまのカードのまま内側を 20px に詰める（本文 318px）

## 変える予定のファイル

- `src/app/globals.css`（section と h2 の余白）
- `src/app/components/atoms/AnimatedLine.tsx` と使っている 7 ファイル
- `src/app/components/templates/`: `ArticleContent.tsx`・`ArticleContent.module.css`・`ArticleList.tsx`・`Footer.tsx`・`Header.tsx`
- `src/app/components/molecules/`: `BlogCard.tsx`・`ChannelCard.tsx`・`TagCountList.tsx`・`Tags.tsx`・`PostSearchBox.tsx`・`InputText.tsx`・`InputLongText.tsx`・`GithubLinkButton.tsx`・`TextArrowLinkButton.tsx`・`EmbedArticle.module.css`・`CodeBlock.module.css`・`Toc.tsx`・`ProfileCard.tsx`・`LikeButton.tsx`
- `src/app/components/organisms/`: `MessageBoard.tsx`・`BlogGrid.tsx`・`ChannelLinks.tsx`・`ArticleShare.tsx`・`RelatedArticles.tsx`・`SkillTimeline.tsx`・`Form.tsx`
- `src/app/components/atoms/SubmitButton.tsx`
- 見た目を固定しているテスト（`*.style.test.tsx`・`typography-spacing-scale.test.ts`・`panel-shadow-consolidation.test.ts`）を新しい値に直す

## issue の分け方の案

1. 角丸と余白の値を決める: tailwind.config.ts に `borderRadius`（surface/press/tag/bar）を足し、globals.css の section と h2 の余白を直す。ほかの issue はこれを使う
2. 罫線を消す: AnimatedLine・フッターの区切り・入力・カテゴリ・共有・関連記事・Zenn/note・GitHub ボタンの枠
3. ブログ一覧: 見出しを1つに、Zenn・note の位置、カードの内側と間
4. 記事: pre-wrap の空行、h2 の線、スマホの記事の面、引用・埋め込み・コード
5. トップと News: 二重の字下げ・角丸・余白

順番は 1 を先にし、2〜5 は 1 のマージ後にどれからでも進められる。

## 見た目以外で見つけた不具合（別 issue）

- 記事のページがスマホで横にはみ出す。390px の幅で `scrollWidth` が 441px になる。コードの行が `pre` の外へ出ている（`ArticleContent.module.css:108` の `code { white-space: pre }` と `pre` に横スクロールがない）。モックの記事では `overflow-x: auto` で直した形にしてある
- リンクの埋め込みで URL が右の画像に重なる（`EmbedArticle.module.css`）

## ファイル

- `index.html`・`mock.css`: 案の画面（`?screen=top|blog|post|post-body`）
- `compare.html`: いまと案の横並び
- `shoot-current.py`: 本番を撮る（`python3 shoot-current.py`）
- `shoot-mock.py`: 案と比較を撮る（`python3 shoot-mock.py`）
- `before/`: 本番のスクショから比べる範囲を切り抜いたもの
