// App di prova per i test della cattura: un piccolo server Node, su una porta libera.
// - /login: pagina di accesso con un pulsante (#entra) che manda POST /login → cookie di sessione «sessione=valida»
//   (senza scadenza, come fanno molte app) e rimando a /progetti;
// - /progetti e /dettaglio: pagine con dati; senza il cookie rimandano a /login (se conLogin);
// - #utente c'è solo da collegati: è il selettore «pronto» del login.
// /dettaglio contiene apposta un'email e un IBAN «veri»: il rapporto della cattura deve segnalarli.
import http from 'node:http';

export const COOKIE = 'sessione=valida';
export const NOME_CLIENTE = 'Cliente Vero SpA';

const pagina = (titolo, corpo) => `<!doctype html>
<html lang="it"><head><meta charset="utf-8"><title>${titolo}</title>
<style>
  body { margin: 0; font-family: sans-serif; background: #f4f4f6; }
  header { height: 60px; background: #223; color: #fff; display: flex; align-items: center; padding: 0 24px; }
  main { padding: 24px; }
  .schede { display: flex; gap: 16px; }
  article { width: 300px; height: 200px; background: #fff; border-radius: 12px; padding: 16px; }
  .cerca { display: inline-block; padding: 8px; border-radius: 20px; background: #fff; }
  table { margin-top: 24px; background: #fff; }
</style></head>
<body>${corpo}</body></html>`;

const intestazione = '<header><span>App di prova</span>&nbsp;<span id="utente">Mario</span></header>';

const PAGINE = {
  '/progetti': () =>
    pagina('Progetti', `${intestazione}<main>
      <h2>Progetti attivi</h2>
      <p>Cliente: <span class="cliente">${NOME_CLIENTE}</span></p>
      <div class="cerca"><input placeholder="Cerca"></div>
      <div class="schede"><article>Progetto uno</article><article>Progetto due</article><article>Progetto tre</article></div>
      <h2>Archivio</h2>
    </main>`),
  '/dettaglio': () =>
    pagina('Dettaglio', `${intestazione}<main>
      <h2>Dettaglio cliente</h2>
      <p>Referente: mario.rossi@esempio.it</p>
      <p>Conto: IT60 X054 2811 1010 0000 0123 456</p>
      <table><tbody><tr><td>Riga 1</td></tr><tr><td>Riga 2</td></tr></tbody></table>
    </main>`),
  // modulo di modifica: i dati veri stanno solo nei valori dei campi, non nel testo della pagina
  '/modulo': () =>
    pagina('Modifica cliente', `${intestazione}<main>
      <h2>Modifica cliente</h2>
      <input id="email" value="mario.rossi@esempio.it">
      <textarea id="note">IT60X0542811101000000123456</textarea>
      <input type="password" value="segreta">
    </main>`),
};

const login = () =>
  pagina('Accesso', `<main><h2>Accedi</h2><form method="post" action="/login"><button id="entra" type="submit">Entra</button></form></main>`);

// Avvia il server su 127.0.0.1 e una porta libera → { base, chiudi }.
// conLogin false: le pagine si vedono anche senza cookie (modo locale).
export async function avviaApp({ conLogin = true } = {}) {
  const server = http.createServer((richiesta, risposta) => {
    const url = new URL(richiesta.url, 'http://x');
    const collegato = (richiesta.headers.cookie ?? '').split(/;\s*/).includes(COOKIE);
    const html = (testo) => {
      risposta.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
      risposta.end(testo);
    };
    const rimanda = (dove, extra = {}) => {
      risposta.writeHead(302, { location: dove, ...extra });
      risposta.end();
    };
    if (url.pathname === '/login' && richiesta.method === 'POST') return rimanda('/progetti', { 'set-cookie': `${COOKIE}; Path=/; HttpOnly` });
    if (url.pathname === '/login') return html(login());
    const crea = PAGINE[url.pathname];
    if (!crea) {
      risposta.writeHead(404);
      return risposta.end();
    }
    if (conLogin && !collegato) return rimanda('/login');
    html(crea());
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const base = `http://127.0.0.1:${server.address().port}`;
  return {
    base,
    chiudi: () => new Promise((ok) => {
      server.closeAllConnections();
      server.close(ok);
    }),
  };
}
