// Ingresso di prova per lib-compila.test.mjs: la composizione ProvaLib usa ogni componente di src/lib.
// public/ (dato dal test) contiene pagina.png (schermata) e clip.mp4 (filmato breve).
import React from 'react';
import { AbsoluteFill, Composition, registerRoot } from 'remotion';
import { Caption } from '../../../skill/osvideopromo/modello/src/lib/Caption';
import { ClipCard } from '../../../skill/osvideopromo/modello/src/lib/ClipCard';
import { DigitRoll } from '../../../skill/osvideopromo/modello/src/lib/DigitRoll';
import { FlashCut } from '../../../skill/osvideopromo/modello/src/lib/FlashCut';
import { PageCam } from '../../../skill/osvideopromo/modello/src/lib/PageCam';
import { VerticalTicker } from '../../../skill/osvideopromo/modello/src/lib/VerticalTicker';
import { mulberry32 } from '../../../skill/osvideopromo/modello/src/lib/helpers/rand';
import { dampedSettle, lagged, velocityAt } from '../../../skill/osvideopromo/modello/src/lib/helpers/motion';
import { handheld } from '../../../skill/osvideopromo/modello/src/lib/helpers/shake';

const COLORI = ['#4f8cff', '#ff9f4f', '#4fd1a5', '#c44fff'];

const Scheda: React.FC<{ i: number }> = ({ i }) => (
  <div style={{ width: 300, height: 160, borderRadius: 16, background: COLORI[i % COLORI.length], color: '#fff', fontSize: 40, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    {i}
  </div>
);

const ProvaLib: React.FC = () => {
  const caso = mulberry32(7);
  const pos = (f: number) => ({ x: f * 2, y: f });
  const v = velocityAt(pos, 30);
  const [hx] = handheld(30);
  const x = lagged((f) => pos(f).x, 30, 4) + dampedSettle(12, 0.1, 0.15) + hx + v.speed * 0 + caso() * 0;
  return (
    <AbsoluteFill style={{ background: '#111' }}>
      {/* sfondo: la pagina con camera 2.5D (con chiave 3D) */}
      <PageCam
        src="pagina.png" pageH={1080}
        keys={[{ frame: 0, cx: 960, cy: 540, zoom: 1, rotX: 8 }, { frame: 60, cx: 800, cy: 500, zoom: 1.3, rotX: 8 }]}
        dof={{ focusY: 400, strength: 6 }}
      />
      <div style={{ position: 'absolute', left: 60, top: 60, width: 640, height: 400 }}>
        <VerticalTicker
          columns={[
            { items: [0, 1, 2].map((i) => <Scheda key={i} i={i} />), durationInSeconds: 2, direction: -1 },
            { items: [3, 4, 5].map((i) => <Scheda key={i} i={i} />), durationInSeconds: 2, direction: 1 },
          ]}
          columnWidth={300} maskHeight={80}
        />
      </div>
      <div style={{ position: 'absolute', right: 80, top: 80 }}>
        <ClipCard src="clip.mp4" caption="clip di prova" size={320} loopDurationInFrames={20} loopCrossfadeInFrames={5} durationInFrames={90} />
      </div>
      <div style={{ position: 'absolute', left: 700, top: 700, transform: `translateX(${x * 0}px)` }}>
        <DigitRoll value="1.234" delay={5} fontSize={90} color="#fff" />
      </div>
      <Caption text="Didascalia di prova" duration={90} />
      <FlashCut duration={10} />
    </AbsoluteFill>
  );
};

registerRoot(() => <Composition id="ProvaLib" component={ProvaLib} durationInFrames={90} fps={30} width={1920} height={1080} />);
