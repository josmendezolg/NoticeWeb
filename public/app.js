(() => {
  'use strict';

  const THEME_STORAGE_KEY = 'newshub_theme';
  const API_URL_STORAGE_KEY = 'newshub_api_base_url';

  const CATEGORY_KEYS = [
    'general',
    'business',
    'technology',
    'science',
    'health',
    'sports',
    'entertainment',
  ];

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
    lastMode: 'api',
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
    modeBanner: document.getElementById('mode-banner'),
    modeBannerText: document.getElementById('mode-banner-text'),
    toggleApiPanel: document.getElementById('toggle-api-panel'),
    apiConfigForm: document.getElementById('api-config-form'),
    apiUrlInput: document.getElementById('api-url-input'),
    clearApiUrl: document.getElementById('clear-api-url'),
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
    syncApiConfigFromQuery();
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

    dom.toggleApiPanel.addEventListener('click', () => {
      const isHidden = dom.apiConfigForm.classList.toggle('hidden');
      if (!isHidden) {
        dom.apiUrlInput.value = getConfiguredApiBaseUrl();
        dom.apiUrlInput.focus();
      }
    });

    dom.apiConfigForm.addEventListener('submit', (event) => {
      event.preventDefault();
      const normalized = normalizeApiBaseUrl(dom.apiUrlInput.value);
      if (!normalized) {
        showError('Ingresa una URL válida de Vercel (por ejemplo: https://tu-proyecto.vercel.app).');
        return;
      }
      saveApiBaseUrl(normalized);
      dom.apiConfigForm.classList.add('hidden');
      fetchNews();
    });

    dom.clearApiUrl.addEventListener('click', () => {
      saveApiBaseUrl('');
      dom.apiUrlInput.value = '';
      dom.apiConfigForm.classList.add('hidden');
      fetchNews();
    });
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

  function isStaticHost() {
    const { protocol, hostname } = window.location;
    return protocol === 'file:' || hostname === 'github.io' || hostname.endsWith('.github.io');
  }

  function normalizeApiBaseUrl(rawValue) {
    if (typeof rawValue !== 'string' || !rawValue.trim()) return '';
    try {
      const parsed = new URL(rawValue.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
      let cleaned = `${parsed.origin}${parsed.pathname}`.replace(/\/+$/, '');
      if (cleaned.toLowerCase().endsWith('/api/news')) {
        cleaned = cleaned.slice(0, -'/api/news'.length);
      }
      return cleaned;
    } catch {
      return '';
    }
  }

  function getSavedApiBaseUrl() {
    try {
      return normalizeApiBaseUrl(localStorage.getItem(API_URL_STORAGE_KEY) || '');
    } catch {
      return '';
    }
  }

  function saveApiBaseUrl(url) {
    try {
      if (url) {
        localStorage.setItem(API_URL_STORAGE_KEY, url);
      } else {
        localStorage.removeItem(API_URL_STORAGE_KEY);
      }
    } catch {
      // Ignorar errores de almacenamiento
    }
  }

  function getConfiguredApiBaseUrl() {
    const saved = getSavedApiBaseUrl();
    if (saved) return saved;
    const fromConfig =
      window.NEWSHUB_CONFIG && typeof window.NEWSHUB_CONFIG.apiBaseUrl === 'string'
        ? window.NEWSHUB_CONFIG.apiBaseUrl
        : '';
    return normalizeApiBaseUrl(fromConfig);
  }

  function syncApiConfigFromQuery() {
    const params = new URLSearchParams(window.location.search);
    const apiParam = params.get('api');
    if (apiParam === null) return;

    const trimmed = apiParam.trim().toLowerCase();
    if (trimmed === 'static' || trimmed === 'reset' || trimmed === '') {
      saveApiBaseUrl('');
      return;
    }

    const normalized = normalizeApiBaseUrl(apiParam);
    if (normalized) {
      saveApiBaseUrl(normalized);
    }
  }

  function updateModeBanner(mode, details = {}) {
    state.lastMode = mode;

    if (mode === 'local-api') {
      dom.modeBanner.classList.add('hidden');
      return;
    }

    dom.modeBanner.classList.remove('hidden');

    if (mode === 'remote-api') {
      const hostLabel = details.apiBaseUrl || getConfiguredApiBaseUrl();
      dom.modeBannerText.textContent = `Conectado al backend en vivo: ${hostLabel}`;
      dom.toggleApiPanel.textContent = 'Cambiar backend';
      dom.clearApiUrl.classList.toggle('hidden', !getSavedApiBaseUrl());
      return;
    }

    const updatedLabel = details.generatedAt ? ` · Actualizado: ${formatDateTime(details.generatedAt)}` : '';
    dom.modeBannerText.textContent =
      `Modo estático (GitHub Pages): titulares en caché${updatedLabel}.`;
    dom.toggleApiPanel.textContent = 'Conectar backend Vercel';
    dom.clearApiUrl.classList.add('hidden');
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

    const configuredApiBaseUrl = getConfiguredApiBaseUrl();

    try {
      if (configuredApiBaseUrl) {
        updateModeBanner('remote-api', { apiBaseUrl: configuredApiBaseUrl });
        const endpoint = `${configuredApiBaseUrl}/api/news?${params.toString()}`;
        const result = await fetchApiEndpoint(endpoint);
        if (result.ok) {
          renderArticles(sanitizeArticles(result.payload.articles || []));
        } else {
          showError(result.errorMessage);
        }
        return;
      }

      if (!isStaticHost()) {
        const result = await fetchApiEndpoint(`/api/news?${params.toString()}`);
        if (result.ok) {
          updateModeBanner('local-api');
          renderArticles(sanitizeArticles(result.payload.articles || []));
          return;
        }

        // Si /api/news respondió JSON de error real (401, 429, 500, etc.), mostrarlo tal cual
        if (result.isJsonResponse) {
          updateModeBanner('local-api');
          showError(result.errorMessage);
          return;
        }
      }

      // En GitHub Pages (o servidor puramente estático sin /api/news), usar snapshot estático
      const staticPayload = await fetchStaticNews();
      updateModeBanner('static', { generatedAt: staticPayload.generatedAt });
      updateHeaderSummary('static');
      renderArticles(sanitizeArticles(staticPayload.articles || []));
    } catch (error) {
      if (configuredApiBaseUrl) {
        showError(
          'No se pudo conectar con el backend configurado. Verifica la URL de Vercel y que la API esté activa.'
        );
      } else if (isStaticHost()) {
        showError(
          error && error.message
            ? error.message
            : 'No se encontraron titulares estáticos disponibles. Conecta un backend de Vercel para cargar noticias en vivo.'
        );
      } else {
        showError(
          'No se pudo establecer conexión con el servidor. Verifica tu conexión a internet o que el backend esté activo.'
        );
      }
    } finally {
      state.isLoading = false;
    }
  }

  async function fetchApiEndpoint(url) {
    const response = await fetch(url);
    const contentType = response.headers.get('content-type') || '';
    let payload = {};
    let isJsonResponse = contentType.includes('application/json');

    try {
      payload = await response.json();
      if (payload && typeof payload === 'object') {
        isJsonResponse = isJsonResponse || typeof payload.status === 'string';
      }
    } catch {
      payload = {};
      isJsonResponse = false;
    }

    if (!response.ok || payload.status === 'error') {
      return {
        ok: false,
        status: response.status,
        isJsonResponse,
        errorMessage: payload.message || getFallbackErrorMessage(response.status),
      };
    }

    return {
      ok: true,
      payload,
    };
  }

  async function fetchStaticNews() {
    if (!state.q) {
      const response = await fetch(`./data/news/${state.country}-${state.category}.json`);
      if (!response.ok) {
        throw new Error(
          'No hay titulares estáticos disponibles en este despliegue. Conecta tu backend de Vercel para consultar noticias en vivo.'
        );
      }
      return response.json();
    }

    // Búsqueda local sobre todas las categorías del país seleccionado
    const responses = await Promise.allSettled(
      CATEGORY_KEYS.map(async (cat) => {
        const res = await fetch(`./data/news/${state.country}-${cat}.json`);
        if (!res.ok) return null;
        return res.json();
      })
    );

    const seen = new Set();
    const collected = [];
    let generatedAt = '';

    for (const entry of responses) {
      if (entry.status !== 'fulfilled' || !entry.value) continue;
      if (!generatedAt && entry.value.generatedAt) {
        generatedAt = entry.value.generatedAt;
      }
      const list = Array.isArray(entry.value.articles) ? entry.value.articles : [];
      for (const article of list) {
        const dedupeKey = (article.url || article.title || '').trim();
        if (!dedupeKey || seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);
        collected.push(article);
      }
    }

    if (collected.length === 0) {
      throw new Error(
        'No hay datos estáticos disponibles para buscar. Conecta tu backend de Vercel para realizar búsquedas en vivo.'
      );
    }

    const needle = normalizeSearchText(state.q);
    const filtered = collected.filter((article) => {
      const haystack = normalizeSearchText(
        `${article.title || ''} ${article.description || ''} ${(article.source && article.source.name) || ''}`
      );
      return haystack.includes(needle);
    });

    return {
      generatedAt,
      articles: filtered,
    };
  }

  function normalizeSearchText(value) {
    return String(value || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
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

  function updateHeaderSummary(mode = 'api') {
    const categoryLabel = CATEGORY_NAMES[state.category] || state.category;
    const countryLabel = COUNTRY_NAMES[state.country] || state.country.toUpperCase();

    if (state.q) {
      dom.feedTitle.textContent = `Resultados para "${state.q}"`;
      dom.feedSubtitle.textContent =
        mode === 'static'
          ? `Búsqueda en caché estática · País: ${countryLabel}`
          : `Categoría: ${categoryLabel} · País: ${countryLabel}`;
    } else {
      dom.feedTitle.textContent = `${categoryLabel} · ${countryLabel}`;
      dom.feedSubtitle.textContent =
        mode === 'static'
          ? 'Titulares principales (edición estática para GitHub Pages)'
          : 'Titulares principales actualizados vía News API';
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

  function formatDateTime(isoString) {
    if (!isoString) return '';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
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
