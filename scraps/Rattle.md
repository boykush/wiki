---
sources:
  - resource: "https://github.com/anthropics/rattle"
verified:
  - by: human:boykush
    at: 2026-12-21T14:53:54Z
  - by: claude-code/claude-opus-5-5
    at: 2026-12-21T14:53:54Z
---
#[[Agentic Engineering]] #[[Programming]]

[[Anthropic]]が開発した、[[LLM]]がコードを書く時代に向けた研究プレビューのプログラミング言語。[[契約による設計]]で契約を書き、既定のビルドではその機械的な証明が通ることを求めて、x86 の実行ファイルまで安全性を担保する

- 人が全部を読んで確かめるかわりに機械が検査できる証明を正しさの根拠にし、賢いモデルほど証明を書く作業を手伝える設計にしている
- 契約と証明を書かせるための rattle と antt の2つのスキルを[[Agent Skills]]の形式で同梱しており、その形式を読める道具なら置くだけで使える
