// La skill si installa come plugin di Claude Code dal repository:
//   claude plugin marketplace add r-liciotti/OSVideoPromo  →  claude plugin install osvideopromo@osvideopromo
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { RADICE_REPO, SKILL } from './area.mjs';

const json = (...p) => JSON.parse(fs.readFileSync(path.join(...p), 'utf8'));

test('marketplace: un plugin «osvideopromo» che punta a ./skill', () => {
  const m = json(RADICE_REPO, '.claude-plugin', 'marketplace.json');
  assert.equal(m.name, 'osvideopromo');
  assert.equal(m.plugins.length, 1);
  assert.equal(m.plugins[0].name, 'osvideopromo');
  assert.equal(m.plugins[0].source, './skill');
});

test('plugin.json ha nome osvideopromo e la stessa versione di skill.json', () => {
  const p = json(RADICE_REPO, 'skill', '.claude-plugin', 'plugin.json');
  assert.equal(p.name, 'osvideopromo');
  assert.equal(p.version, json(SKILL, 'skill.json').versione);
});

test('SKILL.md: nome osvideopromo e descrizione con «OSVideoPromo»', () => {
  const testo = fs.readFileSync(path.join(SKILL, 'SKILL.md'), 'utf8');
  const fm = testo.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  assert.ok(fm, 'frontmatter mancante');
  assert.match(fm[1], /^name: osvideopromo$/m);
  const descrizione = fm[1].match(/^description: (.+)$/m);
  assert.ok(descrizione, 'descrizione mancante');
  assert.ok(descrizione[1].includes('OSVideoPromo'));
});

test('LICENSE-video-shotcraft alla radice e nella skill sono identici byte per byte', () => {
  const a = fs.readFileSync(path.join(RADICE_REPO, 'LICENSE-video-shotcraft'));
  const b = fs.readFileSync(path.join(SKILL, 'LICENSE-video-shotcraft'));
  assert.ok(a.length > 0);
  assert.ok(a.equals(b));
});
