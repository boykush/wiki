---
sources:
  - resource: "/The BDD Books - Formulation.md"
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
