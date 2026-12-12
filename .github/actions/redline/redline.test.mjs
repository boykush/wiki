import assert from "node:assert/strict";
import { test } from "node:test";
import { diffDocument, diffLine } from "./diff.mjs";
import { neutralize, renderComment } from "./render.mjs";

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

test("pairs every line in reading order, numbered in the new document", () => {
  const rows = diffDocument("title\nthe quick brown fox", "title\nadded 12345\nthe quick red fox");
  assert.deepEqual(rows, [
    { line: 1, before: "title", after: "title" },
    { line: 2, before: null, after: "added 12345" },
    { line: 3, before: "the quick brown fox", after: "the quick red fox" },
  ]);
});

const red = (text) => `$\`\\color{red}{\\textsf{${text}}}\`$`;
const green = (text) => `$\`\\color{green}{\\textsf{${text}}}\`$`;

test("keeps markup but neutralizes mentions and references", () => {
  assert.equal(
    neutralize("**b** @someone #12 `@x` <https://github.com/o/r/issues/1>"),
    "**b** @&#8203;someone #&#8203;12 `@x` <https://redirect.github.com/o/r/issues/1>",
  );
});

const render = (before, after) =>
  renderComment({ path: "a.md", rows: diffDocument(before, after) }, "https://example.com/pull/1");

test("shows the whole page with the marks in place", () => {
  const body = render("## Old title\n\nkept *text*", "## New title\n\nkept *text*");
  assert.ok(body.includes(`\n## ${red("Old")}${green("New")} title <sub>`));
  assert.match(body, /\n\nkept \*text\* <sub>.*L3<\/a><\/sub>$/);
});

test("keeps tables and links intact", () => {
  assert.ok(render("| a | old x |", "| a | new x |").endsWith(`| a | ${red("old")}${green("new")} x |`));
  assert.match(
    render("The full story is told in [a](https://a.example) now", "The full story is told in [a](https://b.example) now"),
    /<del>\[a\]\(https:\/\/a\.example\)<\/del><mark>\[a\]\(https:\/\/b\.example\)<\/mark>/,
  );
});

test("shows edited code as a diff", () => {
  assert.match(render("```sh\nrun old\n```", "```sh\nrun new\n```"), /`{5}diff\n ```sh\n-run old\n\+run new\n ```\n`{5}/);
});

test("falls back to the changed parts of a page too long for a comment", () => {
  const long = "字".repeat(70_000);
  const body = render(`${long}\nthe old end`, `${long}\nthe new end`);
  assert.ok(body.length < 65_536);
  assert.match(body, /<mark>new<\/mark>/);
});

test("numbers unchanged lines too, except where a link would break them", () => {
  const rest = "\n\n- item\n\n---\n\n| a |\n|---|";
  const body = render(`the old title${rest}`, `the new title${rest}`);
  assert.match(body, /\n- item <sub>.*>L3<\/a><\/sub>\n\n---\n\n\| a \|\n\|---\|$/);
});

test("drops the numbers of unchanged lines before any text", () => {
  const long = Array.from({ length: 600 }, (_, i) => `line ${i}`).join("\n");
  const body = render(`the old title\n${long}`, `the new title\n${long}`);
  assert.match(body, />L1<\/a>/);
  assert.match(body, /\nline 599$/);
});

test("colors a sentence word by word, and leaves what TeX would misread to tags", () => {
  const body = render("a\n\n", "a\n\n次の文。\n\n100% sure");
  assert.ok(body.includes(`${green("次")}${green("の")}${green("文。")}`));
  assert.ok(body.includes("<mark>100% sure</mark>"));
});
