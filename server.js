require('dotenv').config();

const path = require('path');
const express = require('express');
const newsHandler = require('./api/news');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const PUBLIC_DIR = path.join(__dirname, 'public');

// Misma lógica que la función serverless de Vercel en /api/news
app.all('/api/news', newsHandler);

// Archivos estáticos del frontend
app.use(express.static(PUBLIC_DIR));

app.get('*', (_req, res) => {
  res.sendFile(path.join(PUBLIC_DIR, 'index.html'));
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`NewsHub ejecutándose en http://localhost:${PORT}`);
  });
}

module.exports = app;
