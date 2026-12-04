// Modello Ink Press: il video intero (1920×1080, 30 fps, 1085 fotogrammi: «durataFrame» in piano.json).
// Derivato dal template di video-shotcraft (vedi NOTICE): qui c'è quello che nel template facevano Root.tsx e themes/ThemedFilm.tsx.
// Gli effetti sonori non stanno qui ma in piano.json: render.mjs li premixa nella traccia del video.
//
// TEMA: lo stile predefinito è 'ink-press' (carta e inchiostro, schermate originali). Gli altri temi sono in
// themes/palettes.json (modern-light, midnight, solar-pop, coral-burst, color-play, deep-ocean, obsidian-violet,
// vintage-kraft) e ridisegnano anche le pagine dimostrative; COLORI sostituisce singoli colori di un tema diverso
// da ink-press (page, surface, field, text, muted, accent, border in esadecimale #rrggbb).
import React from 'react';
import { AiflMain } from './aifl/Main';
import { VisualThemeProvider, resolveTheme } from './themes/visual-theme';

export const TEMA: string = 'ink-press';
export const COLORI: Record<string, string> | undefined = undefined;

export const Video: React.FC = () => {
  const scelto = resolveTheme(TEMA);
  return (
    <VisualThemeProvider theme={scelto.id} colors={COLORI}>
      <AiflMain />
    </VisualThemeProvider>
  );
};
