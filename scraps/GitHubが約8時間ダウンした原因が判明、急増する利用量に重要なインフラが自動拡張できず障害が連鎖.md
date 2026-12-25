---
type: Blog
description: "2026年8月の GitHub の大規模障害が、Istio のサイドカーの容量を考慮しないオートスケールと認証経路への波及によるカスケード障害だったと伝える GIGAZINE の記事。"
resource: "https://gigazine.net/news/20260821-why-github-down/"
---

#[[Cloud Native]] #[[Observability]]

2026年8月17日に発生した [[GitHub]] の7時間47分にわたる障害の原因を伝える記事。コード変更ではなく、過去最高のトラフィックによる容量不足が起点となっている

- [[Istio]] の[[サイドカープロキシ|サイドカー]]が同時処理数の上限に達したが、オートスケールはサイドカーの容量を考慮していなかった
- 容量不足は内部の認証経路へ波及し、多数のサービスが認証に依存するため github.com や [[GitHub Actions]] へ広がる[[カスケード障害]]となった
