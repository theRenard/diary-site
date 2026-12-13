// Parser e scrittore minimale per il frontmatter dei capitoli (sottoinsieme di YAML).
// Supporta: scalari, stringhe tra apici, liste in linea [a, b] e a trattini,
// e mappe annidate di un livello (period:, commits:). Nessuna dipendenza.

const scalar = (raw) => {
  const v = raw.trim();
  if (v === '') return '';
  if (v === 'null' || v === '~') return null;
  if (v === 'true') return true;
  if (v === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(v)) return Number(v);
  if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
    if (v.startsWith('"')) {
      try {
        return JSON.parse(v);
      } catch {
        return v.slice(1, -1);
      }
    }
    return v.slice(1, -1).replace(/''/g, "'");
  }
  return v.replace(/\s+#.*$/, '');
};

const inlineList = (raw) => {
  const inner = raw.trim().slice(1, -1).trim();
  if (!inner) return [];
  const items = [];
  let cur = '';
  let quote = null;
  for (const ch of inner) {
    if (quote) {
      cur += ch;
      if (ch === quote) quote = null;
    } else if (ch === '"' || ch === "'") {
      quote = ch;
      cur += ch;
    } else if (ch === ',') {
      items.push(cur);
      cur = '';
    } else cur += ch;
  }
  if (cur.trim()) items.push(cur);
  return items.map(scalar);
};

const value = (raw) => {
  const v = raw.trim();
  if (v.startsWith('[') && v.endsWith(']')) return inlineList(v);
  return scalar(v);
};

export function parse(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: text, hasFrontmatter: false };
  const lines = m[1].split(/\r?\n/);
  const data = {};
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith('#')) {
      i++;
      continue;
    }
    const km = line.match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
    if (!km) {
      i++;
      continue;
    }
    const [, key, rest] = km;
    if (rest.trim() === '' || rest.trim().startsWith('#')) {
      // blocco annidato: mappa o lista
      const block = [];
      let j = i + 1;
      while (j < lines.length && (/^\s+/.test(lines[j]) || !lines[j].trim())) {
        if (lines[j].trim()) block.push(lines[j]);
        j++;
      }
      if (block.length && block[0].trim().startsWith('- ')) {
        data[key] = block.map((b) => value(b.trim().slice(2)));
      } else if (block.length) {
        const obj = {};
        for (const b of block) {
          const bm = b.trim().match(/^([A-Za-z0-9_-]+)\s*:\s*(.*)$/);
          if (bm) obj[bm[1]] = value(bm[2]);
        }
        data[key] = obj;
      } else data[key] = null;
      i = j;
      continue;
    }
    data[key] = value(rest);
    i++;
  }
  return { data, body: m[2], hasFrontmatter: true };
}

const out = (v) => JSON.stringify(v);

export function stringify(data, body) {
  const lines = ['---'];
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    if (v instanceof Date) lines.push(`${k}: ${out(v.toISOString().slice(0, 10))}`);
    else lines.push(`${k}: ${out(v)}`);
  }
  lines.push('---', '');
  return lines.join('\n') + body.replace(/^\n+/, '');
}
