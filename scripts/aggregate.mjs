#!/usr/bin/env node
// Collects the diary/ folders from the "diary" branch of each repository (online on GitHub and/or
// in local folders) and turns them into the site content.
//
// Usage:
//   node scripts/aggregate.mjs                       uses the settings in diary.config.json
//   node scripts/aggregate.mjs --source local        local folders only
//   node scripts/aggregate.mjs --source github       GitHub only
//   node scripts/aggregate.mjs --repo repo-name      that repo only
//   node scripts/aggregate.mjs --include-drafts      also include draft chapters (preview)
//   node scripts/aggregate.mjs --dry-run             show what it would do without writing
//
// Writes:
//   src/content/diary/<repo>/<chapter>.md
//   public/diary/<repo>/assets/*
//   src/data/projects.json
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync, statSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from './lib/frontmatter.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const flag = (n) => args.includes(`--${n}`);
const opt = (n, d) => {
  const i = args.indexOf(`--${n}`);
  return i >= 0 && args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : d;
};

const config = JSON.parse(readFileSync(join(ROOT, 'diary.config.json'), 'utf8'));
const source = opt('source', config.source || 'both');
const onlyRepo = opt('repo', null);
const includeDrafts = flag('include-drafts');
const dryRun = flag('dry-run');
const branch = config.branch || 'diary';
const base = (process.env.SITE_BASE || config.site?.base || '/').replace(/\/?$/, '/').replace(/^(?!\/)/, '/');
const publish = includeDrafts ? ['draft', 'published'] : config.publish || ['published'];

const log = (...m) => console.log(...m);
const warn = (...m) => console.warn('warning:', ...m);

// ---------- sources ----------
// Each source returns { name, url, source, description?, language?, stars?, pushedAt?, files: Map<path, Buffer> }

const included = (name) => {
  if (onlyRepo) return name === onlyRepo;
  if (config.exclude?.includes(name)) return false;
  if (config.include?.length) return config.include.includes(name);
  return true;
};

const isDiaryPath = (p) => p.startsWith('diary/') && !posix.basename(p).startsWith('.');

// --- local ---
const expand = (p) => (p.startsWith('~') ? join(homedir(), p.slice(1)) : resolve(p));
const git = (repo, ...a) => execFileSync('git', ['-C', repo, ...a], { maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

function readLocal() {
  const found = [];
  for (const rootDir of (config.localRoots || []).map(expand)) {
    if (!existsSync(rootDir)) {
      warn(`local folder not found: ${rootDir}`);
      continue;
    }
    for (const entry of readdirSync(rootDir)) {
      const repo = join(rootDir, entry);
      // Skip worktrees (they have a .git file, not a folder): for example <repo>-diary.
      if (!statSync(repo).isDirectory() || !existsSync(join(repo, '.git')) || !statSync(join(repo, '.git')).isDirectory()) continue;
      let ref = null;
      for (const r of [branch, `origin/${branch}`]) {
        try {
          git(repo, 'rev-parse', '--verify', '--quiet', r);
          ref = r;
          break;
        } catch {
          /* try the next one */
        }
      }
      if (!ref) continue;
      let name = entry;
      let url = null;
      try {
        const remote = git(repo, 'config', '--get', 'remote.origin.url').toString().trim();
        const m = remote.match(/github\.com[:/]([^/]+)\/(.+?)(?:\.git)?$/);
        if (m) {
          name = m[2];
          url = `https://github.com/${m[1]}/${m[2]}`;
        }
      } catch {
        /* no remote */
      }
      if (!included(name)) continue;
      const paths = git(repo, 'ls-tree', '-r', '--name-only', '-z', ref, '--', 'diary')
        .toString()
        .split('\0')
        .filter(Boolean)
        .filter(isDiaryPath);
      const files = new Map();
      for (const p of paths) files.set(p, git(repo, 'show', `${ref}:${p}`));
      let pushedAt = null;
      try {
        pushedAt = git(repo, 'log', '-1', '--format=%aI', 'HEAD').toString().trim() || null;
      } catch {
        /* no commits */
      }
      found.push({ name, url, source: 'local', pushedAt, files });
    }
  }
  return found;
}

// --- GitHub ---
function githubToken() {
  const t = process.env.DIARY_TOKEN || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (t) return t;
  try {
    return execFileSync('gh', ['auth', 'token'], { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  } catch {
    return null;
  }
}

async function readGithub() {
  const user = config.github?.user;
  if (!user || user.startsWith('[')) {
    warn('github.user not set in diary.config.json: skipping GitHub');
    return [];
  }
  const token = githubToken();
  const headers = { 'User-Agent': 'diary-site', Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const api = async (path, raw = false) => {
    const res = await fetch(`https://api.github.com${path}`, { headers: raw ? { ...headers, Accept: 'application/vnd.github.raw+json' } : headers });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GitHub ${res.status} on ${path}`);
    return raw ? Buffer.from(await res.arrayBuffer()) : res.json();
  };

  // Repo list
  const repos = [];
  for (let page = 1; page < 50; page++) {
    const list = config.github.includePrivate && token
      ? await api(`/user/repos?affiliation=owner&per_page=100&page=${page}`)
      : await api(`/users/${user}/repos?type=owner&per_page=100&page=${page}`);
    if (!list) throw new Error('GitHub repository listing unavailable');
    if (!list.length) break;
    repos.push(...list);
    if (list.length < 100) break;
  }
  log(`GitHub: ${repos.length} repositories found for ${user}`);

  const found = [];
  const queue = repos.filter((r) => !(config.github.skipForks !== false && r.fork) && included(r.name));
  let next = 0;
  const worker = async () => {
    while (next < queue.length) {
      const r = queue[next++];
      try {
        const tree = await api(`/repos/${r.full_name}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
        if (!tree) continue;
        if (tree.truncated) throw new Error('Incomplete GitHub tree');
        const paths = tree.tree.filter((t) => t.type === 'blob' && isDiaryPath(t.path)).map((t) => t.path);
        if (!paths.length) continue;
        const files = new Map();
        for (const p of paths) {
          const buf = await api(`/repos/${r.full_name}/contents/${p.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`, true);
          if (!buf) throw new Error(`Missing diary file: ${p}`);
          files.set(p, buf);
        }
        found.push({ name: r.name, url: r.html_url, source: 'github', description: r.description, language: r.language, stars: r.stargazers_count, pushedAt: r.pushed_at, files });
      } catch (e) {
        throw new Error(`${r.full_name}: ${e.message}`, { cause: e });
      }
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  return found;
}

// ---------- processing ----------
const dateFromName = (file) => {
  const m = file.match(/^(\d{4})-(\d{2})(?:-(\d{2}))?/);
  return m ? `${m[1]}-${m[2]}-${m[3] || '01'}` : null;
};

const rewriteAssets = (body, repoName) => {
  const prefix = `${base}diary/${repoName}/assets/`;
  return body
    .replace(/(\]\()(?:\.\.\/|\.\/)?assets\//g, `$1${prefix}`)
    .replace(/(src=["'])(?:\.\.\/|\.\/)?assets\//g, `$1${prefix}`);
};

const toIso = (d) => (d instanceof Date ? d.toISOString().slice(0, 10) : d);

function build(repo) {
  const result = { entries: [], assets: [], project: null, skipped: 0 };
  const indexFile = repo.files.get('diary/index.md');
  let index = {};
  let indexBody = '';
  if (indexFile) {
    const p = parse(indexFile.toString('utf8'));
    index = p.data;
    indexBody = p.body.trim();
  }

  for (const [path, buf] of repo.files) {
    if (path.startsWith('diary/assets/')) {
      result.assets.push({ path: path.slice('diary/assets/'.length), buf });
      continue;
    }
    if (!path.startsWith('diary/entries/') || !path.endsWith('.md')) continue;
    const file = posix.basename(path);
    const { data, body, hasFrontmatter } = parse(buf.toString('utf8'));
    if (!hasFrontmatter || !data.title) {
      warn(`${repo.name}/${file}: missing frontmatter or title, skipping`);
      result.skipped++;
      continue;
    }
    const status = data.status || 'draft';
    if (!publish.includes(status)) {
      result.skipped++;
      continue;
    }
    const date = toIso(data.date) || dateFromName(file);
    if (!date) {
      warn(`${repo.name}/${file}: missing date, skipping`);
      result.skipped++;
      continue;
    }
    const fm = {
      title: data.title,
      date,
      summary: data.summary,
      tags: Array.isArray(data.tags) ? data.tags : [],
      status,
      repo: repo.name,
      repoUrl: repo.url || undefined,
      period: data.period ? { from: toIso(data.period.from), to: toIso(data.period.to) } : undefined,
      commits: data.commits || undefined,
      reconstructed: data.reconstructed === true,
      generated: data.generated !== false,
      cover: data.cover ? rewriteAssets(`](${data.cover})`, repo.name).slice(2, -1) : undefined,
    };
    result.entries.push({ file, content: stringify(fm, rewriteAssets(body, repo.name)), date });
  }

  // Keep assets referenced by selected chapters, including frontmatter covers.
  const used = new Set();
  for (const { content } of result.entries) {
    for (const match of content.matchAll(/(?:\]\(|src=["']|^cover: ")([^"')?#\n]+)/gm)) {
      used.add(match[1]);
    }
  }
  result.assets = result.assets.filter(a => used.has(`${base}diary/${repo.name}/assets/${a.path}`));

  result.project = {
    repo: repo.name,
    title: index.title || repo.name,
    summary: index.summary || repo.description || '',
    status: index.status || 'active',
    started: toIso(index.started) || null,
    stack: Array.isArray(index.stack) ? index.stack : repo.language ? [repo.language] : [],
    url: repo.url || null,
    stars: repo.stars ?? null,
    pushedAt: repo.pushedAt || null,
    entries: result.entries.length,
    lastEntry: result.entries.map((e) => e.date).sort().pop() || null,
    intro: indexBody,
  };
  return result;
}

// ---------- main ----------
async function main() {
  const found = [];
  if (source === 'local' || source === 'both') found.push(...readLocal());
  if (source === 'github' || source === 'both') found.push(...(await readGithub()));

  // Same repo from two sources: the one named in config.prefer wins (default local).
  const prefer = config.prefer || 'local';
  const byName = new Map();
  for (const r of found) {
    const prev = byName.get(r.name);
    if (!prev || r.source === prefer) byName.set(r.name, r);
  }
  const repos = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
  log(`Diaries found: ${repos.length}`);

  const built = repos.map((r) => ({ repo: r, ...build(r) }));
  const total = built.reduce((s, b) => s + b.entries.length, 0);
  for (const b of built) log(`  ${b.repo.name.padEnd(32)} ${String(b.entries.length).padStart(3)} chapters  (${b.repo.source}${b.skipped ? `, ${b.skipped} skipped` : ''})`);

  if (dryRun) {
    log('Dry run: no files written.');
    return;
  }
  if (source === 'github' && !onlyRepo) {
    const snapshot = join(ROOT, 'src/data/projects.json');
    const previous = existsSync(snapshot) ? JSON.parse(readFileSync(snapshot, 'utf8')) : [];
    const missing = previous.filter(p => included(p.repo) && !byName.has(p.repo));
    if (!total || missing.length) {
      throw new Error(`Incomplete GitHub collection (${total} chapters). Missing: ${missing.map(p => p.repo).join(', ')}`);
    }
  }
  if (!repos.length) {
    warn('no diaries found: leaving the existing content unchanged (including the example).');
    return;
  }

  const contentDir = join(ROOT, 'src/content/diary');
  const assetsDir = join(ROOT, 'public/diary');
  rmSync(contentDir, { recursive: true, force: true });
  rmSync(assetsDir, { recursive: true, force: true });
  mkdirSync(contentDir, { recursive: true });
  for (const b of built) {
    for (const e of b.entries) {
      const out = join(contentDir, b.repo.name, e.file);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, e.content);
    }
    for (const a of b.assets) {
      if (a.path.startsWith('.')) continue;
      const out = join(assetsDir, b.repo.name, 'assets', a.path);
      mkdirSync(dirname(out), { recursive: true });
      writeFileSync(out, a.buf);
    }
  }
  const projects = built.map((b) => b.project).sort((a, b) => (b.lastEntry || b.pushedAt || '').localeCompare(a.lastEntry || a.pushedAt || ''));
  writeFileSync(join(ROOT, 'src/data/projects.json'), JSON.stringify(projects, null, 2) + '\n');
  log(`Wrote ${total} chapters and ${projects.length} projects.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
