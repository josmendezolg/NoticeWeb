// Configuración opcional para despliegues estáticos (como GitHub Pages).
// Si despliegas también el backend en Vercel, puedes colocar aquí su URL base:
//   apiBaseUrl: 'https://tu-proyecto.vercel.app'
// Déjalo vacío ('') para usar /api/news en Vercel/local y el modo estático en GitHub Pages.
window.NEWSHUB_CONFIG = Object.assign(
  {
    apiBaseUrl: 'https://noticias-web-theta.vercel.app',
  },
  window.NEWSHUB_CONFIG || {}
);
