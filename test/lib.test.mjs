// Funzioni pure di src/lib/helpers: gli stessi numeri dei test vitest di video-shotcraft (assets/lib/helpers/__tests__),
// portati su node:test. Quelli di camera.tsx non ci sono: il file non è stato copiato.
import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';
import { SKILL } from './area.mjs';

const LIB = path.join(SKILL, 'modello', 'src', 'lib', 'helpers');
const carica = (nome) => import(pathToFileURL(path.join(LIB, `${nome}.ts`)).href);
const { mulberry32 } = await carica('rand');
const { velocityAt, lagged, dampedSettle } = await carica('motion');
const { handheld } = await carica('shake');

// confronto con tolleranza, come toBeCloseTo(x, cifre) di vitest: |a-b| < 10^-cifre / 2
const vicino = (a, b, cifre = 2) => assert.ok(Math.abs(a - b) < 10 ** -cifre / 2, `${a} non è vicino a ${b} (${cifre} cifre)`);
const serie = (f, n) => Array.from({ length: n }, () => f());

describe('mulberry32', () => {
  it('restituisce valori in [0, 1)', () => {
    const rand = mulberry32(42);
    for (let i = 0; i < 1000; i++) {
      const v = rand();
      assert.ok(v >= 0);
      assert.ok(v < 1);
    }
  });

  it('è deterministico: stesso seme, stessa sequenza', () => {
    assert.deepEqual(serie(mulberry32(123), 100), serie(mulberry32(123), 100));
  });

  it('semi diversi danno sequenze diverse', () => {
    assert.notDeepEqual(serie(mulberry32(1), 20), serie(mulberry32(2), 20));
  });

  it('è riproducibile tra istanze nuove (nessuno stato nascosto condiviso)', () => {
    const a = mulberry32(7);
    const b = mulberry32(7);
    const attesaA = serie(a, 5);
    const fresca = mulberry32(7);
    void b;
    assert.deepEqual(serie(fresca, 5), attesaA);
  });

  it('regge i semi limite (0, negativo, decimale) senza errori', () => {
    for (const seme of [0, -1, 3.7, 2147483647, -2147483648]) {
      const v = mulberry32(seme)();
      assert.ok(v >= 0);
      assert.ok(v < 1);
    }
  });
});

describe('velocityAt', () => {
  // moto rettilineo a velocità costante: x = 2f, y = -3f → v = (2, -3), rapidità 3.606
  const retta = (f) => ({ x: 2 * f, y: -3 * f });

  it('ritrova la velocità costante', () => {
    const v = velocityAt(retta, 10);
    vicino(v.vx, 2, 10);
    vicino(v.vy, -3, 10);
    vicino(v.speed, Math.hypot(2, 3), 10);
  });

  it('la direzione è atan2(vy, vx)', () => {
    vicino(velocityAt(retta, 10).direction, Math.atan2(-3, 2), 10);
  });

  it('dà zero per un soggetto fermo', () => {
    const v = velocityAt(() => ({ x: 5, y: 5 }), 3);
    assert.equal(v.speed, 0);
    assert.equal(v.vx, 0);
    assert.equal(v.vy, 0);
  });

  it('è una differenza centrale (esatta per una traiettoria quadratica)', () => {
    // x = f^2 → derivata 2f; la differenza centrale a f=4 dà esattamente 8
    vicino(velocityAt((f) => ({ x: f * f, y: 0 }), 4).vx, 8, 6);
  });

  it('non dipende da dt su una retta', () => {
    const v = velocityAt(retta, 10, 2);
    vicino(v.vx, 2, 10);
    vicino(v.vy, -3, 10);
  });
});

describe('lagged', () => {
  it('campiona lo stato a fotogramma − ritardo', () => {
    const stato = (f) => ({ f });
    assert.deepEqual(lagged(stato, 20, 4), { f: 16 });
    assert.deepEqual(lagged(stato, 20, 0), { f: 20 });
  });

  it('con fotogrammi negativi restituisce il valore grezzo (li limita il chiamante)', () => {
    assert.deepEqual(lagged((f) => ({ f }), 2, 5), { f: -3 });
  });

  it('lascia invariati i tipi generici', () => {
    assert.equal(lagged((f) => `t${f}`, 10, 3), 't7');
  });
});

describe('dampedSettle', () => {
  it('è zero all’impatto (t <= 0)', () => {
    assert.equal(dampedSettle(0, 0.1, 0.15), 0);
    assert.equal(dampedSettle(-5, 0.1, 0.15), 0);
  });

  it('parte da 0 e il primo picco è positivo (verso del rinculo)', () => {
    assert.ok(dampedSettle(0.1, 0.1, 0.15) > 0);
  });

  it('oscilla: il segno cambia ogni mezzo periodo', () => {
    assert.ok(dampedSettle(2.5, 0.1, 0.15) > 0); // quarto di periodo → +
    assert.ok(dampedSettle(7.5, 0.1, 0.15) < 0); // tre quarti → −
  });

  it('decade a zero col tempo', () => {
    const picco = dampedSettle(2.5, 0.1, 0.15);
    const tardi = dampedSettle(2.5 + 40, 0.1, 0.15); // 4 periodi interi dopo
    assert.ok(Math.abs(tardi) < Math.abs(picco) * 0.05);
  });

  it('più smorzamento decade più in fretta, allo stesso punto del ciclo', () => {
    // t=17.3 è lontano da uno zero del seno (a t=30 i due termini sono quasi nodi e il confronto è fragile)
    const t = 17.3;
    assert.ok(Math.abs(dampedSettle(t, 0.1, 0.5)) < Math.abs(dampedSettle(t, 0.1, 0.05)));
  });

  it('è deterministico a parità di argomenti', () => {
    assert.equal(dampedSettle(17.3, 0.13, 0.2), dampedSettle(17.3, 0.13, 0.2));
  });
});

describe('handheld', () => {
  it('restituisce una terna (x, y, z=0)', () => {
    const [x, y, z] = handheld(0);
    assert.equal(typeof x, 'number');
    assert.equal(typeof y, 'number');
    assert.equal(z, 0);
  });

  it('è deterministico: stesso fotogramma, stessa uscita', () => {
    assert.deepEqual(handheld(37), handheld(37));
  });

  it('l’ampiezza cresce in modo lineare con il parametro amp', () => {
    const piccolo = handheld(10, 0.012);
    const grande = handheld(10, 0.024);
    vicino(grande[0], piccolo[0] * 2, 10);
    vicino(grande[1], piccolo[1] * 2, 10);
  });

  it('resta dentro l’inviluppo di amp (somma di due seni ≤ 1.6·amp)', () => {
    for (let f = 0; f < 500; f++) {
      const [x, y] = handheld(f, 1); // amp=1 per controllare facilmente il limite
      assert.ok(Math.abs(x) <= 1.6 + 1e-9);
      assert.ok(Math.abs(y) <= 1.5 + 1e-9);
    }
  });
});
