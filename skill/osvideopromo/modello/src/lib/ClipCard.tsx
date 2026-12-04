// Derivato da video-shotcraft (vedi NOTICE).
import React from 'react';
import {
  OffthreadVideo,
  Sequence,
  interpolate,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';

// ClipCard: avvolge un filmato esterno (mp4) in una «scheda eroe» che le ricette di inquadratura
// pensate per soggetti DOM/SVG (spotlight-hero-card, magician-card-flourish, neon-frame-orbit-drop,
// quad-split-parallel-scenes…) possono pilotare direttamente. Colma il vuoto per cui ogni scheda
// presuppone contenuto DOM generato o schermate di pagina, mai riprese vere.
//
// Provata in un promo consegnato di 39 s (spinta a zoom 1.7 su una clip 512×512; quad-split a 3 con
// didascalie da 32px dopo una verifica di leggibilità: sulle schede piccole captionSize va alzato per
// tenere il testo ≥32px a schermo).
//
// Ciclo con dissolvenza incrociata: OffthreadVideo non ha la proprietà `loop` e si blocca oltre la
// fine del file. Con `loopDurationInFrames` si ottiene un ciclo con dissolvenza senza stacchi: ogni
// passata entra in dissolvenza sopra la coda della precedente. Il passo effettivo è
// `loopDurationInFrames - startFrom` (un taglio `startFrom` accorcia il file riproducibile) e il
// numero di strati deriva dalla durata dell'inquadratura che la contiene, non da quella della
// Composition, così un'inquadratura breve dentro una composizione lunga non crea strati invisibili.
// L'audio degli strati si incrocia con curve di volume complementari, così un ciclo con audio non
// sovrappone due tracce a volume pieno.

const ACCENT = '#4da3ff';

// Ogni strato del ciclo incrocia SIA l'audio SIA l'opacità ai suoi bordi: una dissolvenza in entrata
// 0→1 in `fadeIn` fotogrammi all'inizio dello strato, un corpo stabile, poi una dissolvenza in uscita
// 1→0 in `fadeOut` fotogrammi che finisce a `step`, il fotogramma in cui parte lo strato SUCCESSIVO.
// Gli strati adiacenti si sovrappongono quindi per esattamente `crossfade` fotogrammi e i loro
// inviluppi sono complementari (somma 1): un ciclo con audio non sovrappone mai due tracce a volume
// pieno, e dissolvenza video e incrocio audio restano sincronizzati perché usano lo stesso inviluppo.
const LoopLayer: React.FC<{
  src: string;
  size: number;
  muted: boolean;
  startFrom: number;
  fadeIn: number;
  fadeOut: number;
  step: number;
}> = ({ src, size, muted, startFrom, fadeIn, fadeOut, step }) => {
  const frame = useCurrentFrame();

  // envelope(f): 0 a f=0 (1 se fadeIn=0), 1 per tutto il corpo, 0 a f=step+fadeOut. Gli strati
  // adiacenti distano `step` e ognuno sfuma in `fadeOut` dentro la finestra `fadeIn` del successivo.
  let envelope: number;
  if (frame <= fadeIn) {
    envelope = fadeIn === 0 ? 1 : interpolate(frame, [0, fadeIn], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  } else if (frame <= step) {
    envelope = 1;
  } else {
    envelope = interpolate(frame, [step, step + fadeOut], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  }

  const opacity = Math.max(0, Math.min(1, envelope));
  const volume = muted ? 1 : opacity;

  return (
    <OffthreadVideo
      src={staticFile(src)}
      muted={muted}
      volume={volume}
      startFrom={startFrom}
      style={{
        position: 'absolute',
        inset: 0,
        width: size,
        height: size,
        objectFit: 'cover',
        opacity,
      }}
    />
  );
};

export const ClipCard: React.FC<{
  src: string; // percorso sotto public/
  caption?: string; // barra di didascalia a spaziatura fissa sotto la clip
  size?: number; // lato della scheda (clip quadrate)
  radius?: number;
  muted?: boolean;
  captionSize?: number; // predefinito 17: da alzare sulle schede piccole o lontane per tenere il testo ≥32px a schermo
  startFrom?: number; // taglio: riproduce la clip da questo fotogramma
  style?: React.CSSProperties;
  loopDurationInFrames?: number; // durata riproducibile della clip in fotogrammi della composizione → attiva il ciclo con dissolvenza
  loopCrossfadeInFrames?: number; // predefinito 8
  durationInFrames?: number; // durata dell'inquadratura che contiene la clip: il numero di strati del ciclo deriva da qui,
  // non dalla durata della Composition (un'inquadratura breve in una composizione lunga)
}> = ({
  src,
  caption,
  size = 560,
  radius = 20,
  muted = true,
  startFrom = 0,
  style,
  captionSize = 17,
  loopDurationInFrames,
  loopCrossfadeInFrames = 8,
  durationInFrames,
}) => {
  const { durationInFrames: compDuration } = useVideoConfig();
  const capH = caption ? Math.round(captionSize * 2.6) : 0;

  let video: React.ReactNode;
  // Controllo: un taglio startFrom che raggiunge o supera il file riproducibile (o qualunque passo
  // degenere) NON deve fare il ciclo: si ripiega su una passata singola, così la clip resta visibile
  // e udibile invece di uno strato che sfuma subito a 0. Il passo deve anche essere >= dissolvenza,
  // altrimenti si sovrappongono più di 2 strati e gli inviluppi complementari non sommano più a 1
  // (video e audio oltre il massimo).
  const step = loopDurationInFrames
    ? loopDurationInFrames - startFrom - loopCrossfadeInFrames
    : 0;
  const canLoop =
    !!loopDurationInFrames &&
    loopDurationInFrames > loopCrossfadeInFrames &&
    step >= loopCrossfadeInFrames;
  if (canLoop) {
    const shotFrames = durationInFrames ?? compDuration;
    const n = Math.max(1, Math.ceil(shotFrames / step));
    video = (
      <div style={{ position: 'relative', width: size, height: size }}>
        {Array.from({ length: n }, (_, i) => (
          <Sequence
            key={i}
            from={i * step}
            durationInFrames={loopDurationInFrames}
            layout="none"
          >
            <LoopLayer
              src={src}
              size={size}
              muted={muted}
              startFrom={startFrom}
              fadeIn={i === 0 ? 0 : loopCrossfadeInFrames}
              fadeOut={loopCrossfadeInFrames}
              step={step}
            />
          </Sequence>
        ))}
      </div>
    );
  } else {
    video = (
      <OffthreadVideo
        src={staticFile(src)}
        muted={muted}
        startFrom={startFrom}
        style={{
          width: size,
          height: size,
          objectFit: 'cover',
          display: 'block',
        }}
      />
    );
  }

  return (
    <div
      style={{
        width: size,
        height: size + capH,
        borderRadius: radius,
        background: '#111116',
        border: '1px solid rgba(255,255,255,0.10)',
        boxShadow: '0 24px 80px rgba(0,0,0,0.55)',
        overflow: 'hidden',
        ...style,
      }}
    >
      {video}
      {caption ? (
        <div
          style={{
            height: capH,
            display: 'flex',
            alignItems: 'center',
            padding: '0 18px',
            fontFamily: 'ui-monospace, Menlo, monospace',
            fontSize: captionSize,
            color: 'rgba(255,255,255,0.72)',
            letterSpacing: 0.5,
            borderTop: '1px solid rgba(255,255,255,0.10)',
          }}
        >
          <span style={{ color: ACCENT, marginRight: 10 }}>▸</span>
          {caption}
        </div>
      ) : null}
    </div>
  );
};
