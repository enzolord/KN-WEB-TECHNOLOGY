// Lectures et envois du site public vers Supabase, en simple fetch : les
// visiteurs n'ont pas à télécharger le SDK (~55 Ko), réservé à /admin.
import { url, anonKey } from './supabaseClient';

const CACHE_MS = 30_000;
const cache = new Map();

async function request(path, options = {}) {
  const res = await fetch(`${url.replace(/\/+$/, '')}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: anonKey, Authorization: `Bearer ${anonKey}`, ...options.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw Object.assign(new Error(body.message || `Supabase ${res.status}`), { code: body.code });
  }
  return res;
}

/**
 * Lit une table. Les composants qui demandent la même chose partagent une
 * seule requête, réutilisée pendant 30 secondes.
 */
export function publicSelect(table, params = {}) {
  const path = `${table}?${new URLSearchParams({ select: '*', ...params })}`;
  const hit = cache.get(path);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.promise;
  const promise = request(path).then((res) => res.json());
  cache.set(path, { at: Date.now(), promise });
  promise.catch(() => cache.delete(path));
  return promise;
}

/** Ajoute une ligne. L'erreur éventuelle porte le `code` PostgreSQL. */
export async function publicInsert(table, row) {
  await request(table, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Prefer: 'return=minimal' },
    body: JSON.stringify(row),
  });
}
