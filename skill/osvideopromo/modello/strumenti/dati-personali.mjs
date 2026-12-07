// Dati personali in un testo: email, telefoni italiani, IBAN e codici fiscali. Le usano cattura.mjs (testo visibile e
// campi dei moduli di ogni pagina scattata) e controlla-testo.mjs (testo letto dal browser dell'utente, cattura.md §6).
// Solo moduli node:*.

// Si cercano email, telefoni italiani, IBAN e codici fiscali. Nell'ordine: ogni dato trovato si toglie dal testo,
// così le cifre di un IBAN non sembrano anche un telefono.
const RICERCHE = [
  { tipo: 'email', re: /[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}/g },
  { tipo: 'IBAN', re: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){2,7}(?: ?[A-Z0-9]{1,3})?\b/g },
  { tipo: 'codice fiscale', re: /\b[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]\b/g },
  {
    // cifre separate solo da spazi (niente punti, trattini o barre: sono date, importi e codici d'ordine);
    // cellulare 3xx con 9-10 cifre, fisso 0 + 5-10 cifre
    tipo: 'telefono',
    re: /(?<![\w+])(?:\+39 ?)?[03]\d(?: ?\d){4,10}(?!\d)/g,
    valido: (m) => {
      const cifre = m.replace(/^\+39/, '').replace(/\D/g, '');
      return /^3\d{8,9}$/.test(cifre) || /^0[1-9]\d{4,9}$/.test(cifre);
    },
  },
];

export function trovaDatiSensibili(testo) {
  const trovati = [];
  let resto = testo;
  for (const { tipo, re, valido } of RICERCHE) {
    resto = resto.replace(re, (m) => {
      if (valido && !valido(m)) return m;
      trovati.push({ tipo, valore: m });
      return ' '.repeat(m.length);
    });
  }
  return trovati;
}

// Il rapporto non ripete il dato per intero: bastano inizio e fine per ritrovarlo nella schermata.
export const mascherato = (v) => (v.length <= 6 ? '…' : `${v.slice(0, 2)}…${v.slice(-3)}`);
