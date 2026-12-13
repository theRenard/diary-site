#!/usr/bin/env node
// Collects the commits not yet covered by the diary and groups them into candidate chapters.
// Usage: node collect-commits.mjs --repo <percorso> [--since <hash>] [--max-chunk 40] [--gap-days 45] [--until <data>] [--ref HEAD]
// Prints JSON to stdout. No external dependencies.
import { execFileSync } from 'node:child_process';

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : def;
};
const repo = opt('repo', process.cwd());
const since = opt('since', null);
const until = opt('until', null);
const ref = opt('ref', 'HEAD');
const maxChunk = Number(opt('max-chunk', 40));
const gapDays = Number(opt('gap-days', 45));

const git = (...a) =>
  execFileSync('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 });

const range = since && since !== 'null' ? `${since}..${ref}` : ref;
const logArgs = ['log', '--reverse', '--numstat', '--format=%x1e%H%x1f%aI%x1f%an%x1f%ae%x1f%s%x1f%b%x1f', range];
if (until) logArgs.splice(1, 0, `--until=${until}`);

let raw = '';
try {
  raw = git(...logArgs);
} catch (e) {
  console.error('git log failed:', e.message);
  process.exit(1);
}

// Tag -> commit (annotated tags too).
const tagsByCommit = {};
try {
  const out = git('for-each-ref', 'refs/tags', '--format=%(refname:short)%09%(objectname)%09%(*objectname)');
  for (const line of out.split('\n').filter(Boolean)) {
    const [name, obj, deref] = line.split('\t');
    const commit = deref || obj;
    (tagsByCommit[commit] ||= []).push(name);
  }
} catch {
  /* no tags */
}

const commits = raw
  .split('\x1e')
  .filter((s) => s.trim())
  .map((rec) => {
    const parts = rec.split('\x1f');
    const [hash, date, author, email, subject, body] = parts;
    const numstat = (parts[6] || '').split('\n').filter((l) => /^\S+\t\S+\t/.test(l));
    let ins = 0;
    let del = 0;
    const files = numstat.map((l) => {
      const [a, d, ...p] = l.split('\t');
      const add = a === '-' ? 0 : Number(a);
      const rem = d === '-' ? 0 : Number(d);
      ins += add;
      del += rem;
      return { path: p.join('\t'), add, del: rem };
    });
    const topFiles = [...files].sort((x, y) => y.add + y.del - (x.add + x.del)).slice(0, 5).map((f) => f.path);
    return {
      hash: hash.trim(),
      short: hash.trim().slice(0, 7),
      date,
      author,
      email,
      subject: subject.trim(),
      body: (body || '').trim(),
      files: files.length,
      insertions: ins,
      deletions: del,
      topFiles,
      tags: tagsByCommit[hash.trim()] || [],
    };
  });

// Grouping: start a new chapter after a pause > gapDays or when the maximum size is reached.
const chunks = [];
let cur = null;
for (const c of commits) {
  const t = new Date(c.date).getTime();
  const startNew = !cur || cur.commits.length >= maxChunk || t - cur.lastTime > gapDays * 86400000;
  if (startNew) {
    cur = { id: chunks.length + 1, commits: [], lastTime: t };
    chunks.push(cur);
  }
  cur.commits.push(c);
  cur.lastTime = t;
}

const result = {
  repo,
  range,
  head: commits.length ? commits[commits.length - 1].hash : null,
  total: commits.length,
  authors: Object.entries(
    commits.reduce((m, c) => ((m[`${c.author} <${c.email}>`] = (m[`${c.author} <${c.email}>`] || 0) + 1), m), {}),
  )
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({ name, count })),
  chunks: chunks.map((c) => ({
    id: c.id,
    from: c.commits[0].date,
    to: c.commits[c.commits.length - 1].date,
    count: c.commits.length,
    insertions: c.commits.reduce((s, x) => s + x.insertions, 0),
    deletions: c.commits.reduce((s, x) => s + x.deletions, 0),
    tags: c.commits.flatMap((x) => x.tags),
    commits: c.commits,
  })),
};
console.log(JSON.stringify(result, null, 2));
