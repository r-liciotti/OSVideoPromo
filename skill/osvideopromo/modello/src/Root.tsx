// Composizioni di ogni video: «Video» (1920×1080, il video intero con la traccia audio premixata) e «Foglio»
// (fogli di controllo di fotogrammi.mjs). Durata e traccia le decide render.mjs (piano.json, timeline.json).
import React from 'react';
import { AbsoluteFill, Audio, Composition, staticFile } from 'remotion';
import { Foglio, type FoglioProps } from './Foglio';

export const W = 1920;
export const H = 1080;

// durata: fotogrammi del video; fps: sempre 30 (FPS di strumenti/_comune.mjs);
// audio: percorso in public/ della traccia premixata (suoni.mjs), o null se il video è muto.
export type OpzioniVideo = { durata: number; fps: number; audio: string | null };

export const creaRoot = (Video: React.FC, { durata, fps, audio }: OpzioniVideo): React.FC => {
  // il volume è già nel mix: os-engine ignora <Audio volume>
  const Completo: React.FC = () => (
    <AbsoluteFill>
      <Video />
      {audio && <Audio src={staticFile(audio)} />}
    </AbsoluteFill>
  );
  const FoglioVideo: React.FC<FoglioProps> = (props) => <Foglio {...props} Video={Video} />;
  return () => (
    <>
      <Composition id="Video" component={Completo} durationInFrames={Math.max(1, durata)} fps={fps} width={W} height={H} />
      <Composition
        id="Foglio" component={FoglioVideo} durationInFrames={Math.max(1, durata)} fps={fps} width={W} height={540}
        defaultProps={{ frames: [0], etichette: ['f0'] } as FoglioProps}
        calculateMetadata={({ props }) => ({ height: 540 * Math.max(1, Math.ceil(props.frames.length / 2)) })}
      />
    </>
  );
};
