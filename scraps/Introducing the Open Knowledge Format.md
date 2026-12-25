---
type: Blog
description: "Google Cloud が知識を共有する形式 OKF の v0.1 を発表し、動機と参照実装を紹介する記事。"
resource: "https://cloud.google.com/blog/ja/products/data-analytics/how-the-open-knowledge-format-can-improve-data-sharing/"
---

#[[Agentic Engineering]] #[[Documentation]]

[[Google Cloud]] の Sam McVeety と Amir Hormati による公式ブログ記事（2026年6月22日、米国時間6月13日の英語版の抄訳）。[[OKF]] の v0.1 を発表している

- [[LLM Wiki]] と同様のパターンとして [[agents-md|AGENTS.md]] / CLAUDE.md の規約ファイルやデータチームの「コードとしてのメタデータ」リポジトリを挙げ、どれも連携を意図して作られていないことを動機にしている
- 参照実装として、[[BigQuery]] のデータセットを走査してテーブルとビューごとに OKF の文書を下書きし、[[LLM]] で拡充するエージェントを公開している
