// Derivato da video-shotcraft (vedi NOTICE).
import { useVisualTheme, themePaint, themeAsset, sceneDefaults } from '../../themes/visual-theme';
import { AbsoluteFill, Img, interpolate, useCurrentFrame, Easing } from 'remotion';
import { AIFL_SHOTS } from '../Main';
import { PageCam, CamKey } from './PageCam';
import layout from '../live-layout.json';


/** Valori predefiniti (testi, dimensioni, colori), modificabili come props. I tempi del movimento qui
 * sotto restano fissi. Esadecimali = resa sRGB dei colori oklch originali. */
export const SCENE_OPEN_DEFAULTS = {
  wordmark: 'AI Foundation Lab',
  wordmarkSize: 132,
  kicker: 'TEAM RESEARCH CONSOLE',
  kickerSize: 26,
  noteLine1: 'One card,',
  noteLine2: 'one project.',
  noteSize: 37,
  ink: '#13110f',    // oklch(18% 0.006 82)
  amber: '#955905',  // oklch(52% 0.115 65)
  muted: '#65635f',  // oklch(50% 0.006 82)
  paper: '#faf7f2',
};
type SceneOpenProps = Partial<typeof SCENE_OPEN_DEFAULTS>;

const PAGE_H = layout.projects.pageH;

// --- l'UNICA scheda protagonista su cui si concentra tutta l'apertura -----------
// cards[3] sta nella colonna centrale, a metà griglia; il suo centro x è esattamente 960
// (centro della pagina), così l'avvicinamento resta inquadrato alla perfezione.
const MAIN = 3;
const CARD = layout.projects.cards[MAIN];
const MCX = CARD.x + CARD.w / 2; // ≈ 960
const MCY = CARD.y + CARD.h / 2; // 772
const RADIUS = 16;

// Camera: pagina intera frontale (52→84, ferma mentre il riflettore vaga e si
// blocca), poi un avvicinamento di 16 fotogrammi che ruota verso una vista da SINISTRA: rotY
// prevalente, così il bordo sinistro della scheda sembra vicino e il destro si allontana, con
// solo una leggera inclinazione verso il basso (rotX), finché la scheda quasi riempie
// l'inquadratura (84→100); poi ferma fino alla fine (190) con un arretramento quasi impercettibile.
// Il punto focale della pagina sta un poco a SINISTRA del centro della scheda, così la scheda finisce
// leggermente a destra del centro dello schermo e mette in primo piano il bordo vicino (sinistro).
const CAM_KEYS: CamKey[] = [
  { frame: 82, cx: 960, cy: 540, zoom: 0.78, rotX: 0, rotY: 0, rotZ: 0, persp: 1200 },
  { frame: 114, cx: 960, cy: 540, zoom: 0.78, rotX: 0, rotY: 0, rotZ: 0, persp: 1200 },
  { frame: 130, cx: MCX - 30, cy: MCY, zoom: 2.6, rotX: 8, rotY: 34, rotZ: 2, persp: 1200 },
  { frame: 220, cx: MCX - 30, cy: MCY, zoom: 2.58, rotX: 8, rotY: 34, rotZ: 2, persp: 1200 },
];
const PUSH_EASE = Easing.bezier(0.35, 0, 0.2, 1);

const POP_EASE = Easing.bezier(0.2, 1.25, 0.3, 1); // molla con sorpasso
const RESEAT_EASE = Easing.bezier(0.4, 0, 0.3, 1.05); // si comprime all'atterraggio

/** Apertura del marchio (0–83): una penna invisibile disegna un mirino ambra, "AI
 * Foundation Lab" si imprime in rilievo lettera per lettera (tutte giù entro ~46), un occhiello a
 * spaziatura fissa si scrive da solo, poi il marchio completo RESTA fermo per un secondo
 * (46–76) prima di dissolversi e passare al pannello.
 *
 * Macro su una scheda (82–220): un riflettore caldo vaga sul pannello, poi si blocca
 * su UNA scheda (la luce si restringe, il resto si scurisce); la camera si avvicina e
 * RUOTA verso una vista da sinistra (rotY prevalente: bordo sinistro vicino, destro lontano)
 * finché la scheda quasi riempie l'inquadratura, mentre una cattura nitida a 4x sfuma sopra
 * la texture morbida della pagina; la scheda balza su dal piano e resta sospesa ~54f
 * mentre un fascio di luce fa due giri del suo contorno arrotondato; poi torna a filo
 * nel suo posto (blocco→atterraggio ≈ 3,3 s). */
export const SceneOpen: React.FC<SceneOpenProps> = (props) => {
  const theme = useVisualTheme();
  const paperStyle = theme.id === 'ink-press';
  const paint = (css: string) => themePaint(theme, css);
  const asset = (src: string) => themeAsset(theme, src);
  const SERIF = (paperStyle ? 'ui-serif, Georgia, "Times New Roman", serif' : theme.font);
  const MONO = (paperStyle ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : theme.font);
  const PATCH = paint('oklch(97.5% 0.008 82)');
  const SLOT_AMBER = paint('oklch(58% 0.13 65)');
  const BEAM_CORE = paint('rgba(255,248,232,0.98)');
  const {
    wordmark: WORDMARK, wordmarkSize, kicker: KICKER, kickerSize, noteLine1, noteLine2, noteSize,
    ink: INK, amber: AMBER, muted: INK2, paper,
  } = { ...sceneDefaults(theme, 'morning', SCENE_OPEN_DEFAULTS), ...props };
  const frame = useCurrentFrame();
  const duration = AIFL_SHOTS.morning.duration; // 220

  // --- disegno del mirino (SVG pathLength = 100) ---
  const vDraw = interpolate(frame, [0, 9], [100, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.3, 0, 0.2, 1),
  });
  const hDraw = interpolate(frame, [8, 18], [100, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.linear,
  });
  const crossFade = interpolate(frame, [24, 34], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });

  // --- occhiello a macchina da scrivere (28 -> ~44), 0.7 fotogrammi per carattere ---
  const perChar = 0.7;
  const kickStart = 28;
  const kickChars = Math.floor(Math.max(0, frame - kickStart) / perChar);
  const kickDone = kickStart + KICKER.length * perChar; // ~43.4
  const cursorOn = (() => {
    if (frame < kickStart) return false;
    if (frame < kickDone) return true;
    if (frame > 74) return false; // continua a lampeggiare durante il secondo di pausa
    const b = frame - kickDone;
    return Math.floor(b / 2) % 2 === 0;
  })();

  // --- il gruppo del marchio resta fermo per ~1 s (46 -> 76), poi si dissolve
  // (76 -> 83): sale, si rimpicciolisce e svanisce ---
  const brandOut = interpolate(frame, [76, 83], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.4, 0, 0.5, 1),
  });
  const brandOpacity = 1 - brandOut;
  const groupY = -brandOut * 40;
  const groupScale = 1 - brandOut * 0.12;

  // --- la macro entra in dissolvenza solo dopo che il marchio è sparito (82 -> 90) ---
  const macroIn = interpolate(frame, [82, 90], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.3, 0, 0.2, 1),
  });

  // --- riflettore che vaga (spazio schermo): tre tappe deterministiche sulla
  // pagina piatta, poi si blocca sul centro della scheda protagonista (che sta a
  // (50%, ~67%) dello schermo nella vista frontale) e la segue nell'avvicinamento fino al centro.
  const spotEase = Easing.bezier(0.4, 0, 0.3, 1);
  const spotX = interpolate(frame, [86, 90, 98, 104, 110, 130], [25, 25, 70, 42, 50, 50], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: spotEase,
  });
  const spotY = interpolate(frame, [86, 90, 98, 104, 110, 130], [30, 30, 45, 60, 67, 50], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: spotEase,
  });
  const spotOn = interpolate(frame, [84, 92], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

  // raggio della luce: 620 mentre vaga, scende a 420 al blocco (74→84), poi si stringe
  // fino ad avvolgere solo la scheda durante l'avvicinamento; un piccolo impulso al momento del blocco.
  const poolBase = interpolate(frame, [104, 114, 130], [620, 420, 360], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.4, 0, 0.3, 1),
  });
  const poolPulse = interpolate(frame, [114, 118, 123], [0, 0.06, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const poolRx = poolBase * (1 + poolPulse);
  const poolRy = poolBase * 0.8 * (1 + poolPulse);
  // l'oscuramento fuori dalla luce si accentua quando la luce si blocca e la camera si avvicina.
  const vignette = interpolate(frame, [104, 114, 130], paperStyle ? [0.16, 0.34, 0.42] : [0.04, 0.07, 0.09], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

  // --- la profondità di campo cresce durante l'avvicinamento, poi torna a zero mentre la scheda
  // è sospesa (la protagonista è l'unico soggetto e il contorno è già scuro). ---
  const dofStrength = interpolate(frame, [114, 130, 140, 150], [0, 9, 9, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

  // --- la scheda protagonista balza su -------------------------------------------
  // salita 130→140 (molla con sorpasso), sospensione 140→194 (54f di ondeggiamento sinusoidale), ritorno
  // 194→212 (18f, dolce): blocco(114)→atterraggio(212) ≈ 98f ≈ 3,3 s.
  const rise = interpolate(frame, [130, 140], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: POP_EASE,
  });
  const reseat = interpolate(frame, [194, 212], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: RESEAT_EASE,
  });
  const lift = rise * (1 - reseat); // frazione d'altezza, 0 a riposo / al ritorno
  // lento ondeggiamento durante i 54 fotogrammi di sospensione (periodo ~40f -> ~1,35 cicli)
  const bob = Math.sin(((frame - 140) / 40) * Math.PI * 2) * 4 * lift;
  const z = 110 * lift + bob;
  const landed = frame >= 212;

  // rimbalzo della pressione all'atterraggio (0.997 → 1 negli ultimi fotogrammi del ritorno)
  const press = interpolate(frame, [208, 211, 212], [1, 0.997, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

  // ombra a due strati che cresce con l'altezza
  const shadow = paint(`0 ${8 * lift}px ${10 + 12 * lift}px rgba(40,30,20,${0.18 * lift}), 0 ${46 * lift}px ${90 * lift}px rgba(40,30,20,${0.22 * lift})`);

  // contorno ambra del posto lasciato libero: vivo mentre la scheda è in aria, si illumina quando
  // atterra, poi sparisce.
  const slotVis = Math.min(1, rise * 2) * (1 - reseat);
  const landPulse = interpolate(frame, [208, 212, 216], [0, 1, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const slotEdge = Math.min(1, 0.4 * (1 - reseat)) + landPulse * 0.6;

  // --- fascio sul perimetro: DUE giri attorno al contorno della scheda durante la sospensione.
  // Il giro 1 (142→156) è veloce e luminoso; il giro 2 (162→182) più lento e
  // più debole: due giri si leggono come una scansione continua e non come un lampo. Un
  // tenue anello ambra resta dopo il giro 2 e svanisce prima del ritorno (182→194). ---
  const beam1Prog = interpolate(frame, [142, 156], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.linear,
  });
  const beam1On = frame >= 141 && frame <= 157;
  const beam2Prog = interpolate(frame, [162, 182], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.4, 0, 0.4, 1),
  });
  const beam2On = frame >= 161 && frame <= 183;
  const beamTrail = interpolate(frame, [182, 194], [0.35, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });
  const bw = CARD.w + 6;
  const bh = CARD.h + 6;

  // --- protagonista ad alta risoluzione: una cattura dell'elemento a 4x sfuma dentro all'inizio
  // dell'avvicinamento (84→90) e copre la texture morbida a 2x della pagina. Resta sopra per
  // salita / sospensione / ritorno, così la scheda ingrandita si legge nitida. ---
  const hiresIn = interpolate(frame, [114, 120], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

  // --- tutta la scena si dissolve nella carta subito prima del taglio -> cartello 1 ---
  const outT = interpolate(frame, [duration - 5, duration], [0, 1], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.5, 0, 0.6, 1),
  });
  const rootOpacity = 1 - outT;

  return (
    <AbsoluteFill style={{ backgroundColor: paper, opacity: rootOpacity }}>
      {frame >= 84 ? (
        <AbsoluteFill style={{ opacity: macroIn }}>
          <PageCam
            src="textures/live/projects-full.png"
            pageH={PAGE_H}
            keys={CAM_KEYS}
            ease={PUSH_EASE}
            dof={{ focusY: 240, strength: dofStrength }}
          >
            {/* luce di contorno lungo il bordo vicino (in basso) del piano inclinato */}
            <div
              style={{
                position: 'absolute', left: 0, right: 0, bottom: 0, height: 8,
                background: paint('rgba(255,255,255,0.85)'), filter: 'blur(6px)',
                opacity: 0.6 * Math.min(1, lift + Math.max(0, (frame - 114) / 16)),
                pointerEvents: 'none',
              }}
            />

            {/* scheda protagonista: si stacca dal suo posto, resta sospesa, passa il fascio, torna giù */}
            <div style={{ transformStyle: 'preserve-3d' }}>
              {/* toppa sul posto lasciato libero + contorno ambra che respira (solo quando è su) */}
              {slotVis > 0.02 ? (
                <div
                  style={{
                    position: 'absolute', left: CARD.x - 2, top: CARD.y - 2,
                    width: CARD.w + 4, height: CARD.h + 4, background: PATCH,
                    borderRadius: RADIUS,
                    boxShadow: paint(`inset 0 0 26px rgba(180,120,50,${0.12 * slotEdge})`),
                    opacity: slotVis,
                  }}
                >
                  <div
                    style={{
                      position: 'absolute', inset: 0, borderRadius: RADIUS,
                      border: `1.5px solid ${SLOT_AMBER}`, opacity: slotEdge,
                      pointerEvents: 'none',
                    }}
                  />
                </div>
              ) : null}

              {/* la scheda che levita */}
              <div
                style={{
                  position: 'absolute', left: CARD.x, top: CARD.y,
                  width: CARD.w, height: CARD.h,
                  transform: `translateZ(${z}px) scale(${press})`,
                  transformOrigin: 'center center',
                  transformStyle: 'preserve-3d',
                }}
              >
                {/* corpo della scheda (ritagliato) + gradiente di luce dall'alto */}
                <div
                  style={{
                    position: 'absolute', inset: 0, borderRadius: RADIUS,
                    overflow: 'hidden',
                    boxShadow: landed ? 'none' : shadow,
                  }}
                >
                  <Img
                    src={asset(`textures/live/${CARD.file}`)}
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
                  />
                  {/* cattura a 4x ad alta risoluzione sopra, disposta alla semplice dimensione
                      CARD. Dato che PageCam applica ora l'ingrandimento dell'avvicinamento
                      come `zoom` CSS sulla scala del layout (non come scala di transform), questa
                      immagine si rasterizza alla sua dimensione ingrandita (~CARD.w*zoom px)
                      e campiona VERSO IL BASSO dalla sorgente di 1432px (nitida) invece di
                      essere rimpicciolita al layout e poi ingrandita dalla GPU. */}
                  <Img
                    src={asset('textures/live/card4-hires.png')}
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      display: 'block',
                      opacity: hiresIn,
                    }}
                  />
                  {/* riflesso di luce dall'alto, come una scheda illuminata dal riflettore */}
                  <div
                    style={{
                      position: 'absolute', inset: 0,
                      background: paint('linear-gradient(160deg, rgba(255,255,255,0.5), transparent 40%)'),
                      opacity: lift, pointerEvents: 'none',
                    }}
                  />
                </div>
                {/* bordo interno bianco di 1px (bordo della carta illuminato) */}
                <div
                  style={{
                    position: 'absolute', inset: 0, borderRadius: RADIUS,
                    boxShadow: paint(`inset 0 0 0 1px rgba(255,255,255,${0.7 * lift})`),
                    pointerEvents: 'none',
                  }}
                />

                {/* fascio sul perimetro: rettangolo arrotondato SVG, arco che viaggia con pathLength=1.
                    Giro 1 (veloce, luminoso) poi giro 2 (lento, più debole). */}
                {(beam1On || beam2On) && lift > 0.4 ? (
                  <svg
                    width={bw}
                    height={bh}
                    viewBox={`0 0 ${bw} ${bh}`}
                    style={{
                      position: 'absolute', left: -3, top: -3, overflow: 'visible',
                      pointerEvents: 'none',
                      opacity: beam1On ? 1 : 0.62,
                      filter: paint(`drop-shadow(0 0 6px ${AMBER}) drop-shadow(0 0 18px rgba(255,240,210,0.55))`),
                    }}
                  >
                    {/* bordo ambra (più largo) */}
                    <rect
                      x={2} y={2} width={bw - 4} height={bh - 4} rx={RADIUS} fill="none"
                      stroke={AMBER} strokeWidth={beam1On ? 5 : 3.5} strokeLinecap="round"
                      pathLength={1} strokeDasharray="0.14 1" strokeDashoffset={-(beam1On ? beam1Prog : beam2Prog)}
                    />
                    {/* nucleo bianco caldo (più stretto) */}
                    <rect
                      x={2} y={2} width={bw - 4} height={bh - 4} rx={RADIUS} fill="none"
                      stroke={BEAM_CORE} strokeWidth={beam1On ? 2.5 : 1.75} strokeLinecap="round"
                      pathLength={1} strokeDasharray="0.14 1" strokeDashoffset={-(beam1On ? beam1Prog : beam2Prog)}
                    />
                  </svg>
                ) : null}

                {/* tenue anello ambra che resta, poi svanisce */}
                {beamTrail > 0.01 ? (
                  <div
                    style={{
                      position: 'absolute', inset: -3, borderRadius: RADIUS + 3,
                      border: `1.5px solid ${AMBER}`, opacity: beamTrail,
                      pointerEvents: 'none',
                    }}
                  />
                ) : null}
              </div>
            </div>

            {/* nota sospesa in 3D a SINISTRA della scheda sospesa: grande appunto con grazie
                sollevato dal piano della pagina (translateZ), visto dalla stessa camera
                obliqua; un evidenziatore scorre sotto le parole chiave. */}
            {frame >= 142 && frame <= 212 ? (() => {
              const noteIn = interpolate(frame, [142, 152], [0, 1], {
                extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.2, 0.75, 0.3, 1),
              });
              const noteOut = interpolate(frame, [198, 208], [1, 0], {
                extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
              });
              const noteVis = noteIn * noteOut;
              // leggero ondeggiamento in sintonia con la sospensione della scheda
              const noteZ = 92 + Math.sin(((frame - 142) / 44) * Math.PI * 2) * 3;
              const hl = interpolate(frame, [156, 168], [0, 1], {
                extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.3, 0, 0.2, 1),
              });
              return (
                <div style={{ transformStyle: 'preserve-3d', pointerEvents: 'none' }}>
                  {/* ombra morbida che la nota proietta sulla pagina */}
                  <div
                    style={{
                      position: 'absolute', left: 566, top: 736, width: 210, height: 74,
                      transform: 'translateZ(2px)',
                      background: paint('radial-gradient(ellipse at 50% 50%, rgba(40,30,20,0.3), transparent 70%)'),
                      filter: 'blur(12px)',
                      opacity: 0.55 * noteVis,
                    }}
                  />
                  <div
                    style={{
                      position: 'absolute', left: 556, top: 668, width: 230,
                      ...(!paperStyle ? {background: theme.page, boxShadow: `0 0 0 14px ${theme.page}`, borderRadius: 7} : {}),
                      transform: `translateZ(${noteZ}px) translateY(${(1 - noteIn) * 26}px)`,
                      opacity: noteVis,
                      filter: `blur(${(1 - noteIn) * 4}px)`,
                    }}
                  >
                    <div
                      style={{
                        fontFamily: SERIF, fontSize: noteSize, fontWeight: 600, color: INK,
                        lineHeight: 1.16, letterSpacing: '-0.012em',
                      }}
                    >
                      {noteLine1}
                    </div>
                    <div style={{ position: 'relative', display: 'inline-block' }}>
                      {/* evidenziatore che entra dietro le parole */}
                      <div
                        style={{
                          position: 'absolute', left: -5, top: '12%', bottom: '4%',
                          width: `calc(${hl} * (100% + 10px))`,
                          background: paint('oklch(88% 0.095 85)'),
                          borderRadius: 4,
                        }}
                      />
                      <div
                        style={{
                          position: 'relative',
                          fontFamily: SERIF, fontStyle: paperStyle ? 'italic' : 'normal', fontSize: noteSize, fontWeight: 600,
                          color: INK, lineHeight: 1.16, letterSpacing: '-0.012em',
                        }}
                      >
                        {noteLine2}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })() : null}
          </PageCam>

          {/* riflettore che vaga / si blocca: macchia calda + oscuramento fuori, perché si legga */}
          <AbsoluteFill
            style={{
              background: paint(`radial-gradient(${poolRx}px ${poolRy}px at ${spotX}% ${spotY}%, rgba(255,241,214,0.42), rgba(255,241,214,0.10) 45%, rgba(70,56,38,${vignette * spotOn}) 100%)`),
              pointerEvents: 'none',
              opacity: paperStyle ? spotOn : spotOn * 0.18,
            }}
          />
          {/* tenue rimbalzo che segue della stessa luce */}
          <AbsoluteFill
            style={{
              background: paint(`radial-gradient(300px 220px at ${spotX - 6}% ${spotY + 10}%, rgba(255,246,228,0.18), transparent 70%)`),
              pointerEvents: 'none',
              opacity: paperStyle ? spotOn * 0.7 : 0,
            }}
          />
        </AbsoluteFill>
      ) : null}

      {/* gruppo del marchio: mirino + marchio + occhiello, sparito entro il fotogramma 53 */}
      {brandOpacity > 0 ? (
        <AbsoluteFill style={{ justifyContent: 'center', alignItems: 'center', pointerEvents: 'none', opacity: brandOpacity }}>
          <div
            style={{
              textAlign: 'center',
              transform: `translateY(${groupY}px) scale(${groupScale})`,
              transformOrigin: 'center center',
            }}
          >
            {/* mirino disegnato da una penna ambra invisibile */}
            <svg
              width={64}
              height={64}
              viewBox="0 0 64 64"
              style={{ display: 'block', margin: '0 auto 34px', opacity: crossFade }}
            >
              <line
                x1={32} y1={2} x2={32} y2={62}
                stroke={AMBER} strokeWidth={5} strokeLinecap="round"
                pathLength={100} strokeDasharray={100} strokeDashoffset={vDraw}
              />
              <line
                x1={2} y1={32} x2={62} y2={32}
                stroke={AMBER} strokeWidth={5} strokeLinecap="round"
                pathLength={100} strokeDasharray={100} strokeDashoffset={hDraw}
              />
            </svg>

            {/* marchio: rilievo tipografico lettera per lettera con riflesso ambra sotto */}
            <div
              style={{
                fontFamily: SERIF, fontSize: wordmarkSize, fontWeight: 600, color: INK,
                letterSpacing: '-0.01em', lineHeight: 1, whiteSpace: 'pre',
                display: 'inline-flex', alignItems: 'flex-end',
              }}
            >
              {WORDMARK.split('').map((ch, i) => {
                const delay = 10 + i * (paperStyle ? 3 : 1.5);
                const t = interpolate(frame, [delay, delay + 12], [0, 1], {
                  extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
                  easing: Easing.bezier(0.2, 0.7, 0.25, 1),
                });
                const glintCenter = delay + 12;
                const glint = interpolate(frame, [glintCenter - 4, glintCenter, glintCenter + 4], [0, 1, 0], {
                  extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
                });
                return (
                  <span
                    key={i}
                    style={{
                      position: 'relative',
                      display: 'inline-block',
                      opacity: t,
                      transform: `scale(${1.6 - 0.6 * t})`,
                      transformOrigin: 'center bottom',
                      filter: `blur(${(1 - t) * 6}px)`,
                    }}
                  >
                    {ch === ' ' ? ' ' : ch}
                    <span
                      style={{
                        position: 'absolute',
                        left: '50%',
                        bottom: -6,
                        transform: 'translateX(-50%)',
                        width: `${glint * 100}%`,
                        height: 2,
                        background: AMBER,
                        opacity: glint,
                        borderRadius: 2,
                      }}
                    />
                  </span>
                );
              })}
            </div>

            {/* occhiello a macchina da scrivere a spaziatura fissa + cursore ambra a blocco */}
            <div
              style={{
                fontFamily: MONO, fontSize: kickerSize, letterSpacing: '0.14em', color: INK2,
                marginTop: 30, textTransform: 'uppercase', height: 30,
                display: 'flex', justifyContent: 'center', alignItems: 'center',
              }}
            >
              <span style={{ whiteSpace: 'pre' }}>{KICKER.slice(0, kickChars)}</span>
              <span
                style={{
                  display: 'inline-block',
                  width: 14,
                  height: 24,
                  marginLeft: 4,
                  background: AMBER,
                  opacity: cursorOn ? 0.85 : 0,
                }}
              />
            </div>
          </div>
        </AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};
