// Tempi di una scena con la voce, senza React: li usa tempi.tsx (useScena) e si provano da Node (test/voce.test.mjs).
// timeline.json lo scrive strumenti/monta-audio.mjs: da e totale in fotogrammi del video; voceDa, voceFine e i frame
// delle parole in fotogrammi della scena (locali, come useCurrentFrame() dentro la sua <Sequence>).
// Adattato da src/motore/tempi.tsx di videocorsi: senza avatar e area.

export const FPS = 30;

// stessa normalizzazione di strumenti/_comune.mjs (norm): minuscole, senza accenti né punteggiatura
export const norm = (s: string): string =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

export type ScenaTempi = {
  id: string;
  da: number; // fotogramma del video in cui la scena inizia
  durata: number; // fotogrammi della scena (pausa prima + voce + pausa dopo, più l'eventuale silenzio fino al battito)
  voceDa: number; // fotogramma locale in cui parte la voce
  voceFine?: number; // fotogramma locale in cui finisce la voce
  parole: [string, number][]; // [parola normalizzata, fotogramma locale] in ordine di pronuncia
  stimato?: boolean; // true = tempi delle parole stimati (prova o HeyGen senza tempi per parola)
};

export type Timeline = { fps: number; prova?: boolean; totale: number; scene: ScenaTempi[] };

export type Scena = {
  id: string;
  da: number;
  durata: number;
  voceDa: number;
  voceFine: number;
  stimato: boolean;
  // fotogramma locale in cui inizia la n-esima occorrenza (da 0) della parola nel copione della scena
  w: (parola: string, n?: number) => number;
  // prima occorrenza della parola che inizia al fotogramma `dopo` o più tardi (undefined se non c'è)
  wDopo: (parola: string, dopo: number) => number | undefined;
  // secondi → fotogrammi
  sec: (s: number) => number;
};

export const creaScena = (tempi: ScenaTempi): Scena => ({
  id: tempi.id,
  da: tempi.da,
  durata: tempi.durata,
  voceDa: tempi.voceDa,
  voceFine: tempi.voceFine ?? tempi.durata,
  stimato: Boolean(tempi.stimato),
  w: (parola, n = 0) => {
    const k = norm(parola);
    const trovate = tempi.parole.filter(([p]) => p === k);
    if (!trovate[n]) throw new Error(`${tempi.id}: parola "${parola}" (occorrenza ${n}) non presente nel copione`);
    return trovate[n][1];
  },
  wDopo: (parola, dopo) => tempi.parole.find(([p, t]) => p === norm(parola) && t >= dopo)?.[1],
  sec: (s) => Math.round(s * FPS),
});

// Tempi della scena `id` nella timeline (errore chiaro se manca: la timeline va rifatta con monta-audio.mjs).
export const tempiScena = (timeline: Timeline, id: string): ScenaTempi => {
  const t = timeline.scene.find((s) => s.id === id);
  if (!t) throw new Error(`scena ${id} assente da timeline.json: rilancia strumenti/monta-audio.mjs`);
  return t;
};
