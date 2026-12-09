// Derivato da video-shotcraft (vedi NOTICE).
import { AbsoluteFill, Img, interpolate, staticFile, useCurrentFrame, Easing } from 'remotion';

export type CamKey = {
  frame: number;
  cx: number;
  cy: number;
  zoom: number;
  rotX?: number; // gradi, inclinazione attorno all'asse orizzontale (positivo = il bordo alto si allontana, come guardando un tavolo)
  rotY?: number; // gradi, inclinazione attorno all'asse verticale (positivo = il bordo destro si allontana, cioè visto da SINISTRA)
  rotZ?: number; // gradi, rotazione nel piano
  persp?: number; // px, forza della prospettiva (predefinito 1400; più piccolo = più forte)
};

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Camera 2.5D su una schermata di pagina intera. (cx, cy) è il punto della pagina, in px CSS, che
 * sta al centro dell'inquadratura 1920x1080; zoom è la scala (1 = 1 px CSS -> 1 px di uscita). Le
 * texture della pagina sono a 2x e si disegnano alla dimensione CSS con width.
 *
 * 3D facoltativo: le chiavi possono avere rotX/rotZ/persp per inclinare la pagina come un piano visto
 * da una camera obliqua. Se NESSUNA chiave dichiara un campo 3D, il markup torna al semplice
 * spostamento/zoom piatto originale e il render è identico al pixel.
 *
 * Profondità di campo facoltativa: una fascia di sfocatura a gradiente nello spazio schermo che
 * approssima un piano di messa a fuoco vicino a `focusY` (sfoca la parte lontana/alta di una pagina
 * inclinata).
 */
export const PageCam: React.FC<{
  src: string; // percorso per staticFile, sotto public/ (per esempio textures/live/)
  pageH: number; // altezza della pagina in px CSS
  keys: CamKey[];
  children?: React.ReactNode; // elementi sovrapposti nello spazio della pagina (posizionati in px CSS)
  blur?: number;
  saturate?: number;
  ease?: (t: number) => number;
  dof?: { focusY: number; strength: number };
  // Fotogramma assoluto facoltativo: quando PageCam sta dentro una <Sequence> (che ribasa
  // useCurrentFrame), il genitore può passare il fotogramma assoluto della composizione, così le
  // chiavi della camera mantengono i riferimenti assoluti.
  frame?: number;
  // Larghezza della pagina in px CSS (predefinita 1920, come cattura.mjs). Le schermate del modo «browser
  // dell'utente» sono più strette (per esempio 1545 dopo il ritaglio): si passa la loro larghezza CSS
  // (larghezza della PNG / 2), così texture e coordinate restano 1 px CSS = 1 unità.
  pageW?: number;
  // Colore del fondo fuori dalla pagina (predefinito carta chiara): si usa un colore del prodotto (stile.ts).
  bg?: string;
}> = ({ src, pageH, keys, children, blur = 0, saturate = 1, ease = Easing.bezier(0.33, 0, 0.15, 1), dof, frame: frameProp, pageW = 1920, bg = '#faf7f2' }) => {
  const ownFrame = useCurrentFrame();
  const frame = frameProp ?? ownFrame;
  // trova il tratto tra due chiavi
  let a = keys[0], b = keys[keys.length - 1];
  for (let i = 0; i < keys.length - 1; i++) {
    if (frame >= keys[i].frame && frame <= keys[i + 1].frame) { a = keys[i]; b = keys[i + 1]; break; }
  }
  const t = a.frame === b.frame ? 1 : interpolate(frame, [a.frame, b.frame], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: ease,
  });
  const cx = lerp(a.cx, b.cx, t);
  const cy = lerp(a.cy, b.cy, t);
  const zoom = lerp(a.zoom, b.zoom, t);

  // Qualche chiave chiede il 3D? Se no, si resta con il markup piatto originale.
  const has3D = keys.some((k) => k.rotX !== undefined || k.rotY !== undefined || k.rotZ !== undefined || k.persp !== undefined);

  // blur e saturate valgono solo nel modo piatto: in os-engine un `filter` su un contenitore con
  // trasformazioni 3D rende il fotogramma vuoto (SKILL.md, regola vincolante 6), quindi nel 3D si ignorano.
  const filters: string[] = [];
  if (!has3D && blur > 0) filters.push(`blur(${blur}px)`);
  if (!has3D && saturate !== 1) filters.push(`saturate(${saturate})`);

  if (!has3D) {
    return (
      <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: bg }}>
        <div
          style={{
            position: 'absolute', width: pageW, height: pageH,
            transform: `translate(${960 - cx * zoom}px, ${540 - cy * zoom}px) scale(${zoom})`,
            transformOrigin: '0 0',
            filter: filters.length ? filters.join(' ') : undefined,
          }}
        >
          <Img src={staticFile(src)} style={{ position: 'absolute', width: pageW, height: pageH }} />
          {children}
        </div>
      </AbsoluteFill>
    );
  }

  // Modo 3D: rotazione e scala attorno al punto focale della pagina (cx, cy), che resta al centro
  // dell'inquadratura. Con rotX=rotZ=0 si riduce alla trasformazione piatta (identica:
  // (960,540) + zoom*(p - (cx,cy))).
  const rotX = lerp(a.rotX ?? 0, b.rotX ?? 0, t);
  const rotY = lerp(a.rotY ?? 0, b.rotY ?? 0, t);
  const rotZ = lerp(a.rotZ ?? 0, b.rotZ ?? 0, t);
  const persp = lerp(a.persp ?? 1400, b.persp ?? 1400, t);

  return (
    <AbsoluteFill style={{ overflow: 'hidden', backgroundColor: bg }}>
      <div
        style={{
          position: 'absolute', inset: 0,
          perspective: `${persp * zoom}px`,
          perspectiveOrigin: '960px 540px',
        }}
      >
        {/* Zoom con la scala del layout: invece di scale(zoom) nella catena di trasformazioni (che fa
            rasterizzare a Chromium lo strato composto 3D alla dimensione di layout della pagina e poi
            lo ingrandisce con la GPU di `zoom`: tutto viene rimpicciolito prima dell'ingrandimento,
            e il testo risulta sfocato), l'ingrandimento si applica con la proprietà CSS `zoom`.
            `zoom` ingrandisce il riquadro di layout stesso, quindi pagina e texture delle schede si
            rasterizzano alla dimensione ingrandita del dispositivo e campionano dalle sorgenti ad
            alta risoluzione: i bordi delle lettere restano nitidi anche in prospettiva.

            Calcolo delle coordinate: `zoom` scala lo spazio locale dell'elemento di `zoom`, quindi un
            punto della pagina (cx,cy) viene disegnato a (cx*zoom, cy*zoom) px di dispositivo
            dall'origine del riquadro, e un `translate(Tx px)` vale Tx*zoom px di dispositivo. Per
            portare il punto focale (cx,cy) al centro dell'inquadratura (960,540):
              cx*zoom + Tx*zoom = 960  ⟹  Tx = 960/zoom - cx  (e lo stesso per Ty).
            Le rotazioni ruotano attorno a transform-origin (cx,cy), cioè il punto focale, quindi non
            ne spostano la posizione sullo schermo. Con rot=0 si riduce a
            translate(960/zoom - cx, 540/zoom - cy) sotto zoom: stessa inquadratura della vecchia
            trasformazione a scala, ma rasterizzata alla scala del layout. */}
        <div
          style={{
            position: 'absolute', width: pageW, height: pageH,
            zoom,
            transform: `translate(${960 / zoom - cx}px, ${540 / zoom - cy}px) rotateY(${rotY}deg) rotateX(${rotX}deg) rotateZ(${rotZ}deg)`,
            transformOrigin: `${cx}px ${cy}px`,
            transformStyle: 'preserve-3d',
            filter: filters.length ? filters.join(' ') : undefined,
          }}
        >
          <Img src={staticFile(src)} style={{ position: 'absolute', width: pageW, height: pageH }} />
          {children}
        </div>
      </div>

      {/* Approssimazione della profondità di campo: sfocatura a gradiente in una fascia in alto (la
          parte lontana di una pagina inclinata appare morbida). Nello spazio schermo, sopra la pagina. */}
      {dof ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: 0,
            height: Math.max(0, dof.focusY),
            backdropFilter: `blur(${dof.strength}px)`,
            WebkitBackdropFilter: `blur(${dof.strength}px)`,
            maskImage: 'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 45%, rgba(0,0,0,0) 100%)',
            WebkitMaskImage: 'linear-gradient(to bottom, rgba(0,0,0,1) 0%, rgba(0,0,0,1) 45%, rgba(0,0,0,0) 100%)',
            pointerEvents: 'none',
          }}
        />
      ) : null}
    </AbsoluteFill>
  );
};
