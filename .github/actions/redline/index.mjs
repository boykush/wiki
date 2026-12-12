import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { diffDocument, isRewritten } from "./diff.mjs";
import { MARKER, renderComment } from "./render.mjs";

const { GITHUB_API_URL, GITHUB_EVENT_PATH, GITHUB_REPOSITORY } = process.env;
const { INPUT_PATHS, INPUT_TOKEN } = process.env;
const maxFiles = Number(process.env["INPUT_MAX-FILES"]);

const git = (...args) =>
  execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });

async function api(method, path, body) {
  const res = await fetch(`${GITHUB_API_URL}/repos/${GITHUB_REPOSITORY}${path}`, {
    method,
    headers: {
      accept: "application/vnd.github+json",
      authorization: `Bearer ${INPUT_TOKEN}`,
    },
    body: body && JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return res.status === 204 ? null : res.json();
}

/** Lists files edited in place or renamed; a new file has no earlier text to mark up. */
function editedFiles(base, head, paths) {
  const fields = git(
    "diff", "--name-status", "-z", "-M", "--diff-filter=MR", base, head, "--", ...paths,
  ).split("\0");
  const files = [];
  for (let i = 0; i < fields.length - 1; ) {
    const renamed = fields[i++].startsWith("R");
    const from = fields[i++];
    files.push({ from, path: renamed ? fields[i++] : from });
  }
  return files;
}

async function reviewComments(number) {
  const all = [];
  for (let page = 1; ; page++) {
    const batch = await api("GET", `/pulls/${number}/comments?per_page=100&page=${page}`);
    all.push(...batch);
    if (batch.length < 100) return all;
  }
}

const { pull_request: pr } = JSON.parse(readFileSync(GITHUB_EVENT_PATH, "utf8"));
if (!pr) throw new Error("This action runs on pull_request events only.");
if (!Number.isInteger(maxFiles) || maxFiles < 0) throw new Error("max-files must be a whole number.");

const base = git("merge-base", pr.base.sha, pr.head.sha).trim();
const paths = INPUT_PATHS.split("\n").map((p) => p.trim()).filter(Boolean);
let files = editedFiles(base, pr.head.sha, paths)
  .map(({ from, path }) => ({
    path,
    rows: diffDocument(git("show", `${base}:${from}`), git("show", `${pr.head.sha}:${path}`)),
  }))
  .filter((f) => f.rows.some(isRewritten));

if (files.length > maxFiles) {
  console.log(`::notice::${files.length} files have rewritten lines, over max-files (${maxFiles}); not commenting.`);
  files = [];
}

const comments = await reviewComments(pr.number);
const replied = new Set(comments.map((c) => c.in_reply_to_id));
// Anyone can paste the marker, so only a bot's comment counts as ours.
const ours = comments.filter((c) => c.user?.type === "Bot" && c.body?.startsWith(MARKER));

for (const file of files) {
  const body = renderComment(file, pr.html_url);
  const existing = ours.find((c) => c.path === file.path);
  if (!existing)
    await api("POST", `/pulls/${pr.number}/comments`, {
      body,
      commit_id: pr.head.sha,
      path: file.path,
      subject_type: "file",
    });
  else if (existing.body !== body) await api("PATCH", `/pulls/comments/${existing.id}`, { body });
}
// A comment someone replied to stays: deleting it would orphan the conversation.
for (const c of ours)
  if (!files.some((f) => f.path === c.path) && !replied.has(c.id))
    await api("DELETE", `/pulls/comments/${c.id}`);

console.log(`Commented on ${files.length} file(s).`);
