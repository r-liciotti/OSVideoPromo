// Derivato da video-shotcraft (vedi NOTICE).
import { useVisualTheme, themePaint, sceneDefaults } from '../../themes/visual-theme';
import { interpolate, useCurrentFrame, Easing } from 'remotion';
import { PageCam, CamKey } from './PageCam';
import layout from '../live-layout.json';

type Block = { x: number; y: number; w: number; h: number; tag: string };
const blocks = layout.wbr.blocks as Block[];
const leftRail = layout.wbr.leftRail;
const rightRail = layout.wbr.rightRail;
const PAGE_H = layout.wbr.pageH;


// primo piano sul titolo dell'editor → si allarga dolcemente sulla pagina intera (entrambe le colonne in campo)
// → piccola pausa di respiro.
const CAM_KEYS: CamKey[] = [
  { frame: 0, cx: 920, cy: 280, zoom: 1.25 },
  { frame: 22, cx: 920, cy: 310, zoom: 1.21 }, // spinta lenta mentre il titolo si scrive
  { frame: 64, cx: 960, cy: 540, zoom: 0.997 }, // pagina intera, colonne del tutto in campo
  { frame: 78, cx: 960, cy: 540, zoom: 1.003 }, // micro-respiro
  { frame: 102, cx: 960, cy: 540, zoom: 0.995 }, // espirazione: pausa di lettura sulla pagina intera
];

const REVEAL_EASE = Easing.bezier(0.4, 0, 0.6, 1);

// 20 blocchi di contenuto, uno alla volta, sforerebbero i 70 fotogrammi della rivelazione, quindi
// i blocchi si rivelano a due a due: la coppia g parte a 6 + g*3.5, 8 fotogrammi ciascuna
// (l'ultima coppia finisce a ~49, ben prima che la pagina intera si fermi al fotogramma 64).
const cueFor = (i: number) => 6 + Math.floor(i / 2) * 3.5;
const WIPE = 8;

// ---- le settimane passate si impilano nella colonna di sinistra: la texture catturata ha solo
// la voce W28 in corso, quindi W27…W22 scendono dall'alto una dopo l'altra (pila in lista, lo stesso
// vocabolario dell'inquadratura degli articoli) e atterrano sotto di essa. ----
/** Una settimana passata per riga: `settimana|data|titolo` */
const PAST_WEEKS_DSL = [
  '2026 · settimana 27|3 lug|2026-W27 · Foundation Lab Weekly',
  '2026 · settimana 26|26 giu|2026-W26 · Foundation Lab Weekly',
  '2026 · settimana 25|19 giu|2026-W25 · Foundation Lab Weekly',
  '2026 · settimana 24|12 giu|2026-W24 · Foundation Lab Weekly',
  '2026 · settimana 23|5 giu|2026-W23 · Foundation Lab Weekly',
  '2026 · settimana 22|29 mag|2026-W22 · Foundation Lab Weekly',
].join('\n');
const parsePastWeeks = (dsl: string) =>
  dsl
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const [week = '', date = '', title = ''] = l.split('|').map((s) => s.trim());
      return { week, date, title };
    });

/** Valori predefiniti (occhiello, elenco delle settimane passate, colori), modificabili come props. */
export const SCENE_WBR_DEFAULTS = {
  kicker: 'Weekly Brief · 2026-W28',
  kickerSize: 24,
  pastWeeks: PAST_WEEKS_DSL,
  amber: '#955905',  // oklch(52% 0.115 65)
  muted: '#65635f',  // oklch(50% 0.006 82)
};
type SceneWbrProps = Partial<typeof SCENE_WBR_DEFAULTS>;
const WEEK_Y0 = 228; // subito sotto la voce W28 già presente nella texture
const WEEK_H = 56;
const WEEK_CUE = (i: number) => 58 + i * 5; // dopo che la colonna di sinistra è entrata (46–56)
const WEEK_DROP = Easing.bezier(0.2, 1.15, 0.3, 1); // discesa con un leggero rimbalzo

// le intestazioni con i nomi dei membri (tag=h2) ricevono la velatura ambra da @-menzione; l'intestazione
// fissata del riepilogo "Jackie's Download" (il primo h2) non è il nome di un membro.
const memberH2 = new Set<number>();
{
  let seenH2 = 0;
  blocks.forEach((b, i) => {
    if (b.tag === 'h2' && seenH2++ > 0) memberH2.add(i);
  });
}

/** Rapporto settimanale: il rapporto intero viene "scritto" blocco per blocco (una maschera di carta scorre
 * da sinistra a destra dietro un cursore ambra), i nomi dei membri ricevono una velatura ambra da @-menzione,
 * poi l'elenco delle settimane (a sinistra) e la colonna dei commenti (a destra) entrano in scena: la pagina
 * intera, colonne comprese, si assesta nell'inquadratura. */
export const SceneWbr: React.FC<SceneWbrProps> = (props) => {
  const theme = useVisualTheme();
  const paperStyle = theme.id === 'ink-press';
  const paint = (css: string) => themePaint(theme, css);
  const MONO = (paperStyle ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : theme.font);
  const PAPER = paint('#fdfcfa');
  const AMBER_WASH = paperStyle ? 'oklch(95% 0.05 85)' : paint('rgba(180,120,50,0.10)');
  const SANS = (paperStyle ? 'ui-sans-serif, system-ui, -apple-system, sans-serif' : theme.font);
  const { kicker, kickerSize, pastWeeks, amber: AMBER, muted } = { ...sceneDefaults(theme, 'wbr', SCENE_WBR_DEFAULTS), ...props };
  const PAST_WEEKS = parsePastWeeks(pastWeeks);
  const frame = useCurrentFrame();

  // l'occhiello sullo schermo entra impresso
  const kick = interpolate(frame, [8, 16], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // il cursore segue solo il blocco più recente ancora in scrittura
  let caretIdx = -1;
  blocks.forEach((_, i) => {
    if (frame >= cueFor(i) && frame <= cueFor(i) + WIPE + 2) caretIdx = i;
  });

  return (
    <>
      <PageCam src="textures/live/wbr-full.png" pageH={PAGE_H} keys={CAM_KEYS} ease={Easing.bezier(0.33, 0, 0.15, 1)}>
        {blocks.map((p, i) => {
          const cue = cueFor(i);
          // la copertura di carta scorre via da sinistra a destra (ancorata a destra, larghezza 100%→0)
          const coverT = interpolate(frame, [cue, cue + WIPE], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: REVEAL_EASE,
          });
          // i riquadri li escludono il loro pallino ::marker (disegnato ~22px a sinistra del testo),
          // quindi le coperture degli elenchi si allungano a sinistra per nascondere il pallino fino al passaggio.
          const bx = p.tag === 'li' ? p.x - 28 : p.x - 4;
          const by = p.y - 3;
          const bw = p.w + (p.tag === 'li' ? 34 : 10);
          const bh = p.h + 6;

          // il cursore cavalca il fronte della rivelazione (bordo sinistro della copertura)
          const caretX = bx + bw * (1 - coverT);
          const caretH = Math.min(20, p.h - 2);

          // velatura da @-menzione sul nome del membro, 4 fotogrammi dopo la fine del passaggio,
          // larga quanto il testo reale dell'intestazione
          const nameCue = cue + WIPE + 4;
          const nameGrow = memberH2.has(i)
            ? interpolate(frame, [nameCue, nameCue + 8], [0, 1], {
                extrapolateLeft: 'clamp',
                extrapolateRight: 'clamp',
                easing: Easing.bezier(0.3, 0, 0.2, 1),
              })
            : 0;

          return (
            <div key={i}>
              {/* velatura da @-menzione sul nome del membro (sotto la copertura) */}
              {nameGrow > 0 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: p.x - 3,
                    top: p.y - 1,
                    width: (p.w + 8) * nameGrow,
                    height: p.h + 2,
                    background: AMBER_WASH,
                    opacity: 0.7,
                    borderRadius: 3,
                    pointerEvents: 'none',
                  }}
                />
              ) : null}

              {/* copertura di carta che scorre via e rivela il testo "scritto" */}
              {coverT > 0 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: bx,
                    top: by,
                    width: bw,
                    height: bh,
                    overflow: 'hidden',
                    pointerEvents: 'none',
                  }}
                >
                  <div
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: 0,
                      bottom: 0,
                      width: `${coverT * 100}%`,
                      background: PAPER,
                    }}
                  />
                </div>
              ) : null}

              {/* cursore ambra sul fronte di scrittura: solo il blocco più recente */}
              {i === caretIdx ? (
                <div
                  style={{
                    position: 'absolute',
                    left: caretX,
                    top: p.y + (p.h - caretH) / 2,
                    width: 2,
                    height: caretH,
                    background: AMBER,
                    opacity:
                      coverT > 0
                        ? 1
                        : interpolate(frame, [cue + WIPE, cue + WIPE + 2], [1, 0], {
                            extrapolateLeft: 'clamp',
                            extrapolateRight: 'clamp',
                          }),
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
            </div>
          );
        })}

        {/* ingresso delle colonne laterali: ogni colonna sta sotto una toppa di carta, poi entra dall'alto in
            basso mentre il suo bordo interno si accende d'ambra e svanisce. */}
        {[
          { rail: leftRail, cue: 46, inner: 'right' as const },
          { rail: rightRail, cue: 54, inner: 'left' as const },
        ].map(({ rail, cue, inner }, i) => {
          const t = interpolate(frame, [cue, cue + 10], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.bezier(0.3, 0, 0.2, 1),
          });
          const lineFade = interpolate(frame, [cue + 10, cue + 24], [1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          return (
            <div key={`rail${i}`}>
              {/* toppa di carta che si restringe verso il basso = colonna rivelata dall'alto in basso */}
              {t < 1 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: rail.x,
                    top: rail.y + rail.h * t,
                    width: rail.w,
                    height: rail.h * (1 - t),
                    background: PAPER,
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
              {/* linea ambra sul bordo interno: cresce con il passaggio, poi svanisce */}
              {frame >= cue && lineFade > 0 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: inner === 'right' ? rail.x + rail.w - 1.5 : rail.x,
                    top: rail.y,
                    width: 1.5,
                    height: rail.h * t,
                    background: AMBER,
                    opacity: lineFade,
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
            </div>
          );
        })}
        {/* le settimane passate scendono dall'alto nella colonna di sinistra, impilandosi in ordine */}
        {PAST_WEEKS.map((w, i) => {
          const cue = WEEK_CUE(i);
          if (frame < cue) return null;
          const t = interpolate(frame, [cue, cue + 8], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: WEEK_DROP,
          });
          const appear = interpolate(frame, [cue, cue + 3], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const air = Math.max(0, 1 - t);
          return (
            <div
              key={w.week}
              style={{
                position: 'absolute',
                left: 4,
                top: WEEK_Y0 + i * WEEK_H,
                width: leftRail.w - 8,
                height: WEEK_H,
                transform: `translateY(${-44 * air}px)`,
                opacity: appear,
                boxShadow: air > 0.02 ? paint(`0 ${10 * air}px ${20 * air}px rgba(30,25,18,${0.16 * air})`) : 'none',
                background: PAPER,
                borderBottom: paint('1px solid rgba(31,41,55,0.07)'),
                padding: '8px 10px 0',
                boxSizing: 'border-box',
                fontFamily: SANS,
                pointerEvents: 'none',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
                <span style={{ fontSize: 13, fontWeight: 500, color: paint('#1f2937') }}>{w.week}</span>
                <span style={{ fontSize: 10, color: paint('#9ca3af') }}>{w.date}</span>
              </div>
              <div style={{ marginTop: 2, fontSize: 11, color: paint('#6b7280'), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {w.title}
              </div>
            </div>
          );
        })}
      </PageCam>

      {/* occhiello sullo schermo, in alto a destra */}
      <div
        style={{
          position: 'absolute',
          top: paperStyle ? 16 : 72, // per i temi modificabili si usa la fascia vuota dell'intestazione del rapporto
          right: paperStyle ? 96 : 320, // lontano dall'intestazione della colonna dei commenti

          textAlign: 'right',
          fontFamily: MONO,
          fontSize: kickerSize,
          letterSpacing: paperStyle ? '0.14em' : '0.08em',
          color: muted,
          textTransform: 'uppercase',
          opacity: kick,
          pointerEvents: 'none',
        }}
      >
        {kicker}
      </div>
    </>
  );
};
