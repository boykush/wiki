---
type: Blog
description: "アカウントロックアウト、Device Cookies、レートリミット、CAPTCHA など、パスワードの総当たりを防ぐ対策を組み合わせるよう勧める OWASP Community の記事。"
resource: "https://community.owasp.org/controls/Blocking_Brute_Force_Attacks"
---

#[[Security/Authentication]]

[[ブルートフォース攻撃]]を防ぐための対策をまとめた[[OWASP]] Communityの記事

単一の技術では回避されやすいため、複数の対策を組み合わせることが重要

- [[アカウントロックアウト]]は[[DoS攻撃]]に悪用されるリスクがあり、[[Device Cookies]]はそれに耐性を持つ
- ほかにIPアドレスベースの[[レートリミット]]や[[CAPTCHA]]の導入などを挙げる
