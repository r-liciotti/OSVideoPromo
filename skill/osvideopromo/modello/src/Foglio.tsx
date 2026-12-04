// Foglio di controllo: più istanti del video affiancati in un'unica immagine (2 colonne, metà dimensione).
// Lo usa strumenti/fotogrammi.mjs: è più rapido da rivedere di tante immagini separate.
import React from 'react';
import { AbsoluteFill, Freeze } from 'remotion';

export type FoglioProps = { frames: number[]; etichette: string[] };

export const Foglio: React.FC<FoglioProps & { Video: React.FC }> = ({ frames, etichette, Video }) => (
  <AbsoluteFill style={{ background: '#1d1d1f', display: 'flex', flexDirection: 'row', flexWrap: 'wrap', alignContent: 'flex-start' }}>
    {frames.map((fr, i) => (
      <div key={i} style={{ position: 'relative', width: 960, height: 540, overflow: 'hidden', outline: '1px solid #000' }}>
        <div style={{ position: 'absolute', width: 1920, height: 1080, transform: 'scale(0.5)', transformOrigin: '0 0' }}>
          <Freeze frame={fr}><Video /></Freeze>
        </div>
        <div style={{ position: 'absolute', right: 8, bottom: 8, padding: '4px 10px', borderRadius: 6, background: 'rgba(0,0,0,0.72)', color: '#fff', fontFamily: 'Menlo, monospace', fontSize: 18 }}>
          {etichette[i] ?? `f${fr}`}
        </div>
      </div>
    ))}
  </AbsoluteFill>
);
