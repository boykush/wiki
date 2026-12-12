// Below this similarity two sentences share only stray particles, and marks inside them mislead.
const SENTENCE_THRESHOLD = 0.2;
const LINE_THRESHOLD = 0.3;
// Past this many cells the LCS table costs more than the precision is worth.
const MAX_CELLS = 4_000_000;

const words = new Intl.Segmenter("ja", { granularity: "word" });

// Marks inside a link, code span or URL would split its syntax, so each is one token.
export const ATOMIC =
  /(\[\[[^\]]*\]\]|`[^`]*`|!?\[[^\]]*\]\([^)]*\)|<https?:\/\/[^>]*>|https?:\/\/[^\s<>)"'、。]+)/;

export function tokenize(text) {
  return text
    .split(ATOMIC)
    .flatMap((part, i) =>
      i % 2 ? [part] : Array.from(words.segment(part), (s) => s.segment),
    );
}

export function splitSentences(text) {
  return text.match(/[^。！？]+[。！？]*|[。！？]+/g) ?? [];
}

/** Diffs two arrays into runs of { type: "same" | "del" | "ins", items }. */
export function diffArrays(a, b) {
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let end = 0;
  while (
    end < a.length - start &&
    end < b.length - start &&
    a[a.length - 1 - end] === b[b.length - 1 - end]
  )
    end++;
  const x = a.slice(start, a.length - end);
  const y = b.slice(start, b.length - end);

  const runs = [];
  const push = (type, items) => {
    if (!items.length) return;
    const last = runs.at(-1);
    if (last?.type === type) last.items.push(...items);
    else runs.push({ type, items: [...items] });
  };

  push("same", a.slice(0, start));
  if (x.length * y.length > MAX_CELLS) {
    push("del", x);
    push("ins", y);
  } else {
    const width = y.length + 1;
    const lcs = new Uint32Array((x.length + 1) * width);
    for (let i = x.length - 1; i >= 0; i--)
      for (let j = y.length - 1; j >= 0; j--)
        lcs[i * width + j] =
          x[i] === y[j]
            ? lcs[(i + 1) * width + j + 1] + 1
            : Math.max(lcs[(i + 1) * width + j], lcs[i * width + j + 1]);
    let i = 0;
    let j = 0;
    while (i < x.length || j < y.length) {
      if (i < x.length && j < y.length && x[i] === y[j]) {
        push("same", [x[i]]);
        i++;
        j++;
      } else if (
        j === y.length ||
        (i < x.length && lcs[(i + 1) * width + j] >= lcs[i * width + j + 1])
      )
        push("del", [x[i++]]);
      else push("ins", [y[j++]]);
    }
  }
  push("same", a.slice(a.length - end));
  return runs;
}

/** Share of the two texts' characters that sit in tokens common to both, from 0 to 1. */
export function similarity(a, b) {
  if (a === b) return 1;
  const same = diffArrays(tokenize(a), tokenize(b))
    .filter((r) => r.type === "same")
    .reduce((n, r) => n + r.items.join("").length, 0);
  return (2 * same) / (a.length + b.length);
}

/** Pairs items in order, maximizing total similarity; an unpaired item gets null. */
export function align(a, b, threshold) {
  if (a.length * b.length > 10_000)
    return [...a.map((_, i) => [i, null]), ...b.map((_, j) => [null, j])];
  const sim = a.map((x) => b.map((y) => similarity(x, y)));
  const best = Array.from({ length: a.length + 1 }, () =>
    new Array(b.length + 1).fill(0),
  );
  const paired = (i, j) =>
    sim[i][j] >= threshold ? sim[i][j] + best[i + 1][j + 1] : -1;
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--)
      best[i][j] = Math.max(best[i + 1][j], best[i][j + 1], paired(i, j));
  const pairs = [];
  let i = 0;
  let j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && paired(i, j) === best[i][j])
      pairs.push([i++, j++]);
    else if (j === b.length || (i < a.length && best[i + 1][j] === best[i][j]))
      pairs.push([i++, null]);
    else pairs.push([null, j++]);
  }
  return pairs;
}

const toText = ({ type, items }) => ({ type, text: items.join("") });

// A lone particle that happens to match between two edits only chops them up.
function absorbShortMatches(runs) {
  const out = [];
  let del = "";
  let ins = "";
  const flush = () => {
    if (del) out.push({ type: "del", text: del });
    if (ins) out.push({ type: "ins", text: ins });
    del = ins = "";
  };
  runs.forEach(({ type, text }, i) => {
    if (type === "del") del += text;
    else if (type === "ins") ins += text;
    else if (del && ins && i < runs.length - 1 && /^[\p{sc=Hiragana}\s]{1,2}$/u.test(text)) {
      del += text;
      ins += text;
    } else {
      flush();
      out.push({ type, text });
    }
  });
  flush();
  return out;
}

/** Diffs one line, choosing for each sentence between marks inside it and old-then-new. */
export function diffLine(before, after) {
  const a = splitSentences(before);
  const b = splitSentences(after);
  return align(a, b, SENTENCE_THRESHOLD).flatMap(([i, j]) => {
    if (j === null) return [{ type: "del", text: a[i] }];
    if (i === null) return [{ type: "ins", text: b[j] }];
    return absorbShortMatches(
      diffArrays(tokenize(a[i]), tokenize(b[j])).map(toText),
    );
  });
}

/**
 * Pairs the lines of two documents as { line, before, after }, in reading order.
 * `line` counts in the new document; an added line has a null `before`, a removed one a null `after`.
 */
export function diffDocument(before, after) {
  const rows = [];
  let line = 1;
  const runs = diffArrays(before.split(/\r?\n/), after.split(/\r?\n/));
  for (let k = 0; k < runs.length; ) {
    if (runs[k].type === "same") {
      for (const text of runs[k++].items) rows.push({ line: line++, before: text, after: text });
      continue;
    }
    const dels = [];
    const inss = [];
    for (; k < runs.length && runs[k].type !== "same"; k++)
      (runs[k].type === "del" ? dels : inss).push(...runs[k].items);
    for (const [i, j] of align(dels, inss, LINE_THRESHOLD))
      rows.push({
        line: j === null ? null : line + j,
        before: i === null ? null : dels[i],
        after: j === null ? null : inss[j],
      });
    line += inss.length;
  }
  return rows;
}

export const isRewritten = ({ before, after }) =>
  before !== null && after !== null && before !== after;
