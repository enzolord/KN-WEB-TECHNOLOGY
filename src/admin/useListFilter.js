import { useMemo, useState } from 'react';
import { normalize } from './lib/format';

/**
 * Recherche + filtre pour les tableaux de l'admin.
 * fields : champs texte où chercher ; filters : { id: (row) => bool }.
 */
export function useListFilter(rows, { fields = [], filters = {} } = {}) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = normalize(query.trim());
    const fn = filters[filter];
    return rows.filter((r) => {
      if (fn && !fn(r)) return false;
      if (!q) return true;
      return fields.some((f) => normalize(typeof f === 'function' ? f(r) : r[f]).includes(q));
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows, query, filter]);

  const counts = useMemo(() => {
    const c = { all: rows.length };
    Object.entries(filters).forEach(([k, fn]) => {
      c[k] = rows.filter(fn).length;
    });
    return c;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  return { query, setQuery, filter, setFilter, filtered, counts, isFiltering: Boolean(query.trim()) || filter !== 'all' };
}

/** Filtres de visibilité communs aux tables avec is_active. */
export const visibilityFilters = {
  visible: (r) => r.is_active !== false,
  hidden: (r) => r.is_active === false,
};
