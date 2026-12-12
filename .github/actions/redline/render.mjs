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

// Unchanged text kept on each side of an edit; the rest of a long line is cut.
const CONTEXT = 24;

function trim(text, isFirst, isLast) {
  const head = isFirst ? 0 : CONTEXT;
  const tail = isLast ? 0 : CONTEXT;
  const chars = Array.from(text);
  if (chars.length <= head + tail + 1) return text;
  return `${chars.slice(0, head).join("")}…${tail ? chars.slice(-tail).join("") : ""}`;
}

/** Renders one side of an edit, highlighting the words the other side does not have. */
function renderSide(runs, other) {
  // With nothing in common the whole line would light up, which points at nothing.
  const highlight = runs.some((r) => r.type === "same");
  return runs
    .map(({ type, text }, i) => {
      if (type === other) return "";
      if (type === "same") return escapeText(trim(text, i === 0, i === runs.length - 1));
      return highlight ? `<mark>${escapeText(text)}</mark>` : escapeText(text);
    })
    .join("");
}

/** Renders one file's comment; each line number links to that line of the diff. */
export function renderComment({ path, edits }, prUrl) {
  const anchor = `${prUrl}/files#diff-${createHash("sha256").update(path).digest("hex")}`;
  let body = `${MARKER}\n<sub>Rewritten lines, before and after. Nothing here asks for a change.</sub>\n\n<table>`;
  let omitted = 0;
  for (const { line, runs } of edits) {
    const section =
      `\n<tr><td rowspan="2"><a href="${anchor}R${line}">L${line}</a></td>` +
      `<td>−</td><td>${renderSide(runs, "ins")}</td></tr>` +
      `\n<tr><td>+</td><td>${renderSide(runs, "del")}</td></tr>`;
    if (body.length + section.length > MAX_BODY) omitted++;
    else body += section;
  }
  body += "\n</table>";
  if (omitted) body += `\n\n<sub>${omitted} more line(s) did not fit in a comment.</sub>`;
  return body;
}
