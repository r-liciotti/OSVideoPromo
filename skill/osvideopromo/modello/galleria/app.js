const libraryEndpoint = './api/library.json';
const TESTI = {
  themeToDark: 'Passa al tema scuro',
  themeToLight: 'Passa al tema chiaro',
  themeDark: 'Scuro',
  themeLight: 'Chiaro',
  select: 'Scegli',
  selected: 'Scelto',
  selectedCount: '{n} scelti',
  copy: 'Copia',
  copied: 'Copiato: ',
  copyFailed: 'Non sono riuscita a copiare: seleziona il testo a mano',
  style: 'Variante',
  noSample: 'Anteprima non ancora scaricata',
  noSampleHint: 'Esegui «node strumenti/galleria.mjs» per scaricarla',
  fullscreen: 'Schermo intero',
  loadFailed: 'Non riesco a leggere l\'elenco dei movimenti.',
  retry: 'Riprova',
};
const text = (key) => TESTI[key] || key;
const THEME_KEY = 'osvideopromo-galleria-tema';
const savedTheme = (() => {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return ['system', 'light', 'dark'].includes(value) ? value : 'system';
  } catch {
    return 'system';
  }
})();

const initialCategory = (() => {
  try {
    const cat = new URLSearchParams(window.location.search).get('cat');
    // Vale solo una categoria che esiste davvero nella barra laterale; il resto torna a «tutti».
    return cat && document.querySelector(`#filters [data-filter="${CSS.escape(cat)}"]`)
      ? cat : 'all';
  } catch {
    return 'all';
  }
})();

const state = {
  library: null,
  query: '',
  filter: initialCategory,
  hasLoaded: false,
  theme: savedTheme,
  selectedStyles: {},
  selectedCards: new Set(),
};

const elements = {
  cardCount: document.querySelector('#cardCount'),
  clearFilters: document.querySelector('#clearFilters'),
  emptyState: document.querySelector('#emptyState'),
  filters: document.querySelector('#filters'),
  library: document.querySelector('#library'),
  previewCount: document.querySelector('#previewCount'),
  searchInput: document.querySelector('#searchInput'),
  styleCount: document.querySelector('#styleCount'),
  themeToggle: document.querySelector('#themeToggle'),
  themeToggleLabel: document.querySelector('#themeToggleLabel'),
  toast: document.querySelector('#toast'),
  selectionBar: document.querySelector('#selectionBar'),
  selectionCount: document.querySelector('#selectionCount'),
  copySelected: document.querySelector('#copySelected'),
  clearSelected: document.querySelector('#clearSelected'),
};

const escapeHtml = (value = '') => String(value).replace(/[&<>'"]/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  "'": '&#039;',
  '"': '&quot;',
}[character]));

const cardDescription = (card, style) => (card.styles.length > 1 && style?.descrizione) || card.descrizione || card.name.split('-').join(' ');

function resolveTheme(choice = state.theme) {
  if (choice !== 'system') return choice;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

// Un solo pulsante: etichetta e icona dicono cosa succede al clic. Il tema parte da «system»
// e diventa chiaro o scuro solo al primo clic, così chi non clicca segue il sistema.
function applyTheme() {
  const resolved = resolveTheme();
  document.documentElement.dataset.theme = resolved;
  document.documentElement.dataset.themeChoice = state.theme;
  document.documentElement.style.colorScheme = resolved;
  const next = resolved === 'dark' ? 'light' : 'dark';
  elements.themeToggle.dataset.next = next;
  elements.themeToggle.setAttribute('aria-label', text(next === 'dark' ? 'themeToDark' : 'themeToLight'));
  elements.themeToggleLabel.textContent = text(next === 'dark' ? 'themeDark' : 'themeLight');
}

function mediaMarkup(style, cardIndex) {
  const title = escapeHtml(style.key);
  if (!style.media) {
    return `
      <div class="preview preview-missing">
        <span class="missing-glyph" aria-hidden="true"></span>
        <p>${escapeHtml(text('noSample'))}</p>
        <small>${escapeHtml(text('noSampleHint'))}</small>
      </div>`;
  }

  if (style.media.type === 'gif') {
    return `
      <figure class="preview">
        <img class="lazy-media" data-src="${escapeHtml(style.media.url)}" alt="${title}" loading="lazy">
      </figure>`;
  }

  return `
    <figure class="preview">
      <video class="lazy-media" data-src="${escapeHtml(style.media.url)}" muted loop playsinline preload="none"
        aria-label="${title}" data-key="${cardIndex}"></video>
      <button class="video-expand" type="button" aria-label="${escapeHtml(text('fullscreen'))} ${title}"
        data-expand-key="${cardIndex}" title="${escapeHtml(text('fullscreen'))}">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4H5a1 1 0 0 0-1 1v4M15 4h4a1 1 0 0 1 1 1v4M9 20H5a1 1 0 0 1-1-1v-4M15 20h4a1 1 0 0 0 1-1v-4"/></svg>
      </button>
    </figure>`;
}

function styleSelectorMarkup(card, selectedIndex) {
  return `
    <div class="style-selector" role="group" aria-label="${escapeHtml(text('style'))}: ${escapeHtml(card.name)}">
      ${card.styles.map((style, index) => `
        <button type="button" class="style-option${index === selectedIndex ? ' is-active' : ''}"
          data-card-name="${escapeHtml(card.name)}" data-style-index="${index}"
          aria-pressed="${index === selectedIndex}">
          <span>${escapeHtml(style.key)}</span>
          ${style.media ? '' : '<i aria-hidden="true"></i>'}
        </button>`).join('')}
    </div>`;
}

function cardMarkup(card, cardIndex) {
  const selectedIndex = Math.min(state.selectedStyles[card.name] || 0, card.styles.length - 1);
  const style = card.styles[selectedIndex];
  const title = card.name;

  const isSelected = state.selectedCards.has(card.name);

  // Le schede con più varianti mostrano il selettore; le altre no.
  const multiStyle = card.styles.length > 1;

  return `
    <article class="shot-card${isSelected ? ' is-selected' : ''}" id="${escapeHtml(card.name)}">
      <div class="card-media">
        ${mediaMarkup(style, cardIndex)}
        ${multiStyle ? styleSelectorMarkup(card, selectedIndex) : ''}
      </div>
      <div class="card-body">
        <div class="card-title-row">
          <div class="card-title">
            <h3>${escapeHtml(title)}</h3>
          </div>
        </div>

        <p class="summary">${escapeHtml(cardDescription(card, style))}</p>

        <div class="card-actions">
          <button type="button" class="select-button${isSelected ? ' is-selected' : ''}" data-select-name="${escapeHtml(card.name)}"
            aria-pressed="${isSelected}" aria-label="${escapeHtml(text('select'))} ${escapeHtml(card.name)}">
            <span class="select-check" aria-hidden="true"></span>${escapeHtml(isSelected ? text('selected') : text('select'))}
          </button>
          <button type="button" class="copy-button" data-copy-name="${escapeHtml(card.name)}" aria-label="${escapeHtml(text('copy'))} ${escapeHtml(card.name)}">${escapeHtml(text('copy'))}</button>
        </div>
      </div>
    </article>`;
}

function cardMatches(card) {
  const searchable = [
    card.name,
    card.descrizione,
    ...card.styles.flatMap((style) => [style.key, style.descrizione]),
  ].filter(Boolean).join(' ').toLowerCase();

  if (state.query && !searchable.includes(state.query.toLowerCase())) return false;
  // tags = categoria principale + etichette: una scheda può stare in più categorie
  if (state.filter !== 'all' && !(card.tags || [card.category]).includes(state.filter)) return false;
  return true;
}

// L'elenco si ricostruisce con innerHTML e il focus tornerebbe al corpo della pagina.
// Si ricorda l'elemento (scheda e ruolo) e lo si ritrova dopo, così chi usa la tastiera non perde il posto.
function captureFocus() {
  const el = document.activeElement;
  if (!el || !elements.library.contains(el)) return null;
  const card = el.closest('.shot-card');
  if (!card) return null;
  const role = el.dataset.selectName ? 'select'
    : el.dataset.copyName ? 'copy'
    : el.dataset.styleIndex !== undefined ? `style-${el.dataset.styleIndex}`
    : null;
  return role ? {card: card.id, role} : null;
}

function restoreFocus(mark) {
  if (!mark) return;
  const card = document.getElementById(mark.card);
  if (!card) return;
  const selector = mark.role === 'select' ? '[data-select-name]'
    : mark.role === 'copy' ? '[data-copy-name]'
    : `[data-style-index="${mark.role.slice(6)}"]`;
  card.querySelector(selector)?.focus({preventScroll: true});
}

function render() {
  if (!state.library) return;
  const focusMark = captureFocus();
  const cards = state.library.cards.filter(cardMatches);
  elements.library.innerHTML = cards.map((card, index) => cardMarkup(card, index)).join('');
  elements.library.setAttribute('aria-busy', 'false');
  elements.emptyState.hidden = cards.length > 0;
  restoreFocus(focusMark);
  observeMedia();
}

let mediaObserver;
function observeMedia() {
  mediaObserver?.disconnect();
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  mediaObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      const media = entry.target;
      if (entry.isIntersecting) {
        if (!media.src && media.dataset.src) media.src = media.dataset.src;
        if (media.tagName === 'VIDEO' && !reduceMotion && entry.intersectionRatio > 0.55) {
          media.play().catch(() => {});
        }
      } else if (media.tagName === 'VIDEO') {
        media.pause();
      }
    });
  }, {rootMargin: '320px 0px', threshold: [0, 0.55]});

  document.querySelectorAll('.lazy-media').forEach((media) => mediaObserver.observe(media));
}

let toastTimer;
function showToast(message) {
  elements.toast.textContent = message;
  // La barra della selezione sta in basso al centro: con lei presente il messaggio sale, per non coprire il pulsante.
  elements.toast.classList.toggle('has-selection-bar', !elements.selectionBar.hidden);
  elements.toast.classList.add('is-visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.toast.classList.remove('is-visible'), 2600);
}

async function loadLibrary() {
  try {
    const response = await fetch(libraryEndpoint, {cache: 'no-store'});
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const library = await response.json();
    state.library = library;
    state.hasLoaded = true;

    const stili = library.cards.flatMap((card) => card.styles);
    elements.cardCount.textContent = library.cards.length;
    elements.styleCount.textContent = stili.length;
    elements.previewCount.textContent = stili.filter((stile) => stile.media).length;
    renderCategoryCounts();
    render();
  } catch (error) {
    console.error(error);
    if (!state.hasLoaded) {
      elements.library.innerHTML = `
        <div class="load-error">
          <p>${escapeHtml(text('loadFailed'))}</p>
          <button type="button" id="retryLoad">${escapeHtml(text('retry'))}</button>
        </div>`;
      document.querySelector('#retryLoad')?.addEventListener('click', () => loadLibrary());
    }
  }
}

function renderCategoryCounts() {
  if (!state.library) return;
  const counts = {all: state.library.cards.length};
  state.library.cards.forEach((card) => {
    (card.tags || [card.category]).forEach((tag) => {
      counts[tag] = (counts[tag] || 0) + 1;
    });
  });
  elements.filters.querySelectorAll('[data-filter]').forEach((button) => {
    const key = button.dataset.filter;
    let badge = button.querySelector('.count');
    if (!badge) {
      badge = document.createElement('span');
      badge.className = 'count';
      button.append(badge);
    }
    badge.textContent = counts[key] ?? 0;
  });
}

// L'elenco si ricostruisce tutto: si aspetta 120 ms dopo l'ultimo tasto.
let searchTimer;
elements.searchInput.addEventListener('input', (event) => {
  const value = event.target.value.trim();
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => {
    state.query = value;
    render();
  }, 120);
});

elements.filters.addEventListener('click', (event) => {
  const button = event.target.closest('[data-filter]');
  if (!button) return;
  state.filter = button.dataset.filter;
  elements.filters.querySelectorAll('[data-filter]').forEach((item) => {
    item.classList.toggle('is-active', item === button);
    item.setAttribute('aria-pressed', String(item === button));
  });
  render();
});

elements.themeToggle.addEventListener('click', () => {
  state.theme = elements.themeToggle.dataset.next === 'dark' ? 'dark' : 'light';
  try {
    localStorage.setItem(THEME_KEY, state.theme);
  } catch {}
  applyTheme();
});

window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (state.theme === 'system') applyTheme();
});

function cardCopyValue(cardName) {
  const card = state.library?.cards.find((item) => item.name === cardName);
  const selectedIndex = Math.min(state.selectedStyles[cardName] || 0, (card?.styles.length || 1) - 1);
  const styleKey = card && card.styles.length > 1 ? card.styles[selectedIndex]?.key : '';
  return styleKey && styleKey !== cardName ? `${cardName} · ${styleKey}` : cardName;
}

async function copyText(value, toastLabel = value) {
  try {
    await navigator.clipboard.writeText(value);
    showToast(`${text('copied')}${toastLabel}`);
  } catch {
    try {
      const helper = document.createElement('textarea');
      helper.value = value;
      helper.style.position = 'fixed';
      helper.style.opacity = '0';
      document.body.append(helper);
      helper.select();
      document.execCommand('copy');
      helper.remove();
      showToast(`${text('copied')}${toastLabel}`);
    } catch {
      showToast(text('copyFailed'));
    }
  }
}

const copyCardName = (cardName) => copyText(cardCopyValue(cardName));

function updateSelectionBar() {
  const count = state.selectedCards.size;
  elements.selectionBar.hidden = count === 0;
  elements.toast.classList.toggle('has-selection-bar', count > 0);
  elements.selectionCount.textContent = text('selectedCount').replace('{n}', count);
  elements.copySelected.textContent = text('copySelected');
  elements.clearSelected.textContent = text('clearSelected');
}

function toggleCardSelection(cardName) {
  if (state.selectedCards.has(cardName)) {
    state.selectedCards.delete(cardName);
  } else {
    state.selectedCards.add(cardName);
  }
  updateSelectionBar();
  render();
}

function copySelectedCards() {
  if (!state.selectedCards.size) return;
  // Nell'ordine dell'elenco, per avere sempre lo stesso risultato; per le schede con varianti, quella scelta.
  const ordered = (state.library?.cards || [])
    .filter((card) => state.selectedCards.has(card.name))
    .map((card) => cardCopyValue(card.name));
  const value = ordered.join(', ');
  copyText(value, text('selectedCount').replace('{n}', ordered.length));
}

// Ingrandisce una sola anteprima a schermo intero (Esc per uscire). Su iOS Safari, che non lo permette
// per gli elementi, si usa il lettore del sistema.
function openFullscreen(key) {
  const video = document.querySelector(`video[data-key="${key}"]`);
  if (!video) return;
  if (!video.src && video.dataset.src) video.src = video.dataset.src;
  const stage = video.closest('.preview');

  if (stage?.requestFullscreen) {
    // native controls only while fullscreen: the card itself has no pause
    // button, so this is the one place a viewer needs scrub/pause
    stage.requestFullscreen().then(() => {
      video.controls = true;
      video.play().catch(() => {});
    }).catch(() => {});
    return;
  }
  if (video.webkitEnterFullscreen) {
    video.play().catch(() => {});
    video.webkitEnterFullscreen();
    return;
  }
  // Senza schermo intero: almeno la si porta al centro e la si fa partire.
  stage?.scrollIntoView({block: 'center'});
  video.play().catch(() => {});
}

// A schermo intero «cover» taglia l'immagine: si segna l'elemento perché il CSS passi a «contain».
document.addEventListener('fullscreenchange', () => {
  document.querySelectorAll('.preview.is-fullscreen').forEach((el) => {
    el.classList.remove('is-fullscreen');
    const video = el.querySelector('video');
    if (video) video.controls = false;
  });
  document.fullscreenElement?.classList.add('is-fullscreen');
});

elements.library.addEventListener('click', (event) => {
  const selectButton = event.target.closest('[data-select-name]');
  if (selectButton) {
    toggleCardSelection(selectButton.dataset.selectName);
    return;
  }

  const copyButton = event.target.closest('[data-copy-name]');
  if (copyButton) {
    copyCardName(copyButton.dataset.copyName);
    return;
  }

  const styleButton = event.target.closest('[data-style-index]');
  if (styleButton) {
    state.selectedStyles[styleButton.dataset.cardName] = Number(styleButton.dataset.styleIndex);
    render();
    return;
  }

  const expand = event.target.closest('[data-expand-key]');
  if (expand) {
    openFullscreen(expand.dataset.expandKey);
    return;
  }

});

elements.copySelected.addEventListener('click', copySelectedCards);
elements.clearSelected.addEventListener('click', () => {
  state.selectedCards.clear();
  updateSelectionBar();
  render();
});

elements.clearFilters.addEventListener('click', () => {
  clearTimeout(searchTimer);
  state.query = '';
  state.filter = 'all';
  elements.searchInput.value = '';
  elements.filters.querySelectorAll('[data-filter]').forEach((item) => {
    const active = item.dataset.filter === 'all';
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-pressed', String(active));
  });
  render();
});

document.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    elements.searchInput.focus();
  }
  if (event.key === 'Escape' && document.activeElement === elements.searchInput) {
    clearTimeout(searchTimer);
    elements.searchInput.value = '';
    state.query = '';
    render();
    elements.searchInput.blur();
  }
});

function showLoadingCards() {
  const template = document.querySelector('#loadingTemplate');
  elements.library.innerHTML = '';
  for (let index = 0; index < 8; index += 1) {
    elements.library.append(template.content.cloneNode(true));
  }
}

if (state.filter !== 'all') {
  elements.filters.querySelectorAll('[data-filter]').forEach((item) => {
    const active = item.dataset.filter === state.filter;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-pressed', String(active));
  });
}
applyTheme();
updateSelectionBar();
showLoadingCards();
loadLibrary();
