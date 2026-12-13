#!/usr/bin/env node
// Controlla la cartella diary/ prima del salvataggio: frontmatter, immagini, segreti.
// Uso: node check-diary.mjs <percorso>/diary
// Esce con codice 1 se trova errori. Nessuna dipendenza esterna.
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { join, resolve, basename } from 'node:path';

const dir = resolve(process.argv[2] || 'diary');
if (!existsSync(dir)) {
  console.error(`Cartella non trovata: ${dir}`);
  process.exit(1);
}

const errors = [];
const warnings = [];

const SECRET_PATTERNS = [
  [/AKIA[0-9A-Z]{16}/, 'chiave AWS'],
  [/gh[pousr]_[A-Za-z0-9]{30,}/, 'token GitHub'],
  [/github_pat_[A-Za-z0-9_]{30,}/, 'token GitHub'],
  [/xox[abprs]-[A-Za-z0-9-]{10,}/, 'token Slack'],
  [/sk-[A-Za-z0-9]{20,}/, 'chiave API'],
  [/-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/, 'chiave privata'],
  [/(?:password|passwd|pwd|secret|token|api[_-]?key)\s*[:=]\s*["']?[^\s"']{8,}/i, 'possibile credenziale'],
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
      errors.push(`${rel}: manca il blocco iniziale (frontmatter)`);
    } else {
      for (const k of ['title', 'date', 'status']) {
        if (!hasKey(fm, k)) errors.push(`${rel}: manca il campo "${k}"`);
      }
      const st = fm.match(/^status\s*:\s*["']?([\w-]+)/m);
      if (st && !['draft', 'published'].includes(st[1])) errors.push(`${rel}: status deve essere draft o published`);
      if (!/^\d{4}-\d{2}-/.test(basename(f))) warnings.push(`${rel}: il nome file dovrebbe iniziare con AAAA-MM-`);
    }
    const words = text.replace(/^---[\s\S]*?---/, '').split(/\s+/).filter(Boolean).length;
    if (words < 80) warnings.push(`${rel}: testo molto corto (${words} parole)`);
  }

  // Immagini referenziate
  for (const m of text.matchAll(/!\[[^\]]*\]\(([^)\s]+)\)/g)) {
    const target = m[1];
    if (/^(https?:)?\/\//.test(target)) continue;
    const abs = resolve(join(f, '..'), target);
    if (!existsSync(abs) && !existsSync(resolve(dir, target.replace(/^\.\.\//, '')))) {
      errors.push(`${rel}: immagine non trovata: ${target}`);
    }
  }

  // Segreti ed email
  for (const [re, label] of SECRET_PATTERNS) {
    if (re.test(text)) errors.push(`${rel}: ${label} nel testo, rimuovila`);
  }
  const emails = [...new Set(text.match(EMAIL) || [])];
  if (emails.length) warnings.push(`${rel}: indirizzi email presenti (${emails.join(', ')}), controlla che siano pubblicabili`);
}

if (!files.length) warnings.push('nessun file markdown trovato');
for (const w of warnings) console.log(`avviso: ${w}`);
for (const e of errors) console.log(`ERRORE: ${e}`);
console.log(`\n${files.length} file controllati, ${errors.length} errori, ${warnings.length} avvisi.`);
process.exit(errors.length ? 1 : 0);
