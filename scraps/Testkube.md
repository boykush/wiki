---
sources:
  - resource: "https://github.com/kubeshop/testkube"
  - resource: "https://docs.testkube.io/articles/examples/playwright-basic"
  - resource: "https://docs.testkube.io/articles/scheduling-tests"
---
#[[Testing]] #[[Cloud Native]]

[[Kubernetes]]クラスタ上で任意の[[Kubernetes/Pod]]をテストとして実行できるOSS。定期実行すれば[[合成監視]]に使える

- [[Playwright]]のテストは公式のimageでそのまま動く。テストコードは実行のたびにGitから取得する
- 定期実行の時刻は `TestWorkflow` にcron構文で書く。[[Kubernetes/CronJob]]は作られず、Runner内蔵のスケジューラが起動する
- 監視対象と同じクラスタに置くと、クラスタごと落ちたときにテストが走らず、失敗も記録されない
