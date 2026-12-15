import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('publish only selected assets and preserve the snapshot on source failure', t => {
  const cwd = mkdtempSync(join(tmpdir(), 'log-aggregate-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  for (const path of ['scripts', 'diary.config.json']) {
    cpSync(new URL('../' + path, import.meta.url), join(cwd, path), { recursive: true });
  }
  mkdirSync(join(cwd, "src/data"), { recursive: true });
  const files = {
    'diary/entries/live.md': '---\ntitle: Live\nstatus: published\ndate: 2020-01-01\n---\n![live](../assets/live.png)',
    'diary/entries/private.md': '---\ntitle: Private\nstatus: draft\ndate: 2020-01-02\n---\n![draft](../assets/private.png)',
    'diary/assets/live.png': 'live',
    'diary/assets/private.png': 'private',
  };
  writeFileSync(join(cwd, 'mock.mjs'), `
    const files = ${JSON.stringify(files)};
    globalThis.fetch = async url => {
      if (url.includes('/users/')) return Response.json([{name:'example', full_name:'x/example'}]);
      if (url.includes('/trees/')) return Response.json({tree:Object.keys(files).map(path => ({type:'blob', path}))});
      if (process.env.FAIL) return new Response('', {status:503});
      return new Response(files[url.split('/contents/')[1].split('?')[0]]);
    };
  `);
  const run = fail => spawnSync(process.execPath, ['--import', './mock.mjs', 'scripts/aggregate.mjs', '--source', 'github'], {
    cwd, encoding: 'utf8', env: { DIARY_TOKEN: 'fixture', SITE_BASE: '/log', FAIL: fail },
  });
  const result = run('');
  assert.equal(result.status, 0, result.stderr);
  const asset = join(cwd, 'public/diary/example/assets');
  assert.equal(existsSync(join(asset, 'private.png')), false);
  assert.equal(existsSync(join(cwd, 'src/content/diary/example/private.md')), false);
  const failed = run('yes');
  assert.notEqual(failed.status, 0);
  assert.match(failed.stderr, /503/);
  assert.equal(readFileSync(join(asset, 'live.png'), 'utf8'), 'live');
});
