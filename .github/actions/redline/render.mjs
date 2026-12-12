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

const mark = {
  same: (t) => t,
  del: (t) => `<del>${t}</del>`,
  ins: (t) => `<ins><b>${t}</b></ins>`,
};

/** Renders one file's comment; each line number links to that line of the diff. */
export function renderComment({ path, edits }, prUrl) {
  const anchor = `${prUrl}/files#diff-${createHash("sha256").update(path).digest("hex")}`;
  let body = MARKER;
  let omitted = 0;
  for (const { line, runs } of edits) {
    const text = runs.map((r) => mark[r.type](escapeText(r.text))).join("");
    const section = `\n\n<a href="${anchor}R${line}">L${line}</a> ${text}`;
    if (body.length + section.length > MAX_BODY) omitted++;
    else body += section;
  }
  if (omitted) body += `\n\n<sub>${omitted} more line(s) did not fit in a comment.</sub>`;
  return body;
}
