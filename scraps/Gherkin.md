---
sources:
  - resource: "/The BDD Books - Formulation.md"
  - resource: "https://cucumber.io/docs/gherkin/reference"
verified:
  - by: human:boykush
    at: 2026-12-27T07:05:04Z
  - by: claude-code/claude-opus-5-6
    at: 2026-12-27T07:04:48Z
---

#[[Testing]] #[[Documentation]]

[[Chris Matts]]が考えたGiven/When/Thenの形式に基づき、以下のようにテストシナリオを記述する記法

```gherkin
Scenario: Breaker joins a game
  Given the Maker has started a game with the word "silky"
  When the Breaker joins the Maker's game
  Then the Breaker must guess a word with 5 characters
```

<https://cucumber.io/docs/gherkin/reference>
