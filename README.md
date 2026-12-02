# NewsHub

Aplicación web de noticias desarrollada con **HTML, CSS y JavaScript puro**, conectada a **News API (`newsapi.org`)** mediante una función serverless de Vercel (`/api/news`) y un servidor Express local (`server.js`) para desarrollo.

## Seguridad

La clave `NEWS_API_KEY` **nunca** se expone en el frontend. Todas las peticiones pasan por `/api/news`, donde el servidor lee `process.env.NEWS_API_KEY` y la envía en la cabecera `X-Api-Key` hacia `https://newsapi.org/v2/top-headlines`.

## Estructura del proyecto

```text
├── api/
│   └── news.js          # Función serverless de Vercel
├── public/
│   ├── index.html       # Interfaz principal de NewsHub
│   ├── style.css        # Estilos responsivos con modo claro/oscuro
│   └── app.js           # Lógica de cliente (fetch a /api/news)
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
4. Haz clic en **Deploy**. Vercel servirá automáticamente `public/` como frontend y `api/news.js` en `/api/news`.
