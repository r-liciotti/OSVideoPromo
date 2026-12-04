// Derivato da video-shotcraft (vedi NOTICE).
import { useVisualTheme, themePaint, themeAsset, sceneDefaults } from '../../themes/visual-theme';
import { AbsoluteFill, Img, interpolate, useCurrentFrame, Easing } from 'remotion';
import { PageCam, CamKey } from './PageCam';
import { AIFL_SHOTS } from '../Main';
import layout from '../live-layout.json';
import { DigitRoll } from '../DigitRoll';

const cards = layout.papers.cards;
const PAGE_H = layout.papers.pageH;


/** Valori predefiniti (testo e colori del contatore sullo schermo), modificabili come props. */
export const SCENE_PAPERS_DEFAULTS = {
  title: 'Paper Radar',
  subtitle: 'Of 31 Fetched Today',
  counterSize: 96,
  amber: '#955905',  // oklch(52% 0.115 65)
  muted: '#65635f',  // oklch(50% 0.006 82)
};
type ScenePapersProps = Partial<typeof SCENE_PAPERS_DEFAULTS>;

// file paperN.png, uno per scheda
const FILES = ['paper1.png', 'paper2.png', 'paper3.png', 'paper4.png', 'paper5.png'];

// ogni scheda entra al suo segnale, sfalsata di 12 fotogrammi, in dur=22 con un'andatura che sorpassa e torna
const CUES = [18, 30, 42, 54, 66];
const DUR = 22;
const FLY_EASE = Easing.bezier(0.45, 0.05, 0.25, 1.12);
// leggera inclinazione alternata all'ingresso
const TILTS = [2, -2, 2, -2, 2];

// la camera mostra prima l'intestazione, poi segue la pila che cresce verso il basso
const CAM_KEYS: CamKey[] = [
  { frame: 0, cx: 960, cy: 270, zoom: 1.35 },
  { frame: 30, cx: 960, cy: 330, zoom: 1.15 },
  { frame: 36, cx: 960, cy: 520, zoom: 1.02 },
  { frame: 74, cx: 960, cy: 820, zoom: 0.95 },
  { frame: 100, cx: 960, cy: 860, zoom: 0.9 }, // si ferma ≤105
];

/** Radar degli articoli: le schede quotidiane si impilano al loro posto una alla volta (il motivo della
 * pila in lista); ogni atterraggio preme in giù la pila già ferma, che rimbalza, con una evidenziazione ambra
 * che scorre sul nome del progetto collegato e un contatore sullo schermo. */
export const ScenePapers: React.FC<ScenePapersProps> = (props) => {
  const theme = useVisualTheme();
  const paperStyle = theme.id === 'ink-press';
  const paint = (css: string) => themePaint(theme, css);
  const asset = (src: string) => themeAsset(theme, src);
  const MONO = (paperStyle ? 'ui-monospace, SFMono-Regular, Menlo, monospace' : theme.font);
  const { title, subtitle, counterSize, amber: AMBER, muted } = { ...sceneDefaults(theme, 'chart', SCENE_PAPERS_DEFAULTS), ...props };
  const frame = useCurrentFrame();

  // quante schede sono già atterrate (t arrivato a 1): guida il contatore
  const landedCount = CUES.filter((c) => frame >= c + DUR).length;

  // quando entra una scheda *successiva*, la pila già ferma viene premuta in giù di 6px
  // e poi torna su in circa 8 fotogrammi. Si calcola la pressione cumulata delle schede ferme.
  const stackPress = (settledIndex: number) => {
    let press = 0;
    for (let j = settledIndex + 1; j < CUES.length; j++) {
      const cue = CUES[j];
      // impulso di pressione centrato poco dopo l'inizio dell'arrivo della scheda successiva
      const p = interpolate(
        frame,
        [cue, cue + 4, cue + 8],
        [0, 6, 0],
        { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' },
      );
      press = Math.max(press, p);
    }
    return press;
  };

  // riflesso che scorre sulla pagina quando tutto è atterrato (~fotogramma 96)
  const glazeX = interpolate(frame, [82, 96], [-700, 2600], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.45, 0, 0.35, 1),
  });
  const glazeVis = interpolate(frame, [81, 86, 92, 95], [0, 1, 1, 0], {
    extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
  });

  return (
    <>
      <PageCam src="textures/live/papers-full.png" pageH={PAGE_H} keys={CAM_KEYS} ease={Easing.bezier(0.33, 0, 0.15, 1)}>
        {/* copre le schede stampate nella pagina di base, così i posti vuoti si riempiono impilandosi.
            La texture di base mostra già le schede: sopra le loro posizioni si mettono toppe di carta
            opache, così il volo si legge come "impilare". */}
        {cards.map((c, i) => (
          <div
            key={`slot-${i}`}
            style={{
              position: 'absolute',
              left: c.x - 12,
              top: c.y - 10,
              width: c.w + 24,
              height: c.h + 20,
              background: paint('#faf7f2'),
              opacity: frame >= CUES[i] + DUR - 2 ? 0 : 1,
            }}
          />
        ))}

        {cards.map((c, i) => {
          const cue = CUES[i];
          const t = interpolate(frame, [cue, cue + DUR], [0, 1], {
            extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: FLY_EASE,
          });
          if (t <= 0) return null;
          const settled = t >= 0.999;
          const dy = 600 * (1 - t) + (settled ? stackPress(i) : 0);
          const rot = TILTS[i] * (1 - t);
          const scale = 1.06 - 0.06 * t;
          const shadow = settled
            ? paint('0 2px 8px rgba(60,45,30,.10)')
            : paint(`0 32px 64px rgba(60,45,30,${0.22 * (1 - t) + 0.06})`);

          // evidenziazione ambra sul nome del progetto collegato, 6 fotogrammi dopo l'atterraggio.
          // relativa alla scheda: x ~20px dentro, y ~72% dell'altezza della scheda, larga ~40%.
          // parte proprio all'atterraggio; l'ultima scheda ha solo ~12f prima del taglio,
          // quindi crescita+dissolvenza sono compresse (7f di crescita + 5f di dissolvenza).
          const hlStart = cue + DUR;
          const hlGrow = interpolate(frame, [hlStart, hlStart + 7], [0, 1], {
            extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.3, 0, 0.2, 1),
          });
          const hlFade = interpolate(frame, [hlStart + 7, hlStart + 12], [1, 0], {
            extrapolateLeft: 'clamp', extrapolateRight: 'clamp',
          });

          return (
            <div
              key={FILES[i]}
              style={{
                position: 'absolute',
                left: c.x,
                top: c.y,
                width: c.w,
                height: c.h,
                transform: `translateY(${dy}px) rotate(${rot}deg) scale(${scale})`,
                transformOrigin: 'center center',
                boxShadow: shadow,
                borderRadius: 12,
              }}
            >
              <Img
                src={asset(`textures/live/${FILES[i]}`)}
                style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block' }}
              />
              {/* evidenziazione ambra che scorre sul nome del progetto collegato */}
              {hlGrow > 0 && hlFade > 0 ? (
                <div
                  style={{
                    position: 'absolute',
                    left: 20,
                    top: c.h * 0.72,
                    width: `${hlGrow * 40}%`,
                    height: 30,
                    background: paint('oklch(97% 0.028 85)'),
                    opacity: 0.6 * hlFade,
                    borderRight: `2px solid ${AMBER}`,
                    pointerEvents: 'none',
                  }}
                />
              ) : null}
            </div>
          );
        })}

        {/* riflesso che scorre sulla pagina alla fine */}
        <div
          style={{
            position: 'absolute',
            top: 40,
            height: PAGE_H - 80,
            left: glazeX,
            width: 420,
            transform: 'rotate(14deg)',
            opacity: paperStyle ? glazeVis * 0.5 : 0,
            mixBlendMode: 'overlay',
            background:
              paint('linear-gradient(90deg, transparent, rgba(255,240,214,0.9) 45%, rgba(255,240,214,0.9) 55%, transparent)'),
            pointerEvents: 'none',
          }}
        />
      </PageCam>

      {/* contatore sullo schermo, in alto a destra */}
      <div style={{ position: 'absolute', top: 70, right: 96, textAlign: 'right', pointerEvents: 'none', ...(!paperStyle ? {width: 310} : {}) }}>
        <div style={{ fontFamily: MONO, fontSize: paperStyle ? 24 : 44, letterSpacing: '0.16em', color: muted, textTransform: 'uppercase' }}>
          {title}
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
          <DigitRoll key={landedCount} value={String(landedCount)} fontSize={counterSize} color={AMBER} />
        </div>
        <div style={{ fontFamily: MONO, fontSize: paperStyle ? 20 : 44, letterSpacing: '0.12em', color: muted, marginTop: 4, textTransform: 'uppercase' }}>
          {subtitle}
        </div>
      </div>
    </>
  );
};
