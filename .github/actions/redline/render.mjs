import { createHash } from "node:crypto";

export const MARKER = "<!-- redline -->";
// GitHub rejects a comment body over 65,536 characters.
const MAX_BODY = 60_000;
const ZWSP = "&#8203;";

/** Makes text show literally: no markup, and no mention or cross-reference of its own. */
export function escapeText(text) {
  return text
    .replace(/[&<>"'\\`*_{}[\]()+\-.!|~$#:@]/g, (c) => `&#${c.charCodeAt(0)};`)
    .replace(/(&#64;|&#35;|&#58;(?=\/\/))/g, `$1${ZWSP}`)
    .replace(/\b(GH|www)(?=&#)/gi, `$1${ZWSP}`);
}

const HEADING = /^(#{1,6})\s+/;
const ITEM = /^\s*(?:[-*+]|\d+\.)\s+/;

function renderInline(text) {
  return text
    .split(/(`[^`]+`)/)
    .map((part, i) => (i % 2 ? `<code>${escapeText(part.slice(1, -1))}</code>` : escapeText(part)))
    .join("");
}

/** Renders runs as the block their Markdown makes: a heading, a list item or a paragraph. */
function renderBlock(runs, link) {
  const [first, ...rest] = runs;
  const heading = first.text.match(HEADING);
  const prefix = heading ?? first.text.match(ITEM);
  const shown = prefix ? [{ ...first, text: first.text.slice(prefix[0].length) }, ...rest] : runs;
  const tags = { del: "del", ins: "mark" };
  const html = shown
    .filter((r) => r.text)
    .map(({ type, text }) => {
      const tag = tags[type];
      return tag ? `<${tag}>${renderInline(text)}</${tag}>` : renderInline(text);
    })
    .join("");
  if (heading) {
    // A comment is no place for page-sized headings.
    const tag = `h${Math.max(3, heading[1].length)}`;
    return `\n<${tag}>${html}${link}</${tag}>`;
  }
  return prefix ? `\n<ul><li>${html}${link}</li></ul>` : `\n<p>${html}${link}</p>`;
}

function renderEdit(runs, link) {
  if (runs.some((r) => r.type === "same")) return renderBlock(runs, link);
  // Nothing survived: the old block struck out, then the new one to read as plain text.
  const text = (type) => runs.filter((r) => r.type === type).map((r) => r.text).join("");
  const before = text("del");
  const after = text("ins");
  return (
    (before && renderBlock([{ type: "del", text: before }], after ? "" : link)) +
    (after && renderBlock([{ type: "same", text: after }], link))
  );
}

/** Renders one file's comment; each block links to its line of the diff. */
export function renderComment({ path, edits }, prUrl) {
  const anchor = `${prUrl}/files#diff-${createHash("sha256").update(path).digest("hex")}`;
  let body = `${MARKER}\n<sub>Rewritten text, marked up for reading. Nothing here asks for a change.</sub>\n`;
  let omitted = 0;
  for (const { line, runs } of edits) {
    const section = renderEdit(runs, ` <sub><a href="${anchor}R${line}">L${line}</a></sub>`);
    if (body.length + section.length > MAX_BODY) omitted++;
    else body += section;
  }
  if (omitted) body += `\n\n<sub>${omitted} more line(s) did not fit in a comment.</sub>`;
  return body;
}
