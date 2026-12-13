import { getSupabase } from '../../lib/supabaseClient';
import { isMissingTable } from './format';

/** Exécute une requête Supabase sans jamais lever d'erreur. */
export async function safe(build) {
  try {
    const sb = await getSupabase();
    const { data, error, count } = await build(sb);
    if (error) return { data: [], count: 0, error, missing: isMissingTable(error) };
    return { data: data || [], count: count ?? (data ? data.length : 0), error: null, missing: false };
  } catch (error) {
    return { data: [], count: 0, error, missing: false };
  }
}

/** Récupère toutes les lignes (pagination par 1000, limite de sécurité). */
export async function fetchPaged(build, max = 20000) {
  const sb = await getSupabase();
  const out = [];
  for (let from = 0; from < max; from += 1000) {
    const { data, error } = await build(sb).range(from, from + 999);
    if (error) return { data: out, error, missing: isMissingTable(error) };
    out.push(...(data || []));
    if (!data || data.length < 1000) break;
  }
  return { data: out, error: null, missing: false };
}
