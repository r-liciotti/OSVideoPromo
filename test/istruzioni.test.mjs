// Istruzioni della skill (SKILL.md e references/*.md): percorsi che esistono, niente comandi di Remotion né
// promozione dell'autore, niente testo in cinese, ogni strumento spiegato almeno una volta.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { RADICE_REPO, SKILL } from './area.mjs';

const MODELLO = path.join(SKILL, 'modello');
const MOTORE = path.join(RADICE_REPO, 'node_modules', 'os-engine');

// I .md della skill: SKILL.md e tutto references/ (anche nelle sottocartelle).
function fileMd() {
  const trovati = [path.join(SKILL, 'SKILL.md')];
  const visita = (d) => {
    for (const v of fs.readdirSync(d, { withFileTypes: true })) {
      const p = path.join(d, v.name);
      if (v.isDirectory()) visita(p);
      else if (v.name.endsWith('.md')) trovati.push(p);
    }
  };
  visita(path.join(SKILL, 'references'));
  return trovati;
}
const leggi = (f) => fs.readFileSync(f, 'utf8');
const nome = (f) => path.relative(SKILL, f).split(path.sep).join('/');

// Dove sta, nel repository, un percorso scritto nelle istruzioni. I percorsi delle istruzioni sono quelli della
// cartella di lavoro (dove prepara.mjs copia il modello) o della skill; null = non è un percorso da controllare.
const RADICI = [
  ['references/', (r) => path.join(SKILL, r)],
  ['strumenti/', (r) => path.join(MODELLO, r)],
  ['src/lib/', (r) => path.join(MODELLO, r)],
  ['src/tempi', (r) => path.join(MODELLO, r)],
  ['inkpress/', (r) => path.join(MODELLO, r)],
  ['galleria/', (r) => path.join(MODELLO, r)],
  ['prova/', (r) => path.join(MODELLO, r)],
  ['node_modules/os-engine/', (r) => path.join(MOTORE, r.slice('node_modules/os-engine/'.length))],
];
function doveSta(percorso) {
  const radice = RADICI.find(([prefisso]) => percorso.startsWith(prefisso));
  return radice ? radice[1](percorso) : null;
}

// Percorsi citati: parole dentro `…` e destinazioni dei link [testo](destinazione). I segnaposti (<nome>, *, …)
// non sono percorsi veri e si saltano.
function percorsiCitati(testo) {
  const parole = [];
  for (const m of testo.matchAll(/`([^`\n]+)`/g)) parole.push(...m[1].split(/[\s"'(),]+/));
  const link = [...testo.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]).filter((l) => !/^[a-z]+:/.test(l) && !l.startsWith('#'));
  const pulisci = (p) => p.replace(/[.,:;]+$/, '').replace(/#.*$/, '');
  return {
    parole: parole.map(pulisci).filter((p) => p && !/[<>*…{}]/.test(p)),
    link: link.map(pulisci),
  };
}

test('i .md della skill ci sono tutti', () => {
  const nomi = fileMd().map(nome);
  for (const atteso of ['SKILL.md', 'references/pipeline.md', 'references/creazione-insieme.md', 'references/inkpress.md',
    'references/cattura.md', 'references/voce.md', 'references/preparazione.md']) {
    assert.ok(nomi.includes(atteso), `manca ${atteso}`);
  }
});

test('ogni percorso citato esiste nella skill o nel catalogo di os-engine', () => {
  const mancanti = [];
  let controllati = 0;
  for (const f of fileMd()) {
    const { parole, link } = percorsiCitati(leggi(f));
    for (const p of parole) {
      const dove = doveSta(p);
      if (!dove) continue;
      controllati++;
      if (!fs.existsSync(dove)) mancanti.push(`${nome(f)}: ${p}`);
    }
    for (const l of link) {
      controllati++;
      if (!fs.existsSync(path.resolve(path.dirname(f), l))) mancanti.push(`${nome(f)}: link ${l}`);
    }
  }
  assert.ok(controllati > 30, `troppo pochi percorsi controllati (${controllati}): il controllo non legge le istruzioni`);
  assert.deepEqual(mancanti, []);
});

test('niente comandi di Remotion, banco di lavoro, JianYing, pubblicazione social o promozione dell\'autore', () => {
  const vietati = ['npx remotion', 'workbench', 'jianying', 'upload-post', 'x.com/', 'douyin', 'github.io', 'vincentwei', 'showcase'];
  const trovati = [];
  for (const f of fileMd()) {
    const testo = leggi(f).toLowerCase();
    for (const v of vietati) if (testo.includes(v)) trovati.push(`${nome(f)}: ${v}`);
  }
  assert.deepEqual(trovati, []);
});

test('nessun carattere cinese nei .md della skill', () => {
  const trovati = fileMd().filter((f) => /[一-鿿]/.test(leggi(f))).map(nome);
  assert.deepEqual(trovati, []);
});

test('ogni strumento di modello/strumenti/ è citato in SKILL.md o nei references', () => {
  const tutto = fileMd().map(leggi).join('\n');
  const strumenti = fs.readdirSync(path.join(MODELLO, 'strumenti'));
  assert.ok(strumenti.length >= 10);
  const mancanti = strumenti.filter((s) => !tutto.includes(s));
  assert.deepEqual(mancanti, []);
});

test('SKILL.md: tre modi, scheda singola, fase 0, consegna con SendUserFile', () => {
  const testo = leggi(path.join(SKILL, 'SKILL.md'));
  for (const t of ['Ink Press', 'creazione autonoma', 'creazione insieme', 'scheda singola', 'prepara.mjs', '--controlla',
    'Pronta.', 'Da preparare', 'Non pronta', 'SendUserFile', 'senza-musica', 'fotogrammi.mjs', 'render.mjs',
    'stima.mjs', 'final-review.md', 'aesthetic-rules.md', 'profilo-chrome/']) {
    assert.ok(testo.includes(t), `SKILL.md: manca ${t}`);
  }
});

test('preparazione.md: Node privato e lettura dell\'esito di prepara.mjs --controlla', () => {
  const testo = leggi(path.join(SKILL, 'references', 'preparazione.md'));
  for (const t of ['23.6', 'Pronta.', 'Pronta. Da completare:', 'Da preparare:', 'Non pronta:', 'nodejs.org']) {
    assert.ok(testo.includes(t), `preparazione.md: manca ${t}`);
  }
});

test('modo «browser dell\'utente»: in cattura.md (§6), nella fase 0 di SKILL.md e in pipeline.md', () => {
  const cattura = leggi(path.join(SKILL, 'references', 'cattura.md'));
  for (const t of ['## 6. Browser dell\'utente', 'finestra.mjs', 'devicePixelRatio === 2', 'screencapture -x -o -l',
    'Claude sta lavorando qui', 'ha iniziato il debug del browser', 'bordo arancione', 'Mai salvare modifiche',
    'Niente `live-layout.json`', 'Windows', 'Mouse fuori dalla pagina']) {
    assert.ok(cattura.includes(t), `cattura.md: manca ${t}`);
  }
  for (const f of ['SKILL.md', path.join('references', 'pipeline.md')]) {
    const testo = leggi(path.join(SKILL, f));
    for (const t of ['browser dell\'utente', 'finestra.mjs', 'cattura.md']) assert.ok(testo.includes(t), `${f}: manca ${t}`);
  }
});

test('un solo video: la versione senza musica solo a richiesta (--anche-senza-musica), mai «sempre due versioni»', () => {
  for (const f of ['SKILL.md', path.join('references', 'pipeline.md'), path.join('references', 'inkpress.md')]) {
    const testo = leggi(path.join(SKILL, f));
    assert.ok(testo.includes('--anche-senza-musica'), `${f}: manca --anche-senza-musica`);
    assert.ok(!/sempre due\s+versioni|consegna sempre due/i.test(testo), `${f}: parla ancora di due versioni obbligatorie`);
  }
  assert.ok(leggi(path.join(SKILL, 'references', 'pipeline.md')).includes('"inizio"'), 'pipeline.md: manca musica.inizio');
});

test('regole vincolanti dalle prove complete: in SKILL.md e nelle fasi di pipeline.md', () => {
  const skill = leggi(path.join(SKILL, 'SKILL.md'));
  for (const t of ['Regole vincolanti', '56 px', '32 px', 'area sicura', 'parte piena della pagina', 'riser',
    'trasparenza vera', 'mix-blend-mode', 'contenuti con trasformazioni 3D', 'nessuna inquadratura muta',
    'misura sull\'audio del video reso', 'Revisione indipendente senza agenti']) {
    assert.ok(skill.includes(t), `SKILL.md: manca ${t}`);
  }
  const pipeline = leggi(path.join(SKILL, 'references', 'pipeline.md'));
  for (const t of ['come lo dimostra il video', '56 px', 'Parte piena della pagina', 'Niente filtri su contenuti 3D',
    'sfx/transition/swoosh-slow', 'nessuna inquadratura resta muta', 'Questo controllo prova poco',
    'Se lo strumento Agent non c\'è', 'revisione non\n   indipendente']) {
    assert.ok(pipeline.includes(t), `pipeline.md: manca ${t}`);
  }
});

test('profilo di Chrome fuori da Documenti: cattura.md e preparazione.md danno i percorsi nei dati delle app', () => {
  for (const file of ['cattura.md', 'preparazione.md']) {
    const testo = leggi(path.join(SKILL, 'references', file));
    for (const t of ['Application Support/OSVideoPromo/profilo-chrome', '%LOCALAPPDATA%\\OSVideoPromo\\profilo-chrome', 'XDG_DATA_HOME']) {
      assert.ok(testo.includes(t), `${file}: manca ${t}`);
    }
  }
  for (const file of ['SKILL.md', 'references/cattura.md', 'references/pipeline.md', 'references/preparazione.md']) {
    assert.ok(!leggi(path.join(SKILL, file)).includes('<cartella di lavoro>/profilo-chrome'), `${file}: profilo ancora nella cartella di lavoro`);
  }
});

// Sorgente di uno strumento citato come «<x>.mjs» nelle istruzioni: strumenti/, galleria/ o la radice della skill.
function sorgenteStrumento(file) {
  for (const p of [path.join(MODELLO, 'strumenti', file), path.join(MODELLO, 'galleria', file), path.join(SKILL, file)]) {
    if (fs.existsSync(p)) return leggi(p);
  }
  return null;
}

test('ogni opzione documentata («<strumento>.mjs … --opzione») compare nel sorgente di quello strumento', () => {
  const mancanti = [];
  let controllate = 0;
  for (const f of fileMd()) {
    // pezzi di codice: blocchi ``` e `…` in linea (anche su due righe)
    const testo = leggi(f);
    const pezzi = [...testo.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].flatMap((m) => m[1].split('\n'));
    pezzi.push(...[...testo.replace(/```[\s\S]*?```/g, '').matchAll(/`([^`]+)`/g)].map((m) => m[1]));
    for (const pezzo of pezzi) {
      // ogni «<x>.mjs» con le opzioni che lo seguono, fino al prossimo strumento
      const parti = pezzo.split(/(?<![\w-])(?=[\w-]+\.mjs\b)/);
      for (const parte of parti) {
        const strumento = parte.match(/^([\w-]+\.mjs)\b/)?.[1];
        if (!strumento) continue;
        const sorgente = sorgenteStrumento(strumento);
        if (!sorgente) continue; // script del video o voce di traduzione, non uno strumento della skill
        for (const [, opzione] of parte.matchAll(/(?<![\w-])(--[a-z][a-z0-9-]*)/g)) {
          controllate++;
          if (!sorgente.includes(`'${opzione}'`) && !sorgente.includes(`"${opzione}"`)) mancanti.push(`${nome(f)}: ${strumento} ${opzione}`);
        }
      }
    }
  }
  assert.ok(controllate >= 15, `troppo poche opzioni controllate (${controllate}): il controllo non legge le istruzioni`);
  assert.deepEqual([...new Set(mancanti)], []);
});

test('SKILL.md: gli strumenti sono uguali su Mac e Windows, tranne finestra.mjs (solo Mac)', () => {
  const riga = leggi(path.join(SKILL, 'SKILL.md')).split('\n').find((r) => r.includes('uguali su Mac e Windows'));
  assert.ok(riga, 'SKILL.md: manca la riga degli strumenti');
  assert.match(riga, /tranne `finestra\.mjs` \(solo Mac\)/);
});

test('cattura.md §6: grezze fuori da public/ e da cancellare, controllo obbligatorio dei dati personali con get_page_text', () => {
  const testo = leggi(path.join(SKILL, 'references', 'cattura.md'));
  const s6 = testo.slice(testo.indexOf('## 6.'));
  for (const t of ['out/grezze/', 'si cancellano', 'get_page_text', 'controlla-testo.mjs', 'obbligatorio', 'spec.md']) assert.ok(s6.includes(t), `cattura.md §6: manca ${t}`);
  for (const f of fileMd()) assert.ok(!leggi(f).includes('public/textures/grezze'), `${nome(f)}: grezze ancora in public/`);
});
