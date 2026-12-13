#!/usr/bin/env node
// Checks the diary/ folder before saving: frontmatter, images, secrets.
// Usage: node check-diary.mjs <path>/diary
// Exits with code 1 if it finds errors. No external dependencies.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';

const dir = resolve(process.argv[2] || 'diary');
if (!existsSync(dir)) {
  console.error(`Folder not found: ${dir}`);
  process.exit(1);
}

const errors = [];
const warnings = [];

const SECRET_PATTERNS = [
  [/AKIA[0-9A-Z]{16}/, 'AWS key'],
  [/gh[pousr]_[A-Za-z0-9]{30,}/, 'GitHub token'],
  [/github_pat_[A-Za-z0-9_]{30,}/, 'GitHub token'],
  [/xox[abprs]-[A-Za-z0-9-]{10,}/, 'Slack token'],
  [/sk-[A-Za-z0-9]{20,}/, 'API key'],
  [/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, 'private key'],
  [/(?:password|passwd|pwd|secret|token|api[_-]?key)\s*[:=]\s*["']?[^\s"']{8,}/i, 'possible credential'],
];
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const walk = (d) =>
  readdirSync(d).flatMap((n) => {
    const p = join(d, n);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });

const frontmatter = (text) => {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  return m ? m[1] : null;
};
const hasKey = (fm, key) => new RegExp(`^${key}\\s*:`, 'm').test(fm);

const files = walk(dir).filter((f) => f.endsWith('.md'));
for (const f of files) {
  const rel = f.slice(dir.length + 1);
  const text = readFileSync(f, 'utf8');
  const isEntry = rel.startsWith('entries/') || rel.startsWith('entries\\');

  const fm = frontmatter(text);
  if (isEntry) {
    if (!fm) {
      errors.push(`${rel}: missing the opening block (frontmatter)`);
    } else {
      for (const k of ['title', 'date', 'status']) {
        if (!hasKey(fm, k)) errors.push(`${rel}: missing the field "${k}"`);
      }
      const st = fm.match(/^status\s*:\s*["']?([\w-]+)/m);
      if (st && !['draft', 'published'].includes(st[1])) errors.push(`${rel}: status must be draft or published`);
      if (!/^\d{4}-\d{2}-/.test(basename(f))) warnings.push(`${rel}: the file name should start with YYYY-MM-`);
    }
    const words = text.replace(/^---[\s\S]*?---/, '').split(/\s+/).filter(Boolean).length;
    if (words < 80) warnings.push(`${rel}: very short text (${words} words)`);
  }

  // Referenced images
  for (const m of text.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const target = m[1];
    if (/^(https?:)?\/\//.test(target)) continue;
    const abs = resolve(join(f, '..'), target);
    if (!existsSync(abs) && !existsSync(resolve(dir, target.replace(/^\.\.\//, '')))) {
      errors.push(`${rel}: image not found: ${target}`);
    }
  }

  // Secrets and emails
  for (const [re, label] of SECRET_PATTERNS) {
    if (re.test(text)) errors.push(`${rel}: ${label} in the text, remove it`);
  }
  const emails = [...new Set(text.match(EMAIL) || [])];
  if (emails.length) warnings.push(`${rel}: email addresses present (${emails.join(', ')}), check that they can be published`);
}

if (!files.length) warnings.push('no markdown files found');
for (const w of warnings) console.log(`warning: ${w}`);
for (const e of errors) console.log(`ERROR: ${e}`);
console.log(`\n${files.length} files checked, ${errors.length} errors, ${warnings.length} warnings.`);
process.exit(errors.length ? 1 : 0);
