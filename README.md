# NewsHub

Aplicación web de noticias desarrollada con **HTML, CSS y JavaScript puro**, compatible con **Vercel** (`/api/news`), **servidor Express local** (`server.js`) y **GitHub Pages** (`https://josmendezolg.github.io/NoticeWeb/`).

## Seguridad

La clave `NEWS_API_KEY` **nunca** se expone en el frontend.
- En **Vercel** y **local**, todas las peticiones pasan por `/api/news`, donde el servidor lee `process.env.NEWS_API_KEY` y la envía en la cabecera `X-Api-Key` hacia `https://newsapi.org/v2/top-headlines`.
- En **GitHub Pages**, el sitio funciona de forma estática mediante titulares generados en compilación (`npm run build:pages`) o conectándose de forma segura a tu backend desplegado en Vercel (gracias al soporte CORS en `/api/news`).

## Estructura del proyecto

```text
├── .github/
│   └── workflows/
│       └── pages.yml    # Despliegue automático a GitHub Pages
├── api/
│   └── news.js          # Función serverless de Vercel (con CORS habilitado)
├── public/
│   ├── index.html       # Interfaz principal de NewsHub (rutas relativas)
│   ├── style.css        # Estilos responsivos con modo claro/oscuro
│   ├── config.js        # URL opcional de backend Vercel para sitios estáticos
│   └── app.js           # Lógica de cliente (API local, Vercel remoto y modo estático)
├── scripts/
│   └── build-pages.js   # Genera _site/ con snapshot estático para GitHub Pages
├── server.js            # Servidor Express + dotenv para pruebas locales
├── package.json
├── .env.example
├── .gitignore
└── README.md
```

## Prueba en local

1. Instala las dependencias:
   ```bash
   npm install
   ```
2. Crea tu archivo `.env` a partir de `.env.example` y coloca tu clave real de [newsapi.org](https://newsapi.org/register):
   ```bash
   cp .env.example .env
   ```
3. Inicia el servidor local:
   ```bash
   npm start
   ```
4. Abre `http://localhost:3000` en tu navegador.

## Despliegue en Vercel

1. Sube el proyecto a GitHub, GitLab o Bitbucket (o usa `npx vercel`).
2. Importa el repositorio en [Vercel](https://vercel.com/new).
3. En **Settings → Environment Variables**, agrega:
   - **Name**: `NEWS_API_KEY`
   - **Value**: Tu clave de News API
   - *(Opcional)* **Name**: `ALLOWED_ORIGIN` (por defecto `*`, o especifica `https://josmendezolg.github.io`).
4. Haz clic en **Deploy**. Vercel servirá automáticamente `public/` como frontend y `api/news.js` en `/api/news`.

## Despliegue en GitHub Pages (`https://josmendezolg.github.io/NoticeWeb/`)

1. En tu repositorio de GitHub ve a **Settings → Pages**.
2. En **Build and deployment → Source**, selecciona **GitHub Actions**.
3. *(Opcional)* Si deseas que las noticias estáticas se generen usando News API, agrega `NEWS_API_KEY` en **Settings → Secrets and variables → Actions**. Si no lo agregas, el workflow genera automáticamente los titulares desde Google News RSS.
4. Haz push a `main` (o ejecuta manualmente el workflow **Deploy to GitHub Pages** en la pestaña **Actions**).
5. *(Opcional)* Para usar búsquedas en vivo desde GitHub Pages usando tu backend de Vercel:
   - Haz clic en **Conectar backend Vercel** en la página e ingresa la URL de tu despliegue en Vercel, o
   - Configura `apiBaseUrl` en `public/config.js`, o
   - Abre `https://josmendezolg.github.io/NoticeWeb/?api=https://tu-proyecto.vercel.app`.
