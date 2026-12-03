'use strict';

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT_DIR, 'public');
const OUTPUT_DIR = path.join(ROOT_DIR, '_site');
const DATA_DIR = path.join(OUTPUT_DIR, 'data', 'news');

const COUNTRIES = {
  us: { hl: 'en-US', gl: 'US', ceid: 'US:en' },
  mx: { hl: 'es-419', gl: 'MX', ceid: 'MX:es-419' },
  co: { hl: 'es-419', gl: 'CO', ceid: 'CO:es-419' },
  ar: { hl: 'es-419', gl: 'AR', ceid: 'AR:es-419' },
  es: { hl: 'es', gl: 'ES', ceid: 'ES:es' },
};

const CATEGORIES = [
  'general',
  'business',
  'technology',
  'science',
  'health',
  'sports',
  'entertainment',
];

const GOOGLE_TOPIC_BY_CATEGORY = {
  business: 'BUSINESS',
  technology: 'TECHNOLOGY',
  science: 'SCIENCE',
  health: 'HEALTH',
  sports: 'SPORTS',
  entertainment: 'ENTERTAINMENT',
};

const HTML_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

function decodeEntities(text) {
  if (!text) return '';
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#(\d+);/g, (_m, dec) => String.fromCodePoint(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&([a-zA-Z]+);/g, (match, name) => HTML_ENTITIES[name] || match);
}

function extractTag(block, tagName) {
  const regex = new RegExp(`<${tagName}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tagName}>`, 'i');
  const match = block.match(regex);
  return match ? decodeEntities(match[1]).trim() : '';
}

function stripTrailingSource(title, sourceName) {
  if (!title || !sourceName) return title;
  const suffix = ` - ${sourceName}`;
  if (title.endsWith(suffix)) {
    return title.slice(0, -suffix.length).trim();
  }
  return title;
}

function toIsoDate(rawDate) {
  if (!rawDate) return new Date().toISOString();
  const parsed = new Date(rawDate);
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString();
}

function parseGoogleRss(xmlText) {
  const items = [];
  const itemMatches = xmlText.match(/<item>[\s\S]*?<\/item>/g) || [];

  for (const itemXml of itemMatches.slice(0, 24)) {
    const rawTitle = extractTag(itemXml, 'title');
    const url = extractTag(itemXml, 'link');
    const sourceName = extractTag(itemXml, 'source') || 'Google News';
    const pubDate = extractTag(itemXml, 'pubDate');
    const title = stripTrailingSource(rawTitle, sourceName);

    if (!title || !url) continue;

    items.push({
      source: { id: null, name: sourceName },
      author: null,
      title,
      description: `Titular publicado por ${sourceName}. Haz clic en "Leer más" para abrir la noticia original.`,
      url,
      urlToImage: null,
      publishedAt: toIsoDate(pubDate),
      content: null,
    });
  }

  return items;
}

function buildRssUrl(country, category) {
  const locale = COUNTRIES[country];
  const query = `hl=${encodeURIComponent(locale.hl)}&gl=${encodeURIComponent(locale.gl)}&ceid=${encodeURIComponent(locale.ceid)}`;
  const topic = GOOGLE_TOPIC_BY_CATEGORY[category];
  if (!topic) {
    return `https://news.google.com/rss?${query}`;
  }
  return `https://news.google.com/rss/headlines/section/topic/${topic}?${query}`;
}

async function fetchFromNewsApi(country, category, apiKey) {
  const params = new URLSearchParams({
    country,
    category,
    pageSize: '24',
  });
  const response = await fetch(`https://newsapi.org/v2/top-headlines?${params.toString()}`, {
    headers: {
      'X-Api-Key': apiKey,
      'User-Agent': 'NewsHub-PagesBuilder/1.0',
    },
    signal: AbortSignal.timeout(10000),
  });

  if (!response.ok) {
    throw new Error(`NewsAPI HTTP ${response.status}`);
  }

  const payload = await response.json();
  if (payload.status !== 'ok' || !Array.isArray(payload.articles)) {
    throw new Error(payload.message || 'Respuesta inválida de NewsAPI');
  }

  return {
    provider: 'newsapi',
    articles: payload.articles,
  };
}

async function fetchFromRss(country, category) {
  const rssUrl = buildRssUrl(country, category);
  const response = await fetch(rssUrl, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (compatible; NewsHub-PagesBuilder/1.0)',
    },
    signal: AbortSignal.timeout(12000),
  });

  if (!response.ok) {
    throw new Error(`RSS HTTP ${response.status}`);
  }

  const xml = await response.text();
  return {
    provider: 'rss',
    articles: parseGoogleRss(xml),
  };
}

async function fetchFeed(country, category, apiKey) {
  if (apiKey) {
    try {
      return await fetchFromNewsApi(country, category, apiKey);
    } catch (err) {
      console.warn(`[build-pages] NewsAPI falló para ${country}/${category} (${err.message}); usando RSS.`);
    }
  }

  try {
    return await fetchFromRss(country, category);
  } catch (err) {
    console.warn(`[build-pages] RSS falló para ${country}/${category}: ${err.message}`);
    return { provider: 'none', articles: [] };
  }
}

async function runWithConcurrency(tasks, limit) {
  const results = [];
  let index = 0;

  async function worker() {
    while (index < tasks.length) {
      const current = index++;
      results[current] = await tasks[current]();
    }
  }

  await Promise.all(Array.from({ length: Math.min(limit, tasks.length) }, worker));
  return results;
}

async function build() {
  const apiKey = (process.env.NEWS_API_KEY || '').trim();

  fs.rmSync(OUTPUT_DIR, { recursive: true, force: true });
  fs.cpSync(PUBLIC_DIR, OUTPUT_DIR, { recursive: true });
  fs.mkdirSync(DATA_DIR, { recursive: true });

  // Evita que Jekyll ignore archivos o carpetas en GitHub Pages
  fs.writeFileSync(path.join(OUTPUT_DIR, '.nojekyll'), '');

  const generatedAt = new Date().toISOString();
  const tasks = [];

  for (const country of Object.keys(COUNTRIES)) {
    for (const category of CATEGORIES) {
      tasks.push(async () => {
        const result = await fetchFeed(country, category, apiKey);
        const filePath = path.join(DATA_DIR, `${country}-${category}.json`);
        const payload = {
          status: 'ok',
          provider: result.provider,
          generatedAt,
          country,
          category,
          totalResults: result.articles.length,
          articles: result.articles,
        };
        fs.writeFileSync(filePath, JSON.stringify(payload));
        return { country, category, provider: result.provider, count: result.articles.length };
      });
    }
  }

  const summary = await runWithConcurrency(tasks, 5);
  const totalArticles = summary.reduce((acc, item) => acc + item.count, 0);

  fs.writeFileSync(
    path.join(OUTPUT_DIR, 'data', 'meta.json'),
    JSON.stringify({
      generatedAt,
      feeds: summary.length,
      totalArticles,
      usedNewsApiKey: Boolean(apiKey),
    }, null, 2)
  );

  console.log(
    `[build-pages] Sitio generado en _site/ (${summary.length} feeds, ${totalArticles} artículos).`
  );
}

build().catch((err) => {
  console.error('[build-pages] Error al construir GitHub Pages:', err);
  process.exitCode = 1;
});
