import { createHash } from "node:crypto";
import { ATOMIC, diffLine } from "./diff.mjs";

export const MARKER = "<!-- redline -->";
// GitHub rejects a comment body over 65,536 characters.
const MAX_BODY = 60_000;
const ZWSP = "&#8203;";

// Block syntax has to stay at the start of the line, outside any mark.
const PREFIX = /^\s*(?:#{1,6}\s+|(?:>\s?)+|(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s+)?)?/;
const FENCE = /^\s*(`{3,}|~{3,})/;
const TABLE_RULE = /^\s*\|[\s:|-]+$/;
// Text after any of these would change what the line means.
const UNLINKABLE = /^\s*(?:\||([-*_=])(?:\s*\1)*\s*$|\[[^\]]+\]:|$)/;

/** Keeps Markdown as it is, but stops it from notifying people or linking back to issues. */
export function neutralize(text) {
  return text
    .split(ATOMIC)
    .map((part, i) =>
      i % 2
        ? part.replace(/github\.com(?=\/[^/\s]+\/[^/\s]+\/(?:issues|pull|commit|discussions)\/)/g, "redirect.github.com")
        : part.replace(/@(?=\w)|#(?=\d)|\bGH-(?=\d)/gi, `$&${ZWSP}`),
    )
    .join("");
}

function mark(type, text) {
  // The highlight alone is faint on the dark theme, hence the underline.
  const [open, close] = { del: ["<del>", "</del>"], ins: ["<ins><mark>", "</mark></ins>"] }[type];
  // A tag across a cell border would break the table.
  return text
    .split(/(\s*\|\s*)/)
    .map((part, i) => (i % 2 || !part ? part : `${open}${neutralize(part)}${close}`))
    .join("");
}

function markLine(type, text) {
  if (!text.trim() || TABLE_RULE.test(text)) return type === "ins" ? text : "";
  const [prefix] = text.match(PREFIX);
  return prefix + mark(type, text.slice(prefix.length));
}

function renderRow({ line, before, after }, linkTo, linkUnchanged) {
  if (after === null) return markLine("del", before);
  const link = UNLINKABLE.test(after) ? "" : ` ${linkTo(line)}`;
  if (before === after) return neutralize(after) + (linkUnchanged ? link : "");
  if (before === null) return markLine("ins", after) + link;
  const [was] = before.match(PREFIX);
  const [now] = after.match(PREFIX);
  if (was.replace(/\d+/, "1") !== now.replace(/\d+/, "1"))
    return `${markLine("del", before)}\n${markLine("ins", after)}${link}`;
  const inline = diffLine(before.slice(was.length), after.slice(now.length))
    .map(({ type, text }) => (type === "same" ? neutralize(text) : mark(type, text)))
    .join("");
  return now + inline + link;
}

const isChanged = (row) => row.before !== row.after;

/** Renders code or front matter, where marks would show as text, as a colored diff. */
function renderVerbatim(rows, linkTo) {
  const lines = rows.flatMap(({ before, after }) =>
    before === after
      ? [` ${after}`]
      : [before !== null && `-${before}`, after !== null && `+${after}`].filter(Boolean),
  );
  const line = rows.find((r) => isChanged(r) && r.line)?.line;
  return `\`\`\`\`\`diff\n${lines.join("\n")}\n\`\`\`\`\`${line ? `\n${linkTo(line)}` : ""}`;
}

/** Finds where the code fence or front matter opening at `start` ends, or null if none opens. */
function verbatimEnd(rows, start) {
  const text = (row) => row.after ?? row.before;
  const fence = text(rows[start]).match(FENCE)?.[1];
  if (!fence && !(start === 0 && text(rows[0]) === "---")) return null;
  const closes = (row) =>
    fence ? text(row).trim().startsWith(fence) : text(row) === "---";
  const end = rows.findIndex((row, i) => i > start && closes(row));
  return end < 0 ? rows.length - 1 : end;
}

function renderBlocks(rows, linkTo, linkUnchanged) {
  const blocks = [];
  for (let i = 0; i < rows.length; i++) {
    const end = verbatimEnd(rows, i);
    const part = rows.slice(i, (end ?? i) + 1);
    const changed = part.some(isChanged);
    const text =
      end !== null && (changed || i === 0 && !FENCE.test(rows[0].after ?? ""))
        ? renderVerbatim(part, linkTo)
        : end !== null
          ? part.map((r) => r.after).join("\n")
          : renderRow(rows[i], linkTo, linkUnchanged);
    blocks.push({ changed, text });
    i = end ?? i;
  }
  return blocks;
}

/** Renders the whole page as it reads, old words struck out beside the new ones. */
export function renderComment({ path, rows }, prUrl) {
  const anchor = `${prUrl}/files#diff-${createHash("sha256").update(path).digest("hex")}`;
  const linkTo = (line) => `<sub><a href="${anchor}R${line}">L${line}</a></sub>`;
  let blocks;
  // The links outweigh the text, so a long page gives up those on unchanged lines first.
  for (const linkUnchanged of [true, false]) {
    blocks = renderBlocks(rows, linkTo, linkUnchanged);
    const page = `${MARKER}\n${blocks.map((b) => b.text).join("\n")}`;
    if (page.length <= MAX_BODY) return page;
  }
  // Too long for a comment: fall back to the changed parts alone.
  let body = MARKER;
  for (const { text } of blocks.filter((b) => b.changed)) {
    if (body.length + text.length > MAX_BODY) return `${body}\n\n…`;
    body += `\n\n${text}`;
  }
  return body;
}
