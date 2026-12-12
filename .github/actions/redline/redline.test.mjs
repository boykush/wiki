import assert from "node:assert/strict";
import { test } from "node:test";
import { diffDocument, diffLine } from "./diff.mjs";
import { escapeText, renderComment } from "./render.mjs";

const side = (runs, drop) => runs.filter((r) => r.type !== drop).map((r) => r.text).join("");

test("marks only the words that changed", () => {
  assert.deepEqual(diffLine("変更箇所が分かりにくい。", "変更した箇所が分かりにくい。"), [
    { type: "same", text: "変更" },
    { type: "ins", text: "した" },
    { type: "same", text: "箇所が分かりにくい。" },
  ]);
});

test("shows a rewritten sentence as old, then new", () => {
  const runs = diffLine("朝食にパンを食べた。", "会議は三時から始まる。");
  assert.deepEqual(runs.map((r) => r.type).sort(), ["del", "ins"]);
});

test("keeps a wiki link whole", () => {
  const runs = diffLine("属性（AWSではタグ）に基づく認可", "属性（[[AWS]]ではタグ）に基づく認可");
  assert.ok(runs.some((r) => r.type === "ins" && r.text === "[[AWS]]"));
});

test("both texts can be read back from the runs", () => {
  const a = "人間の役割は実行者から検証する側へ移る。次の文。";
  const b = "人間の役割は、成熟に応じて検証者へ移る。別の話をここに足す。次の文。";
  const runs = diffLine(a, b);
  assert.equal(side(runs, "ins"), a);
  assert.equal(side(runs, "del"), b);
});

test("lists rewritten lines only, numbered in the new document", () => {
  const before = "title\nthe quick brown fox\nremoved entirely";
  const after = "title\nadded 12345\nthe quick red fox";
  assert.deepEqual(diffDocument(before, after).map((e) => e.line), [3]);
});

test("neutralizes mentions, references and markup", () => {
  const text = escapeText("@someone #12 <img> **b** https://github.com/o/r/issues/1");
  assert.doesNotMatch(text, /@|<|\*|:\/\//);
  assert.match(text, /&#64;&#8203;someone/);
});

test("stays under the comment size limit", () => {
  const runs = [{ type: "ins", text: "字".repeat(40_000) }];
  const edits = [1, 2].map((line) => ({ line, runs }));
  const body = renderComment({ path: "a.md", edits }, "https://example.com/pull/1");
  assert.ok(body.length < 65_536);
  assert.match(body, /1 more line\(s\)/);
});

const render = (before, after) =>
  renderComment({ path: "a.md", edits: diffDocument(before, after) }, "https://example.com/pull/1");

test("strikes out old words beside the new ones, inside the rendered block", () => {
  const body = render("## The old `code` title", "## The new `code` title");
  assert.match(body, /<h3>The <del>old<\/del><mark>new<\/mark> <code>code<\/code> title/);
});

test("strikes out a fully rewritten block and leaves the new one plain", () => {
  const runs = [
    { type: "del", text: "朝食" },
    { type: "ins", text: "会議" },
  ];
  const body = renderComment({ path: "a.md", edits: [{ line: 1, runs }] }, "https://example.com");
  assert.match(body, /<p><del>朝食<\/del><\/p>\n<p>会議 <sub>/);
});
