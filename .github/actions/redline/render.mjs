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

const words = new Intl.Segmenter("ja", { granularity: "word" });
// Characters that mean something to TeX or to inline Markdown.
const UNSAFE = /[\\{}$#%&^~`<>*_]/;

/** Math is the one syntax whose color GitHub keeps. It never wraps, so each word is its own. */
function colorize(type, text) {
  const chunks = [];
  for (const { segment } of words.segment(text)) {
    // Closing punctuation stays with its word, or it could start a line.
    if (chunks.length && /^[\p{Pe}\p{Pf}\p{Po}ー]+$/u.test(segment) && chunks.at(-1).trim())
      chunks[chunks.length - 1] += segment;
    else chunks.push(segment);
  }
  const color = { del: "red", ins: "green" }[type];
  return chunks
    .map((chunk) => (chunk.trim() ? `$\`\\color{${color}}{\\textsf{${chunk}}}\`$` : chunk))
    .join("");
}

function tagged(type, text) {
  const tag = { del: "del", ins: "mark" }[type];
  return `<${tag}>${neutralize(text)}</${tag}>`;
}

function mark(type, text, color) {
  // A tag across a cell border would break the table.
  return text
    .split(/(\s*\|\s*)/)
    .map((cell, i) => {
      if (i % 2 || !cell) return cell;
      if (!color) return tagged(type, cell);
      return cell
        .split(ATOMIC)
        .map((part, k) => {
          if (!part) return "";
          // Links and code would die inside math, so they keep a plain mark.
          const live = k % 2 && !part.startsWith("[[");
          return live || UNSAFE.test(part) ? tagged(type, part) : colorize(type, part);
        })
        .join("");
    })
    .join("");
}

function markLine(type, text, color) {
  if (!text.trim() || TABLE_RULE.test(text)) return type === "ins" ? text : "";
  const [prefix] = text.match(PREFIX);
  return prefix + mark(type, text.slice(prefix.length), color);
}

function renderRow({ line, before, after }, linkTo, { linkUnchanged, color }) {
  if (after === null) return markLine("del", before, color);
  const link = UNLINKABLE.test(after) ? "" : ` ${linkTo(line)}`;
  if (before === after) return neutralize(after) + (linkUnchanged ? link : "");
  if (before === null) return markLine("ins", after, color) + link;
  const [was] = before.match(PREFIX);
  const [now] = after.match(PREFIX);
  if (was.replace(/\d+/, "1") !== now.replace(/\d+/, "1"))
    return `${markLine("del", before, color)}\n${markLine("ins", after, color)}${link}`;
  const inline = diffLine(before.slice(was.length), after.slice(now.length))
    .map(({ type, text }) => (type === "same" ? neutralize(text) : mark(type, text, color)))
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

function renderBlocks(rows, linkTo, options) {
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
          : renderRow(rows[i], linkTo, options);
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
  // Links and color outweigh the text, so a long page gives those up before any of it.
  for (const options of [
    { linkUnchanged: true, color: true },
    { linkUnchanged: false, color: true },
    { linkUnchanged: false, color: false },
  ]) {
    blocks = renderBlocks(rows, linkTo, options);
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
