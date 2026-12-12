---
type: Blog
resource: "https://x.com/addyosmani/article/2117512471930167377"
verified:
  - by: claude-code/claude-opus-5-5
    at: 2026-12-12T04:50:51Z
---

#[[Agentic Engineering]]

[[Anthropic]] で [[Claude Code]] に携わる Addy Osmani が、2026年11月3日に X で公開した記事。エージェントに作業を任せるほど批判的思考を強いられる場面が減るとし、結果を自分のものとして持つ委譲から、確かめずに受け入れる認知的降伏（cognitive surrender）へ滑り落ちることで認知負債がたまると述べる。作業や監査の多くは任せられても説明責任は任せられないとして、聞く前に仮説を持つこと、検証が何を証明し何を証明していないかを問うこと、エージェントが代わりに決めたことを読み取ることを勧める

- 検証の手段として [[E2Eテスト]] や [[Property-Based Testing|プロパティテスト]] をエージェントに渡し、新しいコンテキストの [[Claude Code/サブエージェント|サブエージェント]] による自己批評をループに組み込むことを挙げる
- 基準に満たなかった理由は、共有の設定や [[Claude Code/Hooks|フック]]、テストに残して繰り返しを防ぐ
