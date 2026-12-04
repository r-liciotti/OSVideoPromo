// Derivato da video-shotcraft (vedi NOTICE).
import { useVisualTheme, themePaint, themeAsset, sceneDefaults } from '../../themes/visual-theme';
import React from 'react';
import { interpolate, useCurrentFrame, Easing } from 'remotion';
import { PageCam, CamKey } from './PageCam';
import layout from '../live-layout.json';

const DETAIL_H = layout.detail.pageH;
const rows = layout.detail.rows;

// l'inquadratura del volo finisce con il clic sulla scheda nano-lab; questa si apre
// direttamente sulla sua pagina di dettaglio (il lampo FlashCut copre il taglio).
const DETAIL_CAM: CamKey[] = [
  { frame: 0, cx: 960, cy: 300, zoom: 1.1 },
  { frame: 75, cx: 960, cy: 760, zoom: 1.0 }, // 75 ≤ durata 100
];

const FLY_EASE = Easing.bezier(0.3, 0, 0.25, 1);

/** Valori predefiniti, modificabili come props. */
export const SCENE_DETAIL_DEFAULTS = {
  accent: '#ae6700', // oklch(58% 0.13 65): colore della cucitura d'incastro
};
type SceneDetailProps = Partial<typeof SCENE_DETAIL_DEFAULTS>;

/** Si apre sulla pagina di dettaglio di nano-lab, poi scende mentre le righe delle domande di
 * ricerca arrivano dall'alto e si incastrano nei loro posti. */
export const SceneDetail: React.FC<SceneDetailProps> = (props) => {
  const theme = useVisualTheme();
  const paperStyle = theme.id === 'ink-press';
  const paint = (css: string) => themePaint(theme, css);
  const asset = (src: string) => themeAsset(theme, src);
  const detailSrc = asset('textures/live/detail-full.png');
  const { accent } = { ...sceneDefaults(theme, 'macro', SCENE_DETAIL_DEFAULTS), ...props };
  const frame = useCurrentFrame();
  const df = frame;

  return (
    <PageCam src="textures/live/detail-full.png" pageH={DETAIL_H} keys={DETAIL_CAM} ease={Easing.bezier(0.33, 0, 0.15, 1)}>
      {/* le righe delle domande di ricerca arrivano dall'alto e si incastrano nei loro posti.
          Tabella dei tempi 12+i*9: l'ultima riga atterra a 12+36+12=60, la cucitura ambra finisce a 68 ≤ 70. */}
      {rows.map((r, i) => {
        const cue = 12 + i * 9;
        const land = cue + 12;

        // toppa di carta sul posto vuoto (sotto la riga in volo), sparisce 2f dopo l'atterraggio
        const patchOpacity = interpolate(df, [land, land + 2], [1, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
        });
        const patch =
          patchOpacity > 0 ? (
            <div
              key={`patch-${i}`}
              style={{
                position: 'absolute',
                left: r.x - 8,
                top: r.y - 4,
                width: r.w + 24,
                height: r.h + 8,
                background: paperStyle ? '#fdfcfa' : theme.surface,
                opacity: patchOpacity,
                zIndex: 1,
                pointerEvents: 'none',
              }}
            />
          ) : null;

        // riga in volo: ritaglio della texture della riga, che scende dall'alto.
        // Si toglie a incastro completato (rimbalzo della pressione finito): sotto si vede la texture.
        let flyer: React.ReactNode = null;
        if (df >= cue && df < cue + 16) {
          const p = interpolate(df, [cue, cue + 12], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: FLY_EASE,
          });
          const appear = interpolate(df, [cue, cue + 3], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          // 1.06 -> 0.995 durante il volo, poi rimbalzo della pressione fino a 1
          const scale =
            df < land
              ? 1.06 - 0.065 * p
              : interpolate(df, [land, land + 4], [0.995, 1], {
                  extrapolateLeft: 'clamp',
                  extrapolateRight: 'clamp',
                  easing: Easing.out(Easing.quad),
                });
          const air = 1 - p; // ombra e inclinazione si attenuano con l'avanzare del volo
          flyer = (
            <div
              key={`row-${i}`}
              style={{
                position: 'absolute',
                left: r.x,
                top: r.y,
                width: r.w,
                height: r.h,
                borderRadius: 8,
                backgroundColor: paint('#fff'),
                backgroundImage: `url(${detailSrc})`,
                backgroundSize: `1920px ${DETAIL_H}px`,
                backgroundPosition: `-${r.x}px -${r.y}px`,
                opacity: appear,
                transform: `perspective(900px) translateY(${-120 * air}px) rotateX(${16 * air}deg) scale(${scale})`,
                boxShadow: paint(`0 ${30 * air}px ${60 * air}px rgba(30,25,18,${0.22 * air}), 0 ${8 * air}px ${16 * air}px rgba(30,25,18,${0.12 * air})`),
                zIndex: 3,
                pointerEvents: 'none',
              }}
            />
          );
        }

        // lampo d'incastro: cucitura ambra di 2px sul bordo inferiore della riga, che si allarga dal
        // centro all'atterraggio e poi svanisce
        let seam: React.ReactNode = null;
        if (df >= land && df < land + 8) {
          const spread = interpolate(df, [land, land + 5], [0, 1], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
            easing: Easing.out(Easing.cubic),
          });
          const seamOpacity = interpolate(df, [land, land + 2, land + 8], [1, 1, 0], {
            extrapolateLeft: 'clamp',
            extrapolateRight: 'clamp',
          });
          const seamW = r.w * spread;
          seam = (
            <div
              key={`seam-${i}`}
              style={{
                position: 'absolute',
                left: r.x + (r.w - seamW) / 2,
                top: r.y + r.h - 2,
                width: seamW,
                height: 2,
                background: accent,
                boxShadow: paint('0 0 6px rgba(180,120,50,0.35)'),
                opacity: seamOpacity,
                zIndex: 4,
                pointerEvents: 'none',
              }}
            />
          );
        }

        return (
          <React.Fragment key={i}>
            {patch}
            {flyer}
            {seam}
          </React.Fragment>
        );
      })}
    </PageCam>
  );
};
