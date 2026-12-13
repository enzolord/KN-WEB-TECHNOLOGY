// Pays du visiteur, demandé une seule fois par onglet à /api/geo (fonction
// Vercel qui lit l'en-tête x-vercel-ip-country). Partagé entre le choix de la
// devise (CurrencyContext) et les statistiques de visites (analytics.js).
// Renvoie un code ISO à 2 lettres, ou null si l'information n'est pas fiable.

let pending = null;

export function getCountry({ timeout = 2500 } = {}) {
  if (pending) return pending;
  pending = new Promise((resolve) => {
    if (typeof fetch === 'undefined') return resolve(null);
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = setTimeout(() => {
      controller?.abort();
      resolve(null);
    }, timeout);
    fetch('/api/geo', { signal: controller?.signal, headers: { accept: 'application/json' } })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const c = data && typeof data.country === 'string' ? data.country.toUpperCase() : null;
        resolve(c && /^[A-Z]{2}$/.test(c) && c !== 'XX' ? c : null);
      })
      .catch(() => resolve(null))
      .finally(() => clearTimeout(timer));
  });
  return pending;
}
