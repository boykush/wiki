# AGENTS.md

このリポジトリで作業するエージェント共通のローカルガイダンス。

## リポジトリ

- **Scraps**（Rust製の静的サイトジェネレーター）で構築する個人ウィキ。利用方法は公式文書: <https://boykush.github.io/scraps/>
- `/scraps/` がウィキの基準ディレクトリ（`.scraps.toml` とMarkdownを配置）、`/scraps/_site/` は生成結果のためGitの管理対象外
- RSSの記事一覧・本文取得は `mise run fetch-rss` / `mise run fetch-article-body` を手動で使う
- 外部リンクの検査は `mise run check-links` を使う（結果は JSON で標準出力に出る）
- `Dockerfile` は remote MCP サーバーの image 用（末尾の節）

## 開発コマンド

[mise](https://mise.jdx.dev/) でツール／タスクを管理する。タスク一覧は `mise tasks`、未登録の Scraps コマンドは `mise exec -- scraps ...` で実行（`SCRAPS_DIRECTORY=scraps` 設定済みのため `-C` は不要）。

## Wikiの参照

`/scraps/` 配下を読む際は `grep` / `find` / `cat` / `head` を**使わず**、必ず `scraps` のコマンド経由で照会する（ウィキリンク、タグ、被リンクを構造化データとして扱え、`--json` で文脈も節約できるため）。コマンド一覧は公式文書 <https://boykush.github.io/scraps/> を参照。配置先で曖昧性が出る場合は `--ctx <ctx>` で絞り込む。

例外: 対象が既に特定できており機械的な一括編集を行う場合のみ Read / Edit / Write を直接使ってよい。**「どこかにある何か」を探す grep は禁止** — `scraps search` を使う。

ただし `scraps search` が照合するのは key・title・description・tags だけで、本文は見ない。本文中の文字列（新しいページへの言及など）を探すときに限り、`scraps/` の `*.md` を grep してよい。

## AIによる操作

- 新しいページの作成には [.claude/skills/learn/SKILL.md](.claude/skills/learn/SKILL.md) を使う。説明と理解度チェックを経て、ユーザーが理解できた内容だけを書く。
- 記事・登壇資料のURLを要約して残すときは [.claude/skills/digest/SKILL.md](.claude/skills/digest/SKILL.md) を使う。渡されたURLより一次に近い資料があるときだけ差し替えるかを確認し、それ以外は対話なしで1件書き切る。既存ページは変更しない。feed に載っている記事の本文は `mise run fetch-article-body` で取る。
- やりたいことに合う道具や機能を探すときは [.claude/skills/discover/SKILL.md](.claude/skills/discover/SKILL.md) を使う。候補を比べて推すところまでで、ページは書かず、選んだものは learn に渡す。
- 記事・書籍・登壇資料・人物・道具そのものを主題とするページには、frontmatter の `type` で種別を1つ付ける。技術ブログとニュース記事は `Blog`、書籍は `Book`、登壇資料（Speaker Deck などで公開されたスライド）は `Slide`、人物は `Person`、開発者が手元や CI で使う道具（CLI・ライブラリ・フレームワーク・GitHub の Action・エディタとその拡張・手元で動かす MCP サーバーなど）は `Tool`。動かし続けて運用する基盤（サーバー・ミドルウェア・Kubernetes とその拡張・GitHub の App）、SaaS やクラウドのマネージドサービス、エージェント向けのスキル、道具群の総称（`Buf`、`Sigstore` など）、概念、言語・仕様・プロトコル・形式、企業・団体、LLM のモデルのページには付けない。道具の機能・構成要素・設定項目・リソース・配布形態を主題とするページ（`Kubernetes/Pod`、`Claude Code/Hooks`、`Renovate/minimumReleaseAge` など）にも付けない。所有者名の文脈に置いた道具（`k1LoW/runn` など）には付ける。種別を示すためだけのリンクは置かない。同名のページがあるときだけ、記事は `scraps/Blog/`、書籍は `scraps/Book/`、登壇資料は `scraps/Slide/` に置く。
- 出典のページ（`type` が `Blog` / `Book` / `Slide`）は、その資料の要旨であり資料の別名なので、トップレベルの `resource` にその資料自体の URL を書く。`resource` は常に wiki の外の実物を指し、wiki のページのパスは書かない。
  - `sources` は、実際に読んだものが `resource` と違うときだけ書く（翻訳を読んだ、別の版も読んだ、など）。`resource` と同じ URL は `sources` に書かない。
- 概念のページの出典は、本文ではなく frontmatter の `sources` に書く。`resource` の書き方で、出典が wiki の外か中かを区別する。
  - wiki のページのパス（`"/<key>.md"`）: その資料の出典のページがあるとき。URL を書かず、そのページを指す。scraps はこれを種類 `source` のリンクとして読み、URL のまま書くと `scraps lint` の `source-has-page` が指摘する。
  - 外部の URL（`"https://..."`）: 出典のページがまだ無いとき。
  - 依存の向きは「概念のページ → 出典のページ → 外部の資料」。出典のページから概念のページへは `sources` を張らない（本文のリンクで足りる）。
- `scraps/DevOps capabilities/` 配下は、DORA のケイパビリティ1件を主題とする記事であり、題名と同じ語の概念ページではない。概念の語が出たときのリンク先や既知の語の候補には数えない。概念に触れるなら概念自身のページ（`[[トランクベース]]`、`[[WIP制限]]` など）へ張り、無ければ地の文のままにする。配下へ張ってよいのは、DORA がそのケイパビリティについて述べている内容に触れる文だけ（`[[LeanとDevOpsの科学]]` の列挙など）。ケイパビリティ全体を指すなら `[[DevOps capabilities]]` へ張る。
- 外部リンクのリンク切れ・移転・転送・アンカー違いを検査して直すときは [.claude/skills/linkcheck/SKILL.md](.claude/skills/linkcheck/SKILL.md) を使う。直すのはリンク先だけで、理由ごとの小さなPRにする。
- 既存のページが今も正しいかを確かめ直すとき、ウィキを棚卸しするときは [.claude/skills/verify/SKILL.md](.claude/skills/verify/SKILL.md) を使う。`verified` に記録する私の actor は `human:boykush`。
- その他のウィキ操作は通常のリポジトリ作業として扱い、存在しない上位の設計、振り分け役、スキルを仮定しない。
- ウィキのページ名に `CLAUDE` / `AGENTS` は使わない（大文字小文字を区別しない macOS では `scraps/CLAUDE.md` として指示ファイルに誤読されるため。Claude Code は `.claude/settings.json` の `claudeMdExcludes` で `scraps/` 配下を除外済みだが、Codex に同等の設定は無い）。
- AI向け文書では、固有名詞、コマンド名、実際のフィールド名を除き、英単語を使わず日本語で書く。

## remote MCP サーバーの image

ウィキを scraps の remote MCP サーバーとして動かすための image。このリポジトリの責務は **image のビルドと公開まで**で、Kubernetes の manifest は置かない。

- `Dockerfile` — scraps の musl リリースバイナリと `scraps/` のコンテンツを distroless static に載せる。build context はリポジトリ直下で、`.dockerignore` は `scraps/` だけを通す許可リスト（`_site` と手元の `.scraps` は除外）。
- scraps の IR（`scraps/.scraps/ir.json`）は image のビルド中に作って同梱する。実行時の scraps は `/wiki/scraps` に書き込めないため、IR が無いとリクエストのたびに全 scrap をパースし直す。
- image が受け取る引数は listen アドレスだけで、既定は `0.0.0.0:1113`。`mcp serve --http` までが ENTRYPOINT なので、ポートを変える側は `0.0.0.0:<port>` を渡す。distroless に shell が無いため環境変数からは展開できない。
- 同梱する scraps の version は workflow が `mise.toml` の pin から読む。**version を上げる場所は `mise.toml` だけ**で、Renovate が上げれば image も再ビルドされる。
- image は `ghcr.io/boykush/wiki-mcp-server`。push する tag は `<scraps の version>-<commit>`（不変）と `main`（可変）の2つ。**tag の付け方は image を追う側の更新戦略と対になっている**ので、変えるときは追う側も揃える。
- コンテンツは image に焼き込むので、ウィキの更新が MCP サーバーに届くのは新しい image を取り込んだとき。ローカルの `scraps mcp serve` のように即時ではない。
- MCP サーバーは認証も TLS も持たない（scraps の公式文書も loopback 前提と書いている）。露出させるなら前段に認証を置く。
- GHCR の package は初回 push で private になる。private のままだと pull できないので visibility を public にする。
