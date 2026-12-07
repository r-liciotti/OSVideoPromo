// Galleria delle anteprime: pagina, scheda per scheda con la sua anteprima, scarico (autore e nostra) e server locale.
// Niente rete: gh, fetch e scompattatore sono finti.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { pathToFileURL } from 'node:url';
import { RADICE_REPO, SKILL, tempDir } from './area.mjs';

const GALLERIA = path.join(SKILL, 'modello', 'galleria');
const LIBRERIA = JSON.parse(fs.readFileSync(path.join(GALLERIA, 'api', 'library.json'), 'utf8'));
const scarica = await import(pathToFileURL(path.join(GALLERIA, 'scarica.mjs')));
const server = await import(pathToFileURL(path.join(SKILL, 'modello', 'strumenti', 'galleria.mjs')));

const nomeFile = (url) => url.split('?')[0].split('/').pop();
const sha = (buf) => createHash('sha256').update(buf).digest('hex');

// ───────────── la pagina ─────────────
test('ogni scheda ha il suo video e il nome di una scheda del catalogo', () => {
  assert.equal(LIBRERIA.cards.length, 124);
  const catalogo = new Set();
  const radice = path.join(RADICE_REPO, 'node_modules', 'os-engine', 'catalogo', 'references', 'shots');
  for (const categoria of fs.readdirSync(radice, { withFileTypes: true }).filter((d) => d.isDirectory())) {
    for (const f of fs.readdirSync(path.join(radice, categoria.name))) if (f.endsWith('.md')) catalogo.add(f.slice(0, -3));
  }
  for (const scheda of LIBRERIA.cards) {
    assert.ok(catalogo.has(scheda.name), `${scheda.name} non è nel catalogo di os-engine`);
    assert.ok(scheda.styles.length > 0 && scheda.styles.every((s) => s.media?.url), `${scheda.name}: manca un video`);
    assert.ok(scheda.descrizione, `${scheda.name}: manca la descrizione`);
  }
});

test('ogni scheda ha un\'anteprima in media/indice.json (se la galleria è stata scaricata)', (t) => {
  const file = path.join(GALLERIA, 'media', 'indice.json');
  if (!fs.existsSync(file)) return t.skip('galleria non scaricata: node skill/osvideopromo/modello/galleria/scarica.mjs --sorgente autore');
  const indice = JSON.parse(fs.readFileSync(file, 'utf8')).file;
  const per = new Map(indice.map((f) => [f.nome, f]));
  for (const scheda of LIBRERIA.cards) {
    const trovati = scheda.styles.map((s) => per.get(nomeFile(s.media.url))).filter(Boolean);
    assert.ok(trovati.length > 0, `${scheda.name}: nessuna anteprima in indice.json`);
  }
  for (const f of indice) {
    assert.match(f.sha256, /^[0-9a-f]{64}$/);
    assert.equal(fs.statSync(path.join(GALLERIA, 'media', f.nome)).size, f.dimensione, f.nome);
  }
});

test('library.html: niente github.io, autore o social, tutto in italiano', () => {
  const html = fs.readFileSync(path.join(GALLERIA, 'library.html'), 'utf8');
  for (const vietato of ['github.io', 'vincentwei', 'github.com', 'x.com', 'douyin', 'xiaohongshu', 'twitter', 'og:', 'canonical', 'ld+json', 'showcase']) {
    assert.ok(!html.toLowerCase().includes(vietato), `library.html contiene «${vietato}»`);
  }
  assert.match(html, /<html lang="it"/);
  for (const f of ['app.js', 'styles.css']) {
    const testo = fs.readFileSync(path.join(GALLERIA, f), 'utf8');
    assert.ok(!/vincentwei|github\.io|douyin|xiaohongshu/i.test(testo), f);
    assert.ok(!/[一-鿿]/.test(testo), `${f} ha testo cinese`);
  }
  assert.ok(!/[一-鿿]/.test(fs.readFileSync(path.join(GALLERIA, 'api', 'library.json'), 'utf8')));
  assert.ok(!fs.existsSync(path.join(GALLERIA, 'translations.js')));
});

// ───────────── scarico dall'autore ─────────────
function mondoFinto() {
  const dir = tempDir('galleria ');
  const libreria = { cards: ['a', 'b', 'c'].map((n) => ({ name: n, styles: [{ key: n, media: { url: `./media/${n}.mp4?v=1` } }] })) };
  const rilascio = {
    assets: [
      { name: 'gallery-media.zip', updatedAt: '2026-10-05T00:00:00Z' },
      { name: 'a.mp4', updatedAt: '2026-10-06T00:00:00Z' }, // dopo lo zip: vince il singolo
      { name: 'b.mp4', updatedAt: '2026-10-01T00:00:00Z' }, // prima dello zip e già nello zip: si ignora
      { name: 'c.mp4', updatedAt: '2026-10-01T00:00:00Z' }, // non è nello zip: si prende
      { name: 'altro.mp4', updatedAt: '2026-10-09T00:00:00Z' }, // non serve alla libreria
    ],
  };
  const contenuti = { 'zip/a.mp4': 'a-vecchio', 'zip/b.mp4': 'b-zip', 'zip/sub/extra.mp4': 'extra', 'a.mp4': 'a-nuovo', 'b.mp4': 'b-singolo-vecchio', 'c.mp4': 'c-singolo', 'altro.mp4': 'x' };
  const chiamate = [];
  const gh = async (args) => {
    chiamate.push(args.join(' '));
    if (args[1] === 'view') return JSON.stringify(rilascio);
    const dir_ = args[args.indexOf('--dir') + 1];
    const modelli = args.flatMap((x, i) => (args[i - 1] === '--pattern' ? [x] : []));
    for (const m of modelli) fs.writeFileSync(path.join(dir_, m), m === 'gallery-media.zip' ? 'ZIP' : contenuti[m]);
    return '';
  };
  const estrai = async ({ archivio, destinazione }) => {
    assert.equal(fs.readFileSync(archivio, 'utf8'), 'ZIP');
    for (const [k, v] of Object.entries(contenuti)) {
      if (!k.startsWith('zip/')) continue;
      fs.mkdirSync(path.dirname(path.join(destinazione, k.slice(4))), { recursive: true });
      fs.writeFileSync(path.join(destinazione, k.slice(4)), v);
    }
  };
  return { dir, libreria, gh, estrai, chiamate, contenuti };
}

test('scaricaDalAutore: lo zip prima, i singoli caricati dopo lo zip vincono, indice con SHA-256', async () => {
  const m = mondoFinto();
  const destinazione = path.join(m.dir, 'media');
  const r = await scarica.scaricaDalAutore({ destinazione, libreria: m.libreria, gh: m.gh, estrai: m.estrai, log: () => {} });
  const leggi = (n) => fs.readFileSync(path.join(destinazione, n), 'utf8');
  assert.equal(leggi('a.mp4'), 'a-nuovo');
  assert.equal(leggi('b.mp4'), 'b-zip');
  assert.equal(leggi('c.mp4'), 'c-singolo');
  assert.ok(!fs.existsSync(path.join(destinazione, 'extra.mp4')), 'i video che la libreria non usa non si tengono');
  assert.ok(!fs.existsSync(path.join(destinazione, 'altro.mp4')));
  assert.deepEqual({ ...r }, { dalloZip: 2, singoli: 2, sostituiti: 1, ignorati: 1, nonUsati: 1, file: 3, byte: r.byte });
  const indice = JSON.parse(fs.readFileSync(path.join(destinazione, 'indice.json'), 'utf8'));
  assert.deepEqual(indice.file.map((f) => f.nome), ['a.mp4', 'b.mp4', 'c.mp4']);
  assert.deepEqual(indice.file[0], { nome: 'a.mp4', dimensione: 7, sha256: sha('a-nuovo') });
  // un solo scarico dei singoli, con i soli nomi che servono
  const singoli = m.chiamate.filter((c) => c.includes('--pattern a.mp4'));
  assert.equal(singoli.length, 1);
  assert.ok(singoli[0].includes('--pattern c.mp4') && !singoli[0].includes('b.mp4') && !singoli[0].includes('altro.mp4'));
});

test('scaricaDalAutore: senza zip scarica tutti i singoli che servono', async () => {
  const m = mondoFinto();
  const gh = async (args) => (args[1] === 'view' ? JSON.stringify({ assets: [{ name: 'a.mp4', updatedAt: 'x' }, { name: 'b.mp4', updatedAt: 'x' }, { name: 'c.mp4', updatedAt: 'x' }] }) : m.gh(args));
  const destinazione = path.join(m.dir, 'media');
  const r = await scarica.scaricaDalAutore({ destinazione, libreria: m.libreria, gh, estrai: m.estrai, log: () => {} });
  assert.equal(r.dalloZip, 0);
  assert.equal(r.singoli, 3);
});

// ───────────── scarico dalla nostra release ─────────────
test('--sorgente nostra: release non raggiungibile → «Galleria non ancora pubblicata» e codice diverso da 0', async () => {
  for (const finto of [async () => ({ ok: false, status: 404 }), async () => { throw new Error('rete assente'); }]) {
    const out = [];
    const codice = await scarica.principale(['--sorgente', 'nostra'], { fetch: finto, destinazione: path.join(tempDir('nostra '), 'media'), out: (t) => out.push(t), err: (t) => out.push(t) });
    assert.notEqual(codice, 0);
    assert.deepEqual(out, ['Galleria non ancora pubblicata']);
  }
});

test('--sorgente nostra: lo zip non arriva entro il tempo massimo → errore «nessuna risposta», non «non pubblicata»', async () => {
  const indice = { file: [{ nome: 'a.mp4', dimensione: 3, sha256: sha('AAA') }] };
  const finto = async (url) => {
    if (url.endsWith('/indice.json')) return { ok: true, status: 200, text: async () => JSON.stringify(indice) };
    throw new DOMException('The operation was aborted due to timeout', 'TimeoutError');
  };
  const out = [];
  const codice = await scarica.principale(['--sorgente', 'nostra'], { fetch: finto, destinazione: path.join(tempDir('nostra lenta '), 'media'), out: (t) => out.push(t), err: (t) => out.push(t) });
  assert.notEqual(codice, 0);
  assert.match(out.join('\n'), /ERRORE: .*nessuna risposta in \d+ minuti/);
});

test('--sorgente nostra: scarica lo zip, controlla gli SHA-256 e scrive l\'indice', async () => {
  const dir = tempDir('nostra ok ');
  const dati = { 'a.mp4': 'AAA', 'b.mp4': 'BBBB' };
  const indice = { file: Object.entries(dati).map(([nome, v]) => ({ nome, dimensione: v.length, sha256: sha(v) })) };
  const richieste = [];
  const finto = async (url, opzioni) => {
    richieste.push(url);
    assert.ok(opzioni?.signal instanceof AbortSignal, `download senza tempo massimo: ${url}`);
    if (url.endsWith('/indice.json')) return { ok: true, status: 200, text: async () => JSON.stringify(indice) };
    return { ok: true, status: 200, arrayBuffer: async () => Buffer.from('ZIP') };
  };
  const estrai = async ({ destinazione }) => { for (const [n, v] of Object.entries(dati)) fs.writeFileSync(path.join(destinazione, n), v); };
  const destinazione = path.join(dir, 'media');
  const out = [];
  const codice = await scarica.principale(['--sorgente', 'nostra'], { fetch: finto, estrai, destinazione, out: (t) => out.push(t), err: (t) => out.push(t) });
  assert.equal(codice, 0, out.join('\n'));
  assert.ok(richieste.every((u) => u.startsWith('https://github.com/r-liciotti/OSVideoPromo/releases/download/gallery-media/')));
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(destinazione, 'indice.json'), 'utf8')).file, indice.file);
  // un file diverso dall'indice si rifiuta
  const guasto = async ({ destinazione: d }) => { fs.writeFileSync(path.join(d, 'a.mp4'), 'XXX'); fs.writeFileSync(path.join(d, 'b.mp4'), 'BBBB'); };
  const out2 = [];
  const codice2 = await scarica.principale(['--sorgente', 'nostra'], { fetch: finto, estrai: guasto, destinazione: path.join(dir, 'media2'), out: (t) => out2.push(t), err: (t) => out2.push(t) });
  assert.notEqual(codice2, 0);
  assert.match(out2.join('\n'), /a\.mp4/);
});

test('mancano: elenca i video che non ci sono o non corrispondono all\'indice', () => {
  const dir = path.join(tempDir('mancano '), 'media');
  const libreria = { cards: [{ name: 'a', styles: [{ key: 'a', media: { url: './media/a.mp4' } }] }] };
  assert.deepEqual(scarica.mancano(dir, libreria), ['a.mp4']);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, 'a.mp4'), 'x');
  assert.deepEqual(scarica.mancano(dir, libreria), ['a.mp4'], 'senza indice.json non è completa');
  fs.writeFileSync(path.join(dir, 'indice.json'), JSON.stringify({ file: [{ nome: 'a.mp4', dimensione: 1, sha256: sha('x') }] }));
  assert.deepEqual(scarica.mancano(dir, libreria), []);
});

// ───────────── server locale ─────────────
test('server: serve pagina, api e video (anche a pezzi), non esce dalla cartella', async () => {
  const radice = tempDir('server ');
  fs.mkdirSync(path.join(radice, 'galleria', 'api'), { recursive: true });
  fs.mkdirSync(path.join(radice, 'galleria', 'media'));
  fs.writeFileSync(path.join(radice, 'galleria', 'library.html'), '<html>pagina</html>');
  fs.writeFileSync(path.join(radice, 'galleria', 'api', 'library.json'), '{"cards":[]}');
  fs.writeFileSync(path.join(radice, 'galleria', 'media', 'a.mp4'), '0123456789');
  fs.writeFileSync(path.join(radice, 'segreto.txt'), 'no');
  const { server: s, porta } = await server.avvia({ radice, porta: 0 });
  try {
    const base = `http://127.0.0.1:${porta}`;
    const home = await fetch(`${base}/`);
    assert.equal(home.status, 200);
    assert.match(home.headers.get('content-type'), /text\/html/);
    assert.equal(await home.text(), '<html>pagina</html>');
    assert.deepEqual(await (await fetch(`${base}/api/library.json`)).json(), { cards: [] });
    const pezzo = await fetch(`${base}/media/a.mp4`, { headers: { range: 'bytes=2-4' } });
    assert.equal(pezzo.status, 206);
    assert.equal(pezzo.headers.get('content-range'), 'bytes 2-4/10');
    assert.equal(await pezzo.text(), '234');
    assert.equal((await fetch(`${base}/non-c-e.png`)).status, 404);
    assert.equal((await fetch(`${base}/..%2fsegreto.txt`)).status, 404);
    assert.equal((await fetch(`${base}/%2e%2e/segreto.txt`)).status, 404);
  } finally {
    s.close();
  }
});

test('galleria.mjs: video mancanti e release non pubblicata → messaggio e codice diverso da 0, nessun server', async () => {
  const radice = tempDir('galleria lavoro ');
  const libreria = { cards: [{ name: 'a', styles: [{ key: 'a', media: { url: './media/a.mp4' } }] }] };
  fs.mkdirSync(path.join(radice, 'galleria', 'api'), { recursive: true });
  fs.writeFileSync(path.join(radice, 'galleria', 'api', 'library.json'), JSON.stringify(libreria));
  fs.copyFileSync(path.join(GALLERIA, 'scarica.mjs'), path.join(radice, 'galleria', 'scarica.mjs'));
  const out = [];
  const codice = await server.principale([], { radice, fetch: async () => ({ ok: false, status: 404 }), out: (t) => out.push(t), err: (t) => out.push(t), apri: () => assert.fail('non si apre il browser') });
  assert.notEqual(codice, 0);
  assert.equal(out.at(-1), 'Galleria non ancora pubblicata');
});
