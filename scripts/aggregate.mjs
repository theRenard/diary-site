#!/usr/bin/env node
// Raccoglie le cartelle diary/ dal ramo "diary" di ogni repository (online su GitHub e/o
// in cartelle locali) e le trasforma nei contenuti del sito.
//
// Uso:
//   node scripts/aggregate.mjs                       usa la configurazione di diary.config.json
//   node scripts/aggregate.mjs --source local        solo cartelle locali
//   node scripts/aggregate.mjs --source github       solo GitHub
//   node scripts/aggregate.mjs --repo nome-repo      solo quel repo
//   node scripts/aggregate.mjs --include-drafts      include anche i capitoli in bozza (anteprima)
//   node scripts/aggregate.mjs --dry-run             mostra cosa farebbe senza scrivere
//
// Scrive:
//   src/content/diary/<repo>/<capitolo>.md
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
const base = (config.site?.base || process.env.SITE_BASE || '/').replace(/\/?$/, '/').replace(/^(?!\/)/, '/');
const publish = includeDrafts ? ['draft', 'published'] : config.publish || ['published'];

const log = (...m) => console.log(...m);
const warn = (...m) => console.warn('avviso:', ...m);

// ---------- sorgenti ----------
// Ogni sorgente restituisce { name, url, source, description?, language?, stars?, pushedAt?, files: Map<path, Buffer> }

const included = (name) => {
  if (onlyRepo) return name === onlyRepo;
  if (config.exclude?.includes(name)) return false;
  if (config.include?.length) return config.include.includes(name);
  return true;
};

const isDiaryPath = (p) => p.startsWith('diary/') && !posix.basename(p).startsWith('.');

// --- locale ---
const expand = (p) => (p.startsWith('~') ? join(homedir(), p.slice(1)) : resolve(p));
const git = (repo, ...a) => execFileSync('git', ['-C', repo, ...a], { maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

function readLocal() {
  const found = [];
  for (const rootDir of (config.localRoots || []).map(expand)) {
    if (!existsSync(rootDir)) {
      warn(`cartella locale non trovata: ${rootDir}`);
      continue;
    }
    for (const entry of readdirSync(rootDir)) {
      const repo = join(rootDir, entry);
      // Salta i worktree (hanno un file .git, non una cartella): per esempio <repo>-diary.
      if (!statSync(repo).isDirectory() || !existsSync(join(repo, '.git')) || !statSync(join(repo, '.git')).isDirectory()) continue;
      let ref = null;
      for (const r of [branch, `origin/${branch}`]) {
        try {
          git(repo, 'rev-parse', '--verify', '--quiet', r);
          ref = r;
          break;
        } catch {
          /* prova il prossimo */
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
        /* nessun remote */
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
        /* nessun commit */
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
    warn('github.user non configurato in diary.config.json: salto GitHub');
    return [];
  }
  const token = githubToken();
  const headers = { 'User-Agent': 'diary-site', Accept: 'application/vnd.github+json', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
  const api = async (path, raw = false) => {
    const res = await fetch(`https://api.github.com${path}`, { headers: raw ? { ...headers, Accept: 'application/vnd.github.raw+json' } : headers });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`GitHub ${res.status} su ${path}`);
    return raw ? Buffer.from(await res.arrayBuffer()) : res.json();
  };

  // Elenco repo
  const repos = [];
  for (let page = 1; page < 50; page++) {
    const list = config.github.includePrivate && token
      ? await api(`/user/repos?affiliation=owner&per_page=100&page=${page}`)
      : await api(`/users/${user}/repos?type=owner&per_page=100&page=${page}`);
    if (!list || !list.length) break;
    repos.push(...list);
    if (list.length < 100) break;
  }
  log(`GitHub: ${repos.length} repository trovati per ${user}`);

  const found = [];
  const queue = repos.filter((r) => !(config.github.skipForks !== false && r.fork) && included(r.name));
  let next = 0;
  const worker = async () => {
    while (next < queue.length) {
      const r = queue[next++];
      try {
        const tree = await api(`/repos/${r.full_name}/git/trees/${encodeURIComponent(branch)}?recursive=1`);
        if (!tree) continue;
        const paths = tree.tree.filter((t) => t.type === 'blob' && isDiaryPath(t.path)).map((t) => t.path);
        if (!paths.length) continue;
        const files = new Map();
        for (const p of paths) {
          const buf = await api(`/repos/${r.full_name}/contents/${p.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(branch)}`, true);
          if (buf) files.set(p, buf);
        }
        found.push({ name: r.name, url: r.html_url, source: 'github', description: r.description, language: r.language, stars: r.stargazers_count, pushedAt: r.pushed_at, files });
      } catch (e) {
        warn(`${r.full_name}: ${e.message}`);
      }
    }
  };
  await Promise.all(Array.from({ length: 5 }, worker));
  return found;
}

// ---------- elaborazione ----------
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
      warn(`${repo.name}/${file}: manca il frontmatter o il titolo, salto`);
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
      warn(`${repo.name}/${file}: manca la data, salto`);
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

  result.project = {
    repo: repo.name,
    title: index.title || repo.name,
    summary: index.summary || repo.description || '',
    status: index.status || 'attivo',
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

  // Stesso repo da due sorgenti: vince quella indicata in config.prefer (default local).
  const prefer = config.prefer || 'local';
  const byName = new Map();
  for (const r of found) {
    const prev = byName.get(r.name);
    if (!prev || r.source === prefer) byName.set(r.name, r);
  }
  const repos = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name));
  log(`Diari trovati: ${repos.length}`);

  const built = repos.map((r) => ({ repo: r, ...build(r) }));
  const total = built.reduce((s, b) => s + b.entries.length, 0);
  for (const b of built) log(`  ${b.repo.name.padEnd(32)} ${String(b.entries.length).padStart(3)} capitoli  (${b.repo.source}${b.skipped ? `, ${b.skipped} saltati` : ''})`);

  if (dryRun) {
    log('Dry run: nessun file scritto.');
    return;
  }
  if (!repos.length) {
    warn('nessun diario trovato: lascio invariati i contenuti esistenti (compreso l\'esempio).');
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
  log(`Scritti ${total} capitoli e ${projects.length} progetti.`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
