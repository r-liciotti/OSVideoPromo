// Derivato da video-shotcraft (vedi NOTICE).

/**
 * Segnale ricavato dal movimento: si campiona una traiettoria pura a fotogramma ± dt (differenza
 * centrale) per avere velocità, rapidità e direzione. Con `speed` si pilotano allungamento, scia,
 * sfocatura o intensità del tremolio; l'ampiezza va normalizzata sulla dimensione del soggetto.
 * Funziona con qualunque `posAt` pura, senza stato per fotogramma.
 */
export const velocityAt = (
  posAt: (f: number) => { x: number; y: number },
  frame: number,
  dt = 0.5,
): { vx: number; vy: number; speed: number; direction: number } => {
  const before = posAt(frame - dt);
  const after = posAt(frame + dt);
  const vx = (after.x - before.x) / (2 * dt);
  const vy = (after.y - before.y) / (2 * dt);
  return { vx, vy, speed: Math.hypot(vx, vy), direction: Math.atan2(vy, vx) };
};

/**
 * Inseguimento senza simulazione con stato: uno strato in ritardo è semplicemente lo stato
 * principale campionato a `frame − delayFrames`. Per le catene di trascinamento si dà a ogni
 * elemento un ritardo maggiore e un'ampiezza minore (ombra 2f, fantasma 4f, …). Non si accumula mai
 * stato tra i fotogrammi: ogni strato resta una funzione pura del numero di fotogramma.
 */
export const lagged = <T>(
  stateAt: (f: number) => T,
  frame: number,
  delayFrames: number,
): T => stateAt(frame - delayFrames);

/**
 * Oscillazione smorzata in forma chiusa, per le code di rinculo e assestamento; t è in fotogrammi
 * dall'impatto. Restituisce un fattore con segno che decade a 0: va moltiplicato per l'ampiezza di
 * picco voluta. freq in cicli per fotogramma (~0.1), damping per fotogramma (~0.15).
 */
export const dampedSettle = (t: number, freq: number, damping: number): number =>
  t <= 0 ? 0 : Math.exp(-damping * t) * Math.sin(2 * Math.PI * freq * t);
