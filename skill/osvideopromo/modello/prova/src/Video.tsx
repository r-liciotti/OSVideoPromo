// Video di prova (3 secondi): lo rende `node strumenti/render.mjs prova` nella verifica di prepara.mjs.
// Solo API di os-engine, niente font né file esterni: se questo non esce, il motore non funziona sul PC.
import React from 'react';
import { AbsoluteFill, Easing, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';

export const Video: React.FC = () => {
  const f = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const entra = interpolate(f, [0, 20], [0, 1], { extrapolateRight: 'clamp', easing: Easing.out(Easing.cubic) });
  const barra = interpolate(f, [0, durationInFrames - 1], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ background: 'linear-gradient(135deg, #10131a, #1f2a44)', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ opacity: entra, transform: `translateY(${(1 - entra) * 40}px)`, color: '#fff', fontFamily: 'Helvetica, Arial, sans-serif', fontSize: 120, fontWeight: 700, letterSpacing: -2 }}>
        OSVideoPromo
      </div>
      <div style={{ position: 'absolute', left: 0, bottom: 0, height: 12, width: `${barra * 100}%`, background: '#4f8cff' }} />
    </AbsoluteFill>
  );
};
