# wiki-remote

この wiki を repo の外から使うための plugin。引くための remote MCP サーバーへの参照と、いつどう引くかの skill、後で読むものをこの repo の Issue に残す skill を持つ。[Agent Plugins](https://agent-plugins.org/specification) の形で書く。名前の `remote` は、wiki を手元に持たずに使う側へ配るものを指す。ローカルで `scraps mcp serve` を立てる経路は [scraps 本体の `mcp-server` plugin](https://github.com/boykush/scraps/tree/main/plugins/mcp-server) が配る。

サーバー名は `scraps`。tool は `mcp__scraps__*` として見える（`search_scraps` / `get_scrap` / `lookup_scrap_links` など）。skill `wiki-lookup` と、[dotfiles](https://github.com/boykush/dotfiles) の `enabledMcpjsonServers` がこの名前を前提にしているので、変えない。

## 配る中身

- `mcp.json`: `scraps` サーバーへの参照
- skill `wiki-lookup`: 用語を説明する前や、心当たりで聞かれたときに、この wiki を引いて話を合わせる手順
- skill `bookmark`: 気になった公開の資料や用語を、この repo の Issue に1件のメモとして残す手順

サーバーの実体は2つの repo に分かれている。

- **image** はこの repo の CI が wiki の内容ごとビルドして `ghcr.io/boykush/wiki-mcp-server` へ push する。したがって引ける内容は **main に push 済みのもの**で、手元の未 push な編集は含まれない
- **動く場所と hostname** は [infrastructure-as-code](https://github.com/boykush/infrastructure-as-code) の `applications/remote-mcp-server/`。URL が変わるならここが先に変わり、`mcp.json` が後を追う

繋がらないときは公開サイト <https://boykush.github.io/wiki/> を見る。

### wiki-lookup

ツールの使い方は MCP サーバー自身の説明が持つので、skill には書かない。skill が持つのは、サーバーの説明に書けない、この wiki に固有のこと（いつ引くか、ページの有無をどう読むか）だけ。

### bookmark

wiki を手元に持たず、リモートで参照している側のための skill。MCP サーバーは読み取り専用なので、外から残す口は Issue が受ける。業務用のマシンでも使う前提で、公開リポジトリの Issue に業務の情報も業務のアカウントも残さないための手順を skill が持つ。

`gh` に個人アカウント `boykush` でログインしておく。業務のアカウントと併存していてよく、skill が使うアカウントを名指しする。

## 使う

Agent Plugin として、この repo のこのディレクトリを `wiki-remote--v<version>` の tag で引く。版は `plugin.json` の `version` が持ち、main に入ると [boykush/workflows](https://github.com/boykush/workflows) の agent-plugins が tag を打つ。

隣の `apm.yml` は、apm がこの plugin を Claude と Codex へ展開するための中継ぎで、同じ workflow が `plugin.json` と `mcp.json` から書く。手では直さない。
