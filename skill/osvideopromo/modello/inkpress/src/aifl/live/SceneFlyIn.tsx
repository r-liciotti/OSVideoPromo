// Derivato da video-shotcraft (vedi NOTICE).
import { useVisualTheme, themePaint, themeAsset, sceneDefaults } from '../../themes/visual-theme';
import { Img, interpolate, useCurrentFrame, Easing, getRemotionEnvironment } from 'remotion';
import { PageCam, CamKey } from './PageCam';
import layout from '../live-layout.json';

const cards = layout.projects.cards;
const PAGE_H = layout.projects.pageH;

const HOVER_H = 40; // px sopra il posto (translateZ) a cui una scheda resta sospesa a metà tuffo
const SETTLE_EASE = Easing.bezier(0.3, 0, 0.25, 1.15); // leggero sorpasso / compressione
const DIVE_EASE = Easing.bezier(0.3, 0, 0.2, 1); // rallenta entrando nella sospensione
const SLIDE_EASE = Easing.bezier(0.35, 0, 0.2, 1); // la scheda nano-lab scivola nel primo posto in alto

// colori della carta della pagina, campionati dalla texture projects-empty resa

// ---- 16 schede "in più" allungano la griglia VERSO IL BASSO (niente sospensioni, niente sovrapposizioni):
// riempiono la 3ª colonna vuota della riga y=1402, poi cinque righe nuove sotto la
// texture a y=1795…3367, con le colonne della griglia vera. ----
const COLS = [408, 781.328125, 1154.65625];
const CARD_W = 357.328125;
const EXTRA_ROWS = [1795, 2188, 2581, 2974, 3367];
const PAPER_EXT = { x: 0, y: PAGE_H, w: 1920, h: 2036 }; // carta che prolunga la pagina sotto la texture (a filo in basso a 3782)

const extras = Array.from({ length: 16 }, (_, i) => ({
  file: `card${((i * 3 + 2) % 10) + 1}.png`, // deterministico, vicini diversi
  x: i === 0 ? COLS[2] : COLS[(i - 1) % 3],
  y: i === 0 ? 1402 : EXTRA_ROWS[Math.floor((i - 1) / 3)],
  w: CARD_W,
  h: 312,
  title: '',
}));

// ---- il MAZZO: tutte le 26 schede partono impilate in un'unica pila in alto a destra
// della pagina. L'inquadratura si apre su un primo piano 3D rotante della pila (0–35), arretra
// per mostrare la pagina (35–62) e le schede si distribuiscono da sole nei loro
// posti in ordine di lettura (y, poi x) con un ritmo che accelera forte: l'intervallo
// tra le partenze scende da 4f a 0,2f (gap_k = 4 − 0.1584k), così la
// distribuzione passa da calma a vorticosa. La prima parte a 36 (a metà dell'arretramento),
// l'ultima ≈88, atterra ≈96. Le pose nella pila hanno un piccolo scarto deterministico e ogni
// scheda ha un'altezza nella pila (in cima = la prima a partire). ----
const PILE = { x: 1430, y: 240 };
const N_CARDS = 26;
const DEAL_START = 36;
const STACK_STEP = 3; // px di altezza fisica per scheda: la pila si legge come una pila vera

// fondale di metallo scuro per il primo piano iniziale: copre tutto il piano della
// pagina, con un riflettore caldo sulla pila; svanisce con l'arretramento
const METAL_FADE = [34, 56] as const;
// Sostituto del metallo per l'anteprima in tempo reale (tutto ciò che non è il render finale).
// I gradienti procedurali qui sotto coprono un piano di 9000×9000 che Chromium
// deve rasterizzare di nuovo a ogni fotogramma mentre cambia lo `zoom` di PageCam; in tempo reale
// il raster non sta al passo, il piano appare e sparisce e il primo piano lampeggia tra
// tavolo scuro e pagina bianca (misurati: ~20 vuoti nei primi 2 s). Un riempimento uniforme non
// richiede raster. Stessa geometria, stessa dissolvenza: cambia solo la pittura; il render
// dipinge comunque il metallo spazzolato. Tono = mediana del tavolo reso (campionato #373637).

const grid = [
  ...cards.map((c) => ({ file: c.file, x: c.x, y: c.y, w: c.w, h: c.h, title: c.title })),
  ...extras,
]
  .sort((a, b) => a.y - b.y || a.x - b.x)
  .map((c, k) => ({
    ...c,
    cue: DEAL_START + 4 * k - 0.0792 * k * (k - 1),
    // posa nella pila: piccoli scarti alternati + rotazione, impilate dall'alto in giù con k
    px: PILE.x + (((k * 7) % 9) - 4) * 2,
    py: PILE.y + (((k * 5) % 7) - 3) * 2,
    protZ: ((k * 11) % 7) - 3,
    pz: (N_CARDS - k) * STACK_STEP, // altezza fisica nella pila; k=0 sta in cima
  }));

// ---- il bersaglio della ricerca: nano-lab scivola nel posto della prima riga al filtro ----
const nanoIdx = grid.findIndex((c) => c.title.includes('nano-lab'));
const nano = grid[nanoIdx];
const NANO_TO = { x: 408, y: 247 }; // posto della prima riga in cui scivola la scheda filtrata
const CLICK_C = { x: 586, y: 391 }; // punto del clic sulla scheda del risultato, ferma

// ordine di uscita al filtro delle 19 schede non bersaglio (ordine di lettura)
const leaveRank = new Map<number, number>();
grid.forEach((_, i) => {
  if (i !== nanoIdx) leaveRank.set(i, leaveRank.size);
});

// casella di ricerca (px CSS della pagina) + battiti della digitazione
const SEARCH = { x: 408, y: 130, w: 1016, h: 44 };
/** Valori predefiniti, modificabili come props. `query` è solo il testo
 * digitato; la scheda che resta dopo il filtro è sempre la scheda nano-lab del layout. */
export const SCENE_FLYIN_DEFAULTS = {
  query: 'nano-lab',
  accent: '#ae6700', // oklch(58% 0.13 65)
};
type SceneFlyInProps = Partial<typeof SCENE_FLYIN_DEFAULTS>;
const TYPE_START = 128; // 3 fotogrammi per carattere → ultimo carattere a ≈149
const FILTER_START = 160; // pausa dopo la digitazione, poi la griglia si filtra

// centro della pila per il primo piano iniziale
const PILE_CX = PILE.x + CARD_W / 2;
const PILE_CY = PILE.y + 156;

// Racconto: l'inquadratura si apre su un PRIMO PIANO 3D rotante della pila di 26 schede
// (orbitando da una vista obliqua da sinistra a una da destra), arretra per
// mostrare la pagina mentre la pila inizia a distribuire le schede nei posti della griglia, ogni
// partenza più rapida della precedente, allungando la griglia molto sotto la piega della pagina
// → la camera scorre in basso inseguendo la distribuzione, PIÙ VELOCE a ogni tratto, e arriva
// dritta in fondo → si ferma mezzo secondo sul pannello completo → torna su di slancio
// alla casella di ricerca → si digita "nano-lab" (con calma), una pausa, poi
// la griglia si filtra fino a una sola scheda che scivola nella prima riga → parte l'onda
// del clic e la camera entra nella scheda, passando al dettaglio.
const CAM_KEYS: CamKey[] = [
  { frame: 0, cx: PILE_CX - 30, cy: PILE_CY + 60, zoom: 1.95, rotX: 46, rotY: -30, rotZ: 9, persp: 1100 }, // vista bassa e laterale della pila, obliqua da sinistra
  { frame: 34, cx: PILE_CX + 30, cy: PILE_CY + 40, zoom: 1.85, rotX: 42, rotY: 26, rotZ: -7, persp: 1100 }, // orbita attorno alla pila fino a una vista obliqua da destra
  { frame: 62, cx: 960, cy: 900, zoom: 0.88, rotX: 26, rotY: 0, rotZ: 2, persp: 1300 }, // arretra: pannello rivelato, distribuzione in corso
  { frame: 82, cx: 950, cy: 1900, zoom: 0.78, rotX: 14, rotY: 0, rotZ: 0, persp: 1300 }, // accelera (~50 px/f)
  { frame: 98, cx: 960, cy: 3032, zoom: 0.72, rotX: 0, rotY: 0, rotZ: 0, persp: 1300 }, // tratto più veloce (~70 px/f), arriva dritto al fondo a filo della carta
  { frame: 113, cx: 960, cy: 3032, zoom: 0.72, rotX: 0, rotY: 0, rotZ: 0, persp: 1300 }, // 0,5 s di PAUSA sul pannello completo
  { frame: 124, cx: 960, cy: 380, zoom: 0.9, rotX: 0, rotY: 0, rotZ: 0, persp: 1300 }, // torna su di slancio all'intestazione con ricerca e filtro
  { frame: 174, cx: 960, cy: 380, zoom: 0.9, rotX: 0, rotY: 0, rotZ: 0, persp: 1300 }, // ferma durante digitazione, pausa, filtro e scivolata
  { frame: 190, cx: CLICK_C.x, cy: CLICK_C.y, zoom: 2.2, rotX: 0, rotY: 0, rotZ: 0, persp: 1300 }, // entra nella scheda cliccata, portata attraverso il lampo bianco
];

export const SceneFlyIn: React.FC<SceneFlyInProps> = (props) => {
  const theme = useVisualTheme();
  const paperStyle = theme.id === 'ink-press';
  const paint = (css: string) => themePaint(theme, css);
  const asset = (src: string) => themeAsset(theme, src);
  const PAPER = paint('#f9f6f1'); // sfondo della pagina (righe in basso)
  const FIELD = paint('#fefcf9'); // interno della casella di ricerca
  const METAL_PREVIEW = paint('#383638');
  const { query: QUERY, accent } = { ...sceneDefaults(theme, 'table', SCENE_FLYIN_DEFAULTS), ...props };
  const frame = useCurrentFrame();
  const { isRendering } = getRemotionEnvironment();

  // la profondità di campo svanisce durante il tratto in cui lo scorrimento si raddrizza (82 → 98)
  const dofStrength = interpolate(frame, [82, 98], [5, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

  // caratteri digitati: uno ogni 3 fotogrammi da TYPE_START (digitazione calma)
  const typedCount = frame < TYPE_START
    ? 0
    : Math.min(QUERY.length, Math.floor((frame - TYPE_START) / 3) + 1);
  // cursore: fisso durante la digitazione, poi lampeggia con un ciclo di 8 fotogrammi fino al clic
  const caretOn =
    frame >= TYPE_START - 2 &&
    frame <= 185 &&
    (frame <= TYPE_START + 24 || Math.floor((frame - (TYPE_START + 24)) / 8) % 2 === 0);

  return (
    <PageCam
      src="textures/live/projects-empty.png"
      pageH={PAGE_H}
      keys={CAM_KEYS}
      ease={Easing.bezier(0.33, 0, 0.15, 1)}
      dof={dofStrength > 0.1 ? { focusY: 260, strength: dofStrength } : undefined}
    >
      {/* ---- tavolo di metallo spazzolato scuro sotto il primo piano iniziale della pila: un piano
              enorme (copre l'inquadratura a qualsiasi angolo obliquo) con un riflettore
              caldo sulla pila; svanisce quando la camera arretra
              e subentra la pagina del pannello ---- */}
      {frame < METAL_FADE[1] ? (
        <div
          style={{
            position: 'absolute',
            left: -3000,
            top: -3000,
            width: 9000,
            height: 9000,
            opacity: interpolate(frame, [METAL_FADE[0], METAL_FADE[1]], [1, 0], {
              extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
            }),
            background: !paperStyle ? theme.stage : isRendering ? [
              // luce principale calda raccolta sulla pila
              paint(`radial-gradient(1300px 900px at ${3000 + PILE_CX}px ${3000 + PILE_CY}px, rgba(255,214,150,0.20), rgba(255,190,120,0.06) 40%, transparent 68%)`),
              // grana del metallo spazzolato: sottili striature anisotrope
              paint('repeating-linear-gradient(100deg, rgba(255,255,255,0.028) 0px, rgba(255,255,255,0.028) 1px, transparent 2px, transparent 7px)'),
              paint('repeating-linear-gradient(100deg, rgba(0,0,0,0.16) 0px, rgba(0,0,0,0.16) 2px, transparent 4px, transparent 13px)'),
              // ampio riflesso d'acciaio
              paint('linear-gradient(115deg, #2a2d33 0%, #383c44 28%, #22242a 55%, #33363e 78%, #1d1f24 100%)'),
            ].join(', ') : METAL_PREVIEW,
            pointerEvents: 'none',
          }}
        />
      ) : null}

      {/* ---- prolungamento di carta: la pagina cresce oltre la texture, così le tre
              righe in più stanno sulla carta e non sul vuoto ---- */}
      <div
        style={{
          position: 'absolute',
          left: PAPER_EXT.x,
          top: PAPER_EXT.y,
          width: PAPER_EXT.w,
          height: PAPER_EXT.h,
          background: PAPER,
          pointerEvents: 'none',
        }}
      />

      {/* ---- pulizia al filtro: toppa di carta sulle intestazioni di sezione e sui
              conteggi superati presenti nella texture sotto y=500, rivelata a 84–92 ---- */}
      {frame >= FILTER_START ? (
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 500,
            width: 1920,
            height: PAGE_H - 500,
            background: PAPER,
            opacity: interpolate(frame, [FILTER_START, FILTER_START + 8], [0, 1], {
              extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
            }),
            pointerEvents: 'none',
          }}
        />
      ) : null}

      {/* ---- 26 schede: pila visibile in alto a destra dal fotogramma 0, ogni scheda
              va da sola al suo posto (volo ad arco, la rotazione si risolve) con un ritmo
              che accelera; al filtro le 25 non corrispondenti svaniscono e affondano
              e nano-lab scivola nella prima riga ---- */}
      {grid.map((c, i) => {
        const { cue } = c;
        const radius = 16;
        const isNano = i === nanoIdx;

        // --- dissolvenza al filtro delle 25 schede non bersaglio (sfalsate, 5f) ---
        const outCue = isNano ? Infinity : FILTER_START + leaveRank.get(i)! * 0.4;
        if (frame >= outCue + 5) return null;
        const outT = isNano
          ? 0
          : interpolate(frame, [outCue, outCue + 5], [0, 1], {
              extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.quad),
            });

        // --- battito 1: distribuzione (cue → cue+8): dalla posa nella pila (px,py, altezza
        // nella pila pz, piccola rotazione) alla posa sospesa sopra il posto. Il volo
        // sale prima ad ARCO (rigonfiamento in z) come una scheda sfilata dalla cima di un mazzo. ---
        const diveT = interpolate(frame, [cue, cue + 8], [0, 1], {
          extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: DIVE_EASE,
        });

        // --- battito 2: assestamento (cue+8 → cue+12): Z da HOVER_H giù fino a 0 ---
        const settleT = interpolate(frame, [cue + 8, cue + 12], [0, 1], {
          extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: SETTLE_EASE,
        });

        // posa in volo: pila → posto, la rotazione torna a 0 alla sospensione prima dell'atterraggio.
        const dx = (c.px - c.x) * (1 - diveT);
        const dy = (c.py - c.y) * (1 - diveT);
        const rotFlight = c.protZ * (1 - diveT);

        // profondità: altezza nella pila → rigonfiamento dell'arco (+90 a metà volo) → sospensione → 0.
        const arc = Math.sin(diveT * Math.PI) * 90;
        const zDive = interpolate(diveT, [0, 1], [c.pz, HOVER_H]) + arc;
        const z = frame < cue ? c.pz : zDive * (1 - settleT); // altezza nella pila prima della distribuzione

        // scala: nella pila 1, sale a 1.06 a metà volo, torna a 1 all'assestamento
        const dealScale = 1 + Math.sin(diveT * Math.PI) * 0.06;
        const press = interpolate(frame, [cue + 10, cue + 11, cue + 12], [1, 0.996, 1], {
          extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
        });
        const scale = dealScale * press;

        // --- scivolata di nano-lab (104 → 114): plana da (408,1402) al posto della prima
        // riga con un leggero galleggiamento (scala 1→1.02→1, piccolo sollevamento in Z, ombra più larga) ---
        const slideT = isNano
          ? interpolate(frame, [FILTER_START, FILTER_START + 10], [0, 1], {
              extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: SLIDE_EASE,
            })
          : 0;
        const slideDy = (NANO_TO.y - nano.y) * slideT;
        const slideDx = (NANO_TO.x - nano.x) * slideT;
        const float = Math.sin(slideT * Math.PI); // 0→1→0 lungo la scivolata
        const slideScale = 1 + 0.02 * float;
        const slideZ = 18 * float;

        // una volta ferma del tutto, si forza l'identità esatta così la scheda sta a filo
        // con il suo posto sul pannello inclinato (nessuno scarto residuo sotto il pixel).
        const landed = frame >= cue + 12;
        const inPile = frame < cue;
        const transform = isNano && frame >= FILTER_START
          ? `translate3d(${slideDx}px, ${slideDy}px, ${slideZ}px) scale(${slideScale})`
          : outT > 0
            ? `translate3d(0px, ${8 * outT}px, 0px)`
            : landed
              ? 'translate3d(0px, 0px, 0px)'
              : inPile
                ? `translate3d(${c.px - c.x}px, ${c.py - c.y}px, ${c.pz}px) rotateZ(${c.protZ}deg)`
                : `translate3d(${dx}px, ${dy}px, ${z}px) rotateZ(${rotFlight}deg) scale(${scale})`;

        // ombra: le schede impilate non ne hanno quasi (stanno l'una sull'altra),
        // in volo grande e morbida, stretta quando a filo, più larga nella scivolata
        const shadow = isNano && frame >= FILTER_START
          ? paint(`0 ${2 + 14 * float}px ${6 + 26 * float}px rgba(60,45,30,${0.08 + 0.1 * float})`)
          : landed
            ? paint('0 2px 6px rgba(60,45,30,.08)')
            : inPile
              ? paint('0 1px 3px rgba(60,45,30,.14)')
              : paint(`0 ${36 - 30 * settleT}px ${70 - 60 * settleT}px rgba(60,45,30,${0.3 - 0.22 * settleT})`);

        // fantasma di mosso durante la distribuzione: una copia tenue e sfocata che segue il percorso del volo
        const showGhost = diveT > 0.02 && diveT < 0.98;
        const ghostLagX = (c.px - c.x) * 0.05;
        const ghostLagY = (c.py - c.y) * 0.05;

        return (
          <div key={`${c.file}-${i}`} style={{ transformStyle: 'preserve-3d' }}>
            {showGhost ? (
              <div
                style={{
                  position: 'absolute',
                  left: c.x,
                  top: c.y,
                  width: c.w,
                  height: c.h,
                  transform: `translate3d(${dx + ghostLagX}px, ${dy + ghostLagY}px, ${z}px) rotateZ(${rotFlight}deg) scale(${scale})`,
                  transformOrigin: 'center center',
                  opacity: 0.25 * (1 - diveT),
                  filter: 'blur(6px)',
                  borderRadius: radius,
                  overflow: 'hidden',
                  pointerEvents: 'none',
                }}
              >
                <Img
                  src={asset(`textures/live/${c.file}`)}
                  style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
                />
              </div>
            ) : null}

            <div
              style={{
                position: 'absolute',
                left: c.x,
                top: c.y,
                width: c.w,
                height: c.h,
                transform,
                transformOrigin: 'center center',
                boxShadow: shadow,
                borderRadius: radius,
                opacity: 1 - outT,
                overflow: 'hidden',
              }}
            >
              <Img
                src={asset(`textures/live/${c.file}`)}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
              />
            </div>
          </div>
        );
      })}

      {/* ---- casella di ricerca: toppa di carta sul testo segnaposto (resta l'icona
              della lente), poi si digita "nano-lab" con un cursore che lampeggia ---- */}
      {frame >= 118 ? (
        <div
          style={{
            position: 'absolute',
            left: 440,
            top: SEARCH.y + 4,
            width: SEARCH.x + SEARCH.w - 448,
            height: SEARCH.h - 8,
            background: FIELD,
            opacity: interpolate(frame, [118, 124], [0, 1], {
              extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
            }),
            pointerEvents: 'none',
          }}
        />
      ) : null}
      {frame >= TYPE_START - 2 ? (
        <div
          style={{
            position: 'absolute',
            left: 448,
            top: SEARCH.y,
            height: SEARCH.h,
            display: 'flex',
            alignItems: 'center',
            fontFamily: (paperStyle ? 'ui-sans-serif, system-ui, -apple-system, sans-serif' : theme.font),
            fontSize: 15,
            letterSpacing: 0.2,
            color: paint('oklch(25% 0.006 82)'),
            pointerEvents: 'none',
          }}
        >
          <span>{QUERY.slice(0, typedCount)}</span>
          {caretOn ? (
            <span
              style={{
                display: 'inline-block',
                width: 2,
                height: 20,
                marginLeft: 2,
                background: accent,
              }}
            />
          ) : null}
        </div>
      ) : null}

      {/* ---- onda del clic sulla scheda filtrata: due anelli ambra concentrici ---- */}
      {[0, 1].map((r) => {
        const start = 176 + r * 3;
        if (frame < start || frame > start + 10) return null;
        const t = interpolate(frame, [start, start + 10], [0, 1], {
          extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic),
        });
        const rad = interpolate(t, [0, 1], [14, r === 0 ? 54 : 78]);
        return (
          <div
            key={`ripple-${r}`}
            style={{
              position: 'absolute',
              left: CLICK_C.x - rad,
              top: CLICK_C.y - rad,
              width: rad * 2,
              height: rad * 2,
              borderRadius: '50%',
              border: `2px solid ${accent}`,
              opacity: 1 - t,
              pointerEvents: 'none',
            }}
          />
        );
      })}

      {/* ---- contorno ambra della scheda selezionata, acceso dal clic fino al taglio ---- */}
      {frame >= 178 ? (
        <div
          style={{
            position: 'absolute',
            left: NANO_TO.x - 6,
            top: NANO_TO.y - 6,
            width: nano.w + 12,
            height: nano.h + 12,
            borderRadius: 16,
            border: `3px solid ${accent}`,
            boxShadow: paint('0 0 40px rgba(180,120,50,0.5)'),
            opacity: interpolate(frame, [178, 181], [0.5, 1], {
              extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
            }),
            pointerEvents: 'none',
          }}
        />
      ) : null}

      {/* luce di contorno sul bordo vicino (in basso) del pannello allungato */}
      <div
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: PAPER_EXT.y + PAPER_EXT.h - 8,
          height: 8,
          background: paint('rgba(255,255,255,0.85)'),
          filter: 'blur(6px)',
          opacity: 0.5,
          pointerEvents: 'none',
        }}
      />
    </PageCam>
  );
};
