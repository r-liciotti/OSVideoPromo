// Tempi visti da dentro una scena con la voce. Ogni scena gira in una <Sequence> (ScenaVoce), quindi
// useCurrentFrame() parte da 0 all'inizio della scena: tutti i valori di useScena() sono fotogrammi LOCALI.
// Le animazioni si agganciano alle parole con w('parola'), mai a numeri nudi: se la voce cambia basta rifare
// timeline.json con strumenti/monta-audio.mjs.
//
// Uso in video/<nome>/src/Video.tsx:
//   import timeline from '../timeline.json';
//   import { ScenaVoce, useScena } from '../../../src/tempi';
//   const Apertura = () => { const { w } = useScena(); … interpolate(f, [w('prodotto'), w('prodotto') + 12], …) };
//   export const Video = () => (<><ScenaVoce timeline={timeline} id="S01"><Apertura /></ScenaVoce> …</>);
// Adattato da src/motore/tempi.tsx di videocorsi: senza avatar e area.
import React, { createContext, useContext } from 'react';
import { Sequence } from 'remotion';
import { creaScena, tempiScena, type Scena, type Timeline } from './tempi-dati.ts';

export { creaScena, norm, tempiScena, type Scena, type ScenaTempi, type Timeline } from './tempi-dati.ts';

const Ctx = createContext<Scena | null>(null);

export const ScenaProvider: React.FC<{ value: Scena; children: React.ReactNode }> = ({ value, children }) => (
  <Ctx.Provider value={value}>{children}</Ctx.Provider>
);

// La scena `id` della timeline: una <Sequence> dal suo fotogramma, lunga quanto lei, con i suoi tempi per useScena().
export const ScenaVoce: React.FC<{ timeline: Timeline; id: string; children: React.ReactNode }> = ({ timeline, id, children }) => {
  const scena = creaScena(tempiScena(timeline, id));
  return (
    <Sequence from={scena.da} durationInFrames={scena.durata}>
      <ScenaProvider value={scena}>{children}</ScenaProvider>
    </Sequence>
  );
};

export const useScena = (): Scena => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useScena() va usato dentro una scena (ScenaVoce)');
  return s;
};
