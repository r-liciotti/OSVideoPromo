// Derivato da video-shotcraft (vedi NOTICE).
/**
 * Tremolio deterministico di una camera a mano. Seni sovrapposti con frequenze non multiple
 * danno una deriva dall'aspetto naturale; l'ampiezza è in unità del mondo.
 */
export const handheld = (frame: number, amp = 0.012): [number, number, number] => [
  amp * (Math.sin(frame * 0.31) + 0.6 * Math.sin(frame * 0.83 + 1.7)),
  amp * (Math.sin(frame * 0.47 + 0.9) + 0.5 * Math.sin(frame * 1.13 + 3.1)),
  0,
];
