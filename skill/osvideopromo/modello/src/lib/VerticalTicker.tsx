// Derivato da video-shotcraft (vedi NOTICE).
import React from 'react';
import { AbsoluteFill, useCurrentFrame, useVideoConfig } from 'remotion';

export interface TickerColumn {
  /** Contenuto della colonna: qualunque ReactNode (div con porzioni di schermata, <Img>, schede di testo…) */
  items: React.ReactNode[];
  /** Secondi per un giro completo (una copia degli elementi che scorre per la propria altezza) */
  durationInSeconds: number;
  /** -1 scorre verso l'alto, 1 verso il basso */
  direction: -1 | 1;
}

export interface VerticalTickerProps {
  columns: TickerColumn[];
  /** Colore di sfondo, usato anche dalle sfumature in alto e in basso */
  backgroundColor?: string;
  /** Altezza di ogni sfumatura in px */
  maskHeight?: number;
  /** Inclinazione rotateX dell'intero muro, in gradi */
  tiltDeg?: number;
  /** Distanza di prospettiva CSS in px */
  perspective?: number;
  /** Scala complessiva del muro inclinato (compensa il rimpicciolimento della prospettiva) */
  scale?: number;
  /** Larghezza delle colonne in px */
  columnWidth?: number;
  /** Spazio tra le colonne e tra gli elementi di una colonna, in px */
  gap?: number;
}

/**
 * Muro prospettico a più colonne con scorrimento verticale infinito. Ogni colonna è [...items, ...items]
 * (elenco raddoppiato) e, con il progresso preso a modulo, un translateY da 0 a -50%: quando la prima
 * metà è appena uscita dalla vista si torna a zero e la seconda metà è identica alla prima al pixel,
 * quindi il punto di ripartenza non si vede.
 * La giuntura è invisibile solo se -50% è esattamente il periodo di una copia (altezza del contenuto
 * più n spazi). L'implementazione di origine usava il gap di flex (dopo il raddoppio restano solo 2n-1
 * spazi) e sbagliava di gap/2 px con un saltino; qui ogni elemento ha marginBottom = gap e il
 * contenitore è alto esattamente il doppio del periodo.
 */
export const VerticalTicker: React.FC<VerticalTickerProps> = ({
  columns,
  backgroundColor = '#000',
  maskHeight = 200,
  tiltDeg = 20,
  perspective = 1000,
  scale = 1.2,
  columnWidth = 400,
  gap = 30,
}) => {
  return (
    <AbsoluteFill style={{ backgroundColor, overflow: 'hidden' }}>
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          justifyContent: 'center',
          gap,
          transform: `perspective(${perspective}px) rotateX(${tiltDeg}deg) scale(${scale})`,
          transformOrigin: 'center center',
        }}
      >
        {columns.map((col, idx) => (
          <Column key={idx} {...col} width={columnWidth} gap={gap} />
        ))}
      </div>
      {/* Le sfumature stanno sopra il muro, così le righe entrano ed escono dolcemente */}
      <div
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: maskHeight,
          background: `linear-gradient(to bottom, ${backgroundColor} 0%, transparent 100%)`,
          zIndex: 10,
        }}
      />
      <div
        style={{
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
          height: maskHeight,
          background: `linear-gradient(to top, ${backgroundColor} 0%, transparent 100%)`,
          zIndex: 10,
        }}
      />
    </AbsoluteFill>
  );
};

const Column: React.FC<TickerColumn & { width: number; gap: number }> = ({
  items,
  durationInSeconds,
  direction,
  width,
  gap,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const loopFrames = durationInSeconds * fps;
  const progress = (frame % loopFrames) / loopFrames;
  // su: 0 → -50%; giù: -50% → 0 (si parte già a metà corsa, così il primo fotogramma non ha vuoti)
  const translateY = direction === -1 ? progress * -50 : -50 + progress * 50;

  return (
    <div style={{ width, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          transform: `translateY(${translateY}%)`,
          willChange: 'transform',
        }}
      >
        {[...items, ...items].map((node, i) => (
          <div key={i} style={{ marginBottom: gap }}>
            {node}
          </div>
        ))}
      </div>
    </div>
  );
};
