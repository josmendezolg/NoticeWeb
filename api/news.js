const NEWS_API_URL = 'https://newsapi.org/v2/top-headlines';

const ALLOWED_COUNTRIES = new Set(['us', 'mx', 'co', 'ar', 'es']);
const ALLOWED_CATEGORIES = new Set([
  'general',
  'business',
  'technology',
  'science',
  'health',
  'sports',
  'entertainment',
]);

const FRIENDLY_HTTP_ERRORS = {
  401: 'API key inválida o no autorizada. Verifica la variable de entorno NEWS_API_KEY.',
  426: 'Tu plan actual de News API requiere actualización para realizar esta solicitud (error 426).',
  429: 'Has alcanzado el límite de solicitudes de News API (error 429). Intenta nuevamente más tarde.',
};

function setCorsHeaders(res) {
  const allowedOrigin = (process.env.ALLOWED_ORIGIN || '*').trim() || '*';
  res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (allowedOrigin !== '*') {
    res.setHeader('Vary', 'Origin');
  }
}

/**
 * Función serverless de Vercel (y reutilizada por server.js en local).
 * Consulta https://newsapi.org/v2/top-headlines sin exponer NEWS_API_KEY en el frontend.
 */
module.exports = async function handler(req, res) {
  setCorsHeaders(res);

  if (req.method === 'OPTIONS') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.status(204).end();
  }

  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET, OPTIONS');
    return res.status(405).json({
      status: 'error',
      code: 'method_not_allowed',
      message: 'Método no permitido. Usa GET.',
    });
  }

  const apiKey = process.env.NEWS_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return res.status(500).json({
      status: 'error',
      code: 'missing_api_key',
      message: 'Falta configurar la variable de entorno NEWS_API_KEY en el servidor.',
    });
  }

  const query = req.query || {};
  const rawCountry = typeof query.country === 'string' ? query.country.trim().toLowerCase() : '';
  const rawCategory = typeof query.category === 'string' ? query.category.trim().toLowerCase() : '';
  const rawSearch = typeof query.q === 'string' ? query.q.trim() : '';

  const params = new URLSearchParams();

  if (rawCountry) {
    if (!ALLOWED_COUNTRIES.has(rawCountry)) {
      return res.status(400).json({
        status: 'error',
        code: 'invalid_country',
        message: 'País no soportado. Opciones válidas: us, mx, co, ar, es.',
      });
    }
    params.set('country', rawCountry);
  }

  if (rawCategory) {
    if (!ALLOWED_CATEGORIES.has(rawCategory)) {
      return res.status(400).json({
        status: 'error',
        code: 'invalid_category',
        message: 'Categoría no válida.',
      });
    }
    params.set('category', rawCategory);
  }

  if (rawSearch) {
    params.set('q', rawSearch);
  }

  // NewsAPI requiere al menos country, category o q en top-headlines
  if (!params.has('country') && !params.has('q')) {
    params.set('country', 'us');
  }

  params.set('pageSize', '24');

  const targetUrl = `${NEWS_API_URL}?${params.toString()}`;

  try {
    const upstreamResponse = await fetch(targetUrl, {
      method: 'GET',
      headers: {
        'X-Api-Key': apiKey.trim(),
        'User-Agent': 'NewsHub-Serverless/1.0',
      },
      signal: AbortSignal.timeout(10000),
    });

    let data = {};
    try {
      data = await upstreamResponse.json();
    } catch {
      data = {};
    }

    if (!upstreamResponse.ok) {
      res.setHeader('Cache-Control', 'no-store');
      const friendlyMessage =
        FRIENDLY_HTTP_ERRORS[upstreamResponse.status] ||
        data.message ||
        `Error inesperado de News API (código ${upstreamResponse.status}).`;

      return res.status(upstreamResponse.status).json({
        status: 'error',
        code: data.code || `http_${upstreamResponse.status}`,
        message: friendlyMessage,
      });
    }

    res.setHeader('Cache-Control', 's-maxage=120, stale-while-revalidate=300');
    return res.status(200).json(data);
  } catch (error) {
    const isTimeout = error && error.name === 'TimeoutError';
    res.setHeader('Cache-Control', 'no-store');
    return res.status(isTimeout ? 504 : 502).json({
      status: 'error',
      code: isTimeout ? 'upstream_timeout' : 'upstream_error',
      message: isTimeout
        ? 'News API tardó demasiado en responder. Intenta de nuevo.'
        : 'No se pudo conectar con News API en este momento.',
    });
  }
};
