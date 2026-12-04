// Derivato da video-shotcraft (vedi NOTICE).
import { useVisualTheme, themePaint } from '../themes/visual-theme';
import { AbsoluteFill, Sequence } from 'remotion';
import { SceneOpen } from './live/SceneOpen';
import { SceneFlyIn } from './live/SceneFlyIn';
import { SceneDetail } from './live/SceneDetail';
import { ScenePapers } from './live/ScenePapers';
import { SceneWbr } from './live/SceneWbr';
import { PaperTitleCard } from './PaperTitleCard';
import { SceneOutroLive } from './live/SceneOutroLive';
import { FlashCut } from './FlashCut';
import { Caption } from './Caption';

// ~36,2 s a 30 fps: sala di lettura mattutina su carta e inchiostro (10 inquadrature). I due momenti del
// marchio (apertura e chiusura) restano fermi un secondo intero una volta completi.
// In OSVideoPromo il video dura 36 s (piano.json «durata»: 1080 fotogrammi): gli ultimi 5 fotogrammi
// della pausa finale non si vedono.
export const AIFL_SHOTS = {
  morning: { from: 0, duration: 220 },  // 0–7,3 s  marchio ~46f + 30f di pausa + 138f in macro
  card1: { from: 220, duration: 55 },   // 7,3–9,2 s "All your team's research, one place to go."
  table: { from: 275, duration: 190 },  // 9,2–15,5 s mazzo da vicino → distribuzione → scorrimento → ricerca → filtro → clic
  macro: { from: 465, duration: 100 },  // 15,5–18,8 s dettaglio della scheda in macro, le righe compaiono
  card2: { from: 565, duration: 55 },   // 18,8–20,7 s "Paper Radar, tailored for your morning reading."
  chart: { from: 620, duration: 105 },  // 20,7–24,2 s radar degli articoli impilati
  cardWbr: { from: 725, duration: 50 }, // 24,2–25,8 s "Every project, linked to your weekly report."
  wbr: { from: 775, duration: 110 },    // 25,8–29,5 s rapporto settimanale / scrittura a più mani
  card3: { from: 885, duration: 55 },   // 29,5–31,3 s "The whole team, on the same page."
  outro: { from: 940, duration: 145 },  // 31,3–36,2 s sfocatura + firma in rilievo tipografico (+1 s di pausa)
} as const; // somma = 1085

export const AIFL_TOTAL = 1085;

// Testi dei cartelli: parole separate da spazi, `*parola*` = accento in corsivo ambra.
export const TITLE_CARDS = {
  card1: { text: 'All your team’s research, *one* place to go.' },
  card2: { text: 'Paper *Radar,* tailored for your morning reading.', sub: 'of 31 fetched today', subDigits: '5' },
  cardWbr: { text: 'Every project, *linked* to your weekly report.' },
  card3: { text: 'The whole team, on the *same* page.' },
} as const;

export const parseWords = (text: string): { text: string; accent?: boolean }[] =>
  text
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => {
      const m = w.match(/^\*(.+)\*$/);
      return m ? { text: m[1], accent: true } : { text: w };
    });

// i lampi caldi stanno a cavallo di questi tagli netti (from = taglio − 5, lunghi 10f)
export const FLASH_CUTS = [AIFL_SHOTS.table.from, AIFL_SHOTS.macro.from, AIFL_SHOTS.chart.from, AIFL_SHOTS.wbr.from];

// narrazione nella striscia in basso sopra le inquadrature delle pagine (fotogrammi assoluti; la chiusura resta pulita)
export const CAPTIONS = [
  { from: 90, duration: 40, text: 'TEN LIVE PROJECTS · FOUR RESEARCHERS' },
  // (la nota sopra la scheda protagonista sta dentro SceneOpen, come appunto sospeso in 3D)
  { from: 318, duration: 44, text: 'NEW WORK LANDS ALL WEEK' },
  { from: 395, duration: 55, text: 'SEARCH · FILTER · OPEN' },
  { from: 477, duration: 68, text: 'EVERY QUESTION, TRACKED TO ITS EXPERIMENTS' },
  { from: 633, duration: 72, text: 'THE DAILY PAPER RADAR' },
  { from: 789, duration: 78, text: 'FOUR VOICES, ONE WEEKLY BRIEF' },
] as const;

// Effetti sonori fissati ai battiti dell'animazione: stanno in piano.json («effetti»: id, frame, volume, durata in
// fotogrammi) e strumenti/render.mjs li mescola in un'unica traccia premixata (montaTraccia). Il template originale
// li suonava qui con l'elemento Audio e il suo volume, che os-engine ignora. Vocabolario classico da promo:
// whoosh sui movimenti di camera, impatti cinematografici sugli atterraggi, un riser verso il finale, uno
// sparkle sulla rivelazione.

export const AiflMain: React.FC = () => {
  const theme = useVisualTheme();
  const paint = (css: string) => themePaint(theme, css);

  return (
    <AbsoluteFill style={{ backgroundColor: paint('#f2eee6') }}>
      <Sequence from={AIFL_SHOTS.morning.from} durationInFrames={AIFL_SHOTS.morning.duration}>
        <SceneOpen />
      </Sequence>
      <Sequence from={AIFL_SHOTS.card1.from} durationInFrames={AIFL_SHOTS.card1.duration}>
        <PaperTitleCard
          duration={AIFL_SHOTS.card1.duration}
          words={parseWords(TITLE_CARDS.card1.text)}
        />
      </Sequence>
      <Sequence from={AIFL_SHOTS.table.from} durationInFrames={AIFL_SHOTS.table.duration}>
        <SceneFlyIn />
      </Sequence>
      <Sequence from={AIFL_SHOTS.macro.from} durationInFrames={AIFL_SHOTS.macro.duration}>
        <SceneDetail />
      </Sequence>
      <Sequence from={AIFL_SHOTS.card2.from} durationInFrames={AIFL_SHOTS.card2.duration}>
        <PaperTitleCard
          duration={AIFL_SHOTS.card2.duration}
          words={parseWords(TITLE_CARDS.card2.text)}
          sub={TITLE_CARDS.card2.sub}
          subDigits={TITLE_CARDS.card2.subDigits}
        />
      </Sequence>
      <Sequence from={AIFL_SHOTS.chart.from} durationInFrames={AIFL_SHOTS.chart.duration}>
        <ScenePapers />
      </Sequence>
      <Sequence from={AIFL_SHOTS.cardWbr.from} durationInFrames={AIFL_SHOTS.cardWbr.duration}>
        <PaperTitleCard
          duration={AIFL_SHOTS.cardWbr.duration}
          words={parseWords(TITLE_CARDS.cardWbr.text)}
        />
      </Sequence>
      <Sequence from={AIFL_SHOTS.wbr.from} durationInFrames={AIFL_SHOTS.wbr.duration}>
        <SceneWbr />
      </Sequence>
      <Sequence from={AIFL_SHOTS.card3.from} durationInFrames={AIFL_SHOTS.card3.duration}>
        <PaperTitleCard
          duration={AIFL_SHOTS.card3.duration}
          words={parseWords(TITLE_CARDS.card3.text)}
        />
      </Sequence>
      <Sequence from={AIFL_SHOTS.outro.from} durationInFrames={AIFL_SHOTS.outro.duration}>
        <SceneOutroLive />
      </Sequence>
      {/* didascalie di narrazione sopra le inquadrature (sotto i lampi) */}
      {CAPTIONS.map((c) => (
        <Sequence key={c.from} from={c.from} durationInFrames={c.duration}>
          <Caption text={c.text} duration={c.duration} />
        </Sequence>
      ))}
      {/* lampi caldi a cavallo dei cambi di scena */}
      {FLASH_CUTS.map((cut) => (
        <Sequence key={cut} from={cut - 5} durationInFrames={10}>
          <FlashCut duration={10} />
        </Sequence>
      ))}
    </AbsoluteFill>
  );
};
