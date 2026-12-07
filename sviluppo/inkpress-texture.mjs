// Rigenera le 27 texture PNG del tema ink-press (modello/inkpress/public/textures/live/) dalle pagine dimostrative
// in italiano di src/themes/palette-assets.json, con i colori della carta ink-press e lo stile di inkpress-texture.css.
// Stessa geometria dei PNG originali: viewport 1920 px, scala 2x (card4-hires 4x), ritagli = «clips» di
// palette-assets.json (le stesse coordinate di live-layout.json). Le schermate originali venivano da uno strumento
// interno non disponibile: queste sono la ricostruzione del template (themes/ui.cjs di video-shotcraft), tradotta.
// Uso: node sviluppo/inkpress-texture.mjs [cartella di uscita] [nome1.png,nome2.png]   (Chrome: variabile CHROME)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const QUI = path.dirname(fileURLToPath(import.meta.url));
const MODELLO = path.join(QUI, '..', 'skill', 'osvideopromo', 'modello', 'inkpress');
const assets = JSON.parse(fs.readFileSync(path.join(MODELLO, 'src', 'themes', 'palette-assets.json'), 'utf8'));
const stile = fs.readFileSync(path.join(QUI, 'inkpress-texture.css'), 'utf8');
const uscita = process.argv[2] ?? path.join(MODELLO, 'public', 'textures', 'live');
const solo = process.argv[3]?.split(',');
// colori presi dai PNG originali: carta, superficie delle schede, campi, inchiostro, testo secondario, ruggine, bordi
const COLORI = '--page:#f9f6f1;--surface:#fefcf9;--field:#f3f0e9;--text:#13110f;--muted:#65635f;--accent:#893a0e;--border:#dfdad2';
const CHROME = process.env.CHROME ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';

fs.mkdirSync(uscita, { recursive: true });
const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, args: ['--hide-scrollbars', '--font-render-hinting=none'] });
try {
  const page = await browser.newPage();
  for (const [nome, clip] of Object.entries(assets.clips)) {
    if (solo && !solo.includes(nome)) continue;
    // il markup è XHTML serializzato: nello <style> i > dei selettori sono &gt;, in HTML vanno rimessi a mano
    const markup = assets.pages[clip.kind].replace(/<style>([\s\S]*?)<\/style>/g, (m, css) =>
      `<style>${css.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&amp;/g, '&')}</style>`);
    const html = `<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;padding:0;background:#f9f6f1}</style></head>`
      + `<body><div style="${COLORI};width:1920px"><style>${clip.empty ? '.project-card{visibility:hidden!important}' : ''}</style>`
      + `${markup}<style>${stile}</style></div></body></html>`;
    const scala = nome === 'card4-hires.png' ? 4 : 2;
    await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: scala });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: path.join(uscita, nome), clip: { x: clip.x, y: clip.y, width: clip.w, height: clip.h }, captureBeyondViewport: true });
    console.log(`${nome} ${clip.w * scala}×${clip.h * scala}`);
  }
} finally {
  await browser.close();
}
