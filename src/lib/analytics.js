// Statistiques de visites maison, respectueuses de la vie privée :
//  - aucun cookie, aucun stockage dans le navigateur, aucune adresse IP ;
//  - seulement : page vue, site d'origine (domaine), pays, type d'appareil,
//    langue, et un identifiant de visite aléatoire gardé en mémoire le temps
//    de l'onglet (il disparaît au rechargement) ;
//  - ignorés : robots, pages /admin, aperçus locaux.
// Les données vont dans la table Supabase « page_views » (voir
// supabase/update-dashboard-v2.sql). Si la table n'existe pas, rien ne casse.
import { getSupabase, isSupabaseConfigured } from './supabaseClient';
import { getCountry } from './geo';

const BOT_RE = /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|whatsapp|bingpreview|google-inspectiontool/i;
const visitId = Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
let lastPath = null;
let disabled = false;

function deviceType() {
  const w = window.innerWidth || 1024;
  if (w < 640) return 'mobile';
  if (w < 1024) return 'tablet';
  return 'desktop';
}

function referrerHost() {
  try {
    if (!document.referrer) return null;
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    if (host === window.location.hostname.replace(/^www\./, '')) return null; // navigation interne
    return host.slice(0, 200);
  } catch {
    return null;
  }
}

function shouldSkip(path) {
  if (disabled || !isSupabaseConfigured || typeof window === 'undefined') return true;
  if (path.startsWith('/admin')) return true;
  if (BOT_RE.test(navigator.userAgent || '')) return true;
  if (navigator.webdriver) return true;
  // Administrateur connecté (session Supabase présente) : on ne compte pas ses visites.
  try {
    for (let i = 0; i < localStorage.length; i += 1) {
      if (/^sb-.+-auth-token$/.test(localStorage.key(i) || '')) return true;
    }
  } catch {
    /* stockage indisponible */
  }
  const h = window.location.hostname;
  if (h === 'localhost' || h === '127.0.0.1' || h.endsWith('.local')) return true;
  return false;
}

export async function trackPageView(path, lang) {
  if (shouldSkip(path) || path === lastPath) return;
  const first = lastPath === null;
  lastPath = path;
  try {
    const [supabase, country] = await Promise.all([getSupabase(), getCountry()]);
    const { error } = await supabase.from('page_views').insert({
      path: path.slice(0, 300),
      referrer: first ? referrerHost() : null,
      country,
      device: deviceType(),
      lang: (lang || 'fr').slice(0, 5),
      session_id: visitId,
    });
    // Table absente (SQL pas encore exécuté) : on arrête d'essayer.
    if (error && /page_views|relation|schema cache/i.test(error.message || '')) disabled = true;
  } catch {
    /* les statistiques ne doivent jamais gêner la navigation */
  }
}
