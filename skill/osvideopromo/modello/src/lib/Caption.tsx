// Derivato da video-shotcraft (vedi NOTICE).
import { interpolate, useCurrentFrame } from 'remotion';

const MONO = 'ui-monospace, SFMono-Regular, Menlo, monospace';
const AMBER = 'oklch(52% 0.115 65)';

/** Didascalia a schermo: una barra di informazioni in carattere a spaziatura fissa in fondo
 * all'inquadratura, preceduta da un piccolo quadrato ambra. Entra con dissolvenza e salita in
 * 8 fotogrammi ed esce con dissolvenza negli ultimi 8 della sua finestra.
 *
 * Attenzione: 22px è lo stile «barra di informazioni» (lettere maiuscole molto spaziate per
 * compensare), sotto la soglia di leggibilità dei sottotitoli (≥56px). Se la didascalia è il
 * sottotitolo principale della narrazione, va portata a 56–60px o sostituita con un componente di
 * sottotitoli grandi; usare i 22px è accettabile solo come scelta consapevole, annotata nelle
 * note del progetto. */
export const Caption: React.FC<{ text: string; duration: number; bottom?: number }> = ({
  text,
  duration,
  bottom = 72,
}) => {
  const frame = useCurrentFrame();
  const inT = interpolate(frame, [0, 8], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const outT = interpolate(frame, [duration - 8, duration], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <div
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        bottom,
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'baseline',
        gap: 14,
        fontFamily: MONO,
        fontSize: 22,
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
        color: 'oklch(45% 0.006 82)',
        opacity: inT * outT,
        transform: `translateY(${(1 - inT) * 8}px)`,
        pointerEvents: 'none',
      }}
    >
      <span style={{ width: 6, height: 6, background: AMBER, display: 'inline-block' }} />
      <span>{text}</span>
    </div>
  );
};
