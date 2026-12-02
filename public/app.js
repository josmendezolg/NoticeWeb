(() => {
  'use strict';

  const THEME_STORAGE_KEY = 'newshub_theme';

  const CATEGORY_NAMES = {
    general: 'General',
    business: 'Negocios',
    technology: 'Tecnología',
    science: 'Ciencia',
    health: 'Salud',
    sports: 'Deportes',
    entertainment: 'Entretenimiento',
  };

  const COUNTRY_NAMES = {
    us: 'Estados Unidos',
    mx: 'México',
    co: 'Colombia',
    ar: 'Argentina',
    es: 'España',
  };

  const FALLBACK_IMAGE =
    "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 800 450'%3E%3Cdefs%3E%3ClinearGradient id='bg' x1='0' y1='0' x2='1' y2='1'%3E%3Cstop offset='0%25' stop-color='%231f2937'/%3E%3Cstop offset='100%25' stop-color='%23111827'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='800' height='450' fill='url(%23bg)'/%3E%3Ctext x='50%25' y='47%25' dominant-baseline='middle' text-anchor='middle' fill='%23f9fafb' font-family='Georgia, serif' font-size='44' font-weight='bold'%3ENewsHub%3C/text%3E%3Ctext x='50%25' y='60%25' dominant-baseline='middle' text-anchor='middle' fill='%239ca3af' font-family='sans-serif' font-size='18'%3EImagen no disponible%3C/text%3E%3C/svg%3E";

  const state = {
    category: 'general',
    country: 'us',
    q: '',
    isLoading: false,
  };

  const dom = {
    brandReset: document.getElementById('brand-reset'),
    searchForm: document.getElementById('search-form'),
    searchInput: document.getElementById('search-input'),
    clearSearch: document.getElementById('clear-search'),
    categorySelect: document.getElementById('category-select'),
    countrySelect: document.getElementById('country-select'),
    themeToggle: document.getElementById('theme-toggle'),
    feedTitle: document.getElementById('feed-title'),
    feedSubtitle: document.getElementById('feed-subtitle'),
    resultsBadge: document.getElementById('results-badge'),
    refreshBtn: document.getElementById('refresh-btn'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorTitle: document.getElementById('error-title'),
    errorMessage: document.getElementById('error-message'),
    retryBtn: document.getElementById('retry-btn'),
    emptyState: document.getElementById('empty-state'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    newsGrid: document.getElementById('news-grid'),
  };

  function init() {
    initTheme();
    bindEvents();
    fetchNews();
  }

  function bindEvents() {
    dom.themeToggle.addEventListener('click', toggleTheme);

    dom.brandReset.addEventListener('click', (event) => {
      event.preventDefault();
      resetFilters();
    });

    dom.searchForm.addEventListener('submit', (event) => {
      event.preventDefault();
      state.q = dom.searchInput.value.trim();
      toggleClearButton();
      fetchNews();
    });

    dom.searchInput.addEventListener('input', toggleClearButton);

    dom.clearSearch.addEventListener('click', () => {
      dom.searchInput.value = '';
      state.q = '';
      toggleClearButton();
      fetchNews();
    });

    dom.categorySelect.addEventListener('change', () => {
      state.category = dom.categorySelect.value;
      fetchNews();
    });

    dom.countrySelect.addEventListener('change', () => {
      state.country = dom.countrySelect.value;
      fetchNews();
    });

    dom.refreshBtn.addEventListener('click', fetchNews);
    dom.retryBtn.addEventListener('click', fetchNews);
    dom.resetFiltersBtn.addEventListener('click', resetFilters);
  }

  function resetFilters() {
    state.category = 'general';
    state.country = 'us';
    state.q = '';
    dom.categorySelect.value = state.category;
    dom.countrySelect.value = state.country;
    dom.searchInput.value = '';
    toggleClearButton();
    fetchNews();
  }

  function toggleClearButton() {
    dom.clearSearch.classList.toggle('hidden', dom.searchInput.value.trim() === '');
  }

  async function fetchNews() {
    if (state.isLoading) return;
    state.isLoading = true;

    updateHeaderSummary();
    showLoading();

    const params = new URLSearchParams({
      category: state.category,
      country: state.country,
    });
    if (state.q) {
      params.set('q', state.q);
    }

    try {
      const response = await fetch(`/api/news?${params.toString()}`);
      let payload = {};
      try {
        payload = await response.json();
      } catch {
        payload = {};
      }

      if (!response.ok || payload.status === 'error') {
        const errorText =
          payload.message || getFallbackErrorMessage(response.status);
        showError(errorText);
        return;
      }

      const articles = sanitizeArticles(payload.articles || []);
      renderArticles(articles);
    } catch {
      showError(
        'No se pudo establecer conexión con el servidor. Verifica tu conexión a internet o que el backend esté activo.'
      );
    } finally {
      state.isLoading = false;
    }
  }

  function getFallbackErrorMessage(status) {
    if (status === 401) {
      return 'La API key configurada no es válida (error 401).';
    }
    if (status === 426) {
      return 'El plan de News API requiere actualización para esta petición (error 426).';
    }
    if (status === 429) {
      return 'Se alcanzó el límite de peticiones de News API (error 429). Intenta más tarde.';
    }
    return `Ocurrió un error al consultar las noticias (código ${status}).`;
  }

  function sanitizeArticles(items) {
    return items.filter(
      (article) =>
        article &&
        typeof article.title === 'string' &&
        article.title.trim() !== '' &&
        article.title !== '[Removed]' &&
        isValidHttpUrl(article.url)
    );
  }

  function renderArticles(articles) {
    dom.loadingState.classList.add('hidden');
    dom.errorState.classList.add('hidden');
    dom.newsGrid.innerHTML = '';

    if (articles.length === 0) {
      dom.resultsBadge.textContent = '0 noticias';
      dom.emptyState.classList.remove('hidden');
      return;
    }

    dom.emptyState.classList.add('hidden');
    dom.resultsBadge.textContent = `${articles.length} noticias`;

    const fragment = document.createDocumentFragment();
    articles.forEach((article) => {
      fragment.appendChild(createNewsCard(article));
    });
    dom.newsGrid.appendChild(fragment);
  }

  function createNewsCard(article) {
    const card = document.createElement('article');
    card.className = 'news-card';

    const media = document.createElement('div');
    media.className = 'news-card__media';

    const img = document.createElement('img');
    img.loading = 'lazy';
    img.alt = article.title;
    img.src = isValidHttpUrl(article.urlToImage) ? article.urlToImage : FALLBACK_IMAGE;
    img.addEventListener('error', () => {
      if (img.src !== FALLBACK_IMAGE) {
        img.src = FALLBACK_IMAGE;
      }
    });
    media.appendChild(img);

    const body = document.createElement('div');
    body.className = 'news-card__body';

    const meta = document.createElement('div');
    meta.className = 'news-card__meta';

    const source = document.createElement('span');
    source.className = 'news-card__source';
    source.textContent = (article.source && article.source.name) || 'Fuente externa';

    const date = document.createElement('time');
    date.className = 'news-card__date';
    date.dateTime = article.publishedAt || '';
    date.textContent = formatDate(article.publishedAt);

    meta.append(source, date);

    const title = document.createElement('h2');
    title.className = 'news-card__title';
    title.textContent = article.title;

    const description = document.createElement('p');
    description.className = 'news-card__description';
    description.textContent =
      article.description || 'Haz clic en "Leer más" para ver la noticia completa en el medio original.';

    const footer = document.createElement('div');
    footer.className = 'news-card__footer';

    const link = document.createElement('a');
    link.className = 'news-card__link';
    link.href = article.url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Leer más →';

    footer.appendChild(link);
    body.append(meta, title, description, footer);
    card.append(media, body);

    return card;
  }

  function showLoading() {
    dom.errorState.classList.add('hidden');
    dom.emptyState.classList.add('hidden');
    dom.newsGrid.innerHTML = '';
    dom.resultsBadge.textContent = '';
    dom.loadingState.classList.remove('hidden');
  }

  function showError(message) {
    dom.loadingState.classList.add('hidden');
    dom.emptyState.classList.add('hidden');
    dom.newsGrid.innerHTML = '';
    dom.resultsBadge.textContent = '';
    dom.errorMessage.textContent = message;
    dom.errorState.classList.remove('hidden');
  }

  function updateHeaderSummary() {
    const categoryLabel = CATEGORY_NAMES[state.category] || state.category;
    const countryLabel = COUNTRY_NAMES[state.country] || state.country.toUpperCase();

    if (state.q) {
      dom.feedTitle.textContent = `Resultados para "${state.q}"`;
      dom.feedSubtitle.textContent = `Categoría: ${categoryLabel} · País: ${countryLabel}`;
    } else {
      dom.feedTitle.textContent = `${categoryLabel} · ${countryLabel}`;
      dom.feedSubtitle.textContent = 'Titulares principales actualizados vía News API';
    }
  }

  function formatDate(isoString) {
    if (!isoString) return 'Fecha reciente';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return 'Fecha reciente';
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  }

  function isValidHttpUrl(value) {
    if (typeof value !== 'string' || !value.trim()) return false;
    try {
      const parsed = new URL(value);
      return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }

  function initTheme() {
    let saved = '';
    try {
      saved = localStorage.getItem(THEME_STORAGE_KEY) || '';
    } catch {
      saved = '';
    }
    const prefersDark =
      window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    const theme = saved || (prefersDark ? 'dark' : 'light');
    document.documentElement.setAttribute('data-theme', theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') || 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  document.addEventListener('DOMContentLoaded', init);
})();
