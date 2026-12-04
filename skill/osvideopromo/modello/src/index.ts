// Ingresso comune dei video. render.mjs e fotogrammi.mjs scrivono per ogni video un piccolo file d'ingresso
// (video/<nome>/out/ingresso.ts, generato) che importa il componente del video (video/<nome>/src/Video.tsx,
// `export const Video`) e chiama registraVideo con la durata e la traccia audio.
import type React from 'react';
import { registerRoot } from 'remotion';
import { creaRoot, type OpzioniVideo } from './Root';

export type { OpzioniVideo } from './Root';

export const registraVideo = (Video: React.FC, opzioni: OpzioniVideo) => registerRoot(creaRoot(Video, opzioni));
