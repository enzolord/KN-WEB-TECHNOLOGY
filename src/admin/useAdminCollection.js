import { useCallback, useEffect, useState } from 'react';
import { fetchAll, insertRow, updateRow, deleteRow, swapOrder } from '../lib/crud';
import { useToast } from './components/Feedback';

function explain(err) {
  const msg = err?.message || String(err);
  if (/duplicate key|23505/i.test(msg)) return 'Cette valeur existe déjà (ex. un slug identique). Modifiez-la puis réessayez.';
  if (/JWT|session|not authenticated|401/i.test(msg)) return 'Votre session a expiré. Reconnectez-vous.';
  if (/Failed to fetch|NetworkError|network/i.test(msg)) return 'Connexion impossible. Vérifiez votre internet puis réessayez.';
  return `Erreur : ${msg}`;
}

function defaultCopy(x) {
  const out = { ...x };
  ['title', 'name', 'question', 'author_name'].forEach((k) => {
    if (typeof out[k] === 'string') out[k] = `${out[k]} (copie)`;
  });
  if (typeof out.slug === 'string') out.slug = `${out.slug}-copie-${Date.now().toString(36).slice(-4)}`;
  if (out.status === 'published') out.status = 'draft';
  return out;
}

export function useAdminCollection(table, { orderBy = 'sort_order', ascending = true, labels = {} } = {}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const toast = useToast();
  const L = { created: 'Élément ajouté', updated: 'Modifications enregistrées', removed: 'Élément supprimé', ...labels };

  const reload = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchAll(table, { orderBy, ascending });
      setRows(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [table, orderBy, ascending]);

  useEffect(() => {
    reload();
  }, [reload]);

  const sortRows = (list) =>
    orderBy === 'sort_order' ? [...list].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)) : list;

  const run = async (fn, okMsg, { silent = false } = {}) => {
    try {
      const out = await fn();
      if (!silent && okMsg) toast.success(okMsg);
      return out;
    } catch (err) {
      toast.error(explain(err));
      throw err;
    }
  };

  const create = (payload, opts) =>
    run(async () => {
      const row = await insertRow(table, payload);
      setRows((r) => (ascending || orderBy === 'sort_order' ? sortRows([...r, row]) : [row, ...r]));
      return row;
    }, L.created, opts);

  const update = (id, payload, opts) =>
    run(async () => {
      const row = await updateRow(table, id, payload);
      setRows((r) => r.map((x) => (x.id === id ? row : x)));
      return row;
    }, L.updated, opts);

  const remove = (id, opts) =>
    run(async () => {
      await deleteRow(table, id);
      setRows((r) => r.filter((x) => x.id !== id));
    }, L.removed, opts);

  /** Inverse un champ booléen (ex. is_active) avec un message clair. */
  const toggle = (row, field = 'is_active', messages = ['Affiché sur le site', 'Masqué du site']) =>
    update(row.id, { [field]: !row[field] }, { silent: true }).then((r) => {
      toast.success(r[field] ? messages[0] : messages[1]);
      return r;
    });

  /** Copie une ligne (sans id/dates), masquée, en fin de liste. */
  const duplicate = (row, transform = defaultCopy) => {
    // eslint-disable-next-line no-unused-vars
    const { id, created_at, updated_at, ...rest } = row;
    const copy = transform({ ...rest });
    if ('is_active' in copy) copy.is_active = false;
    if ('sort_order' in copy) copy.sort_order = Math.max(0, ...rows.map((r) => r.sort_order || 0)) + 1;
    return create(copy, { silent: true }).then((r) => {
      toast.success('Copie créée (masquée du site)');
      return r;
    });
  };

  const moveUp = async (id) => {
    const idx = rows.findIndex((r) => r.id === id);
    if (idx <= 0) return;
    await run(() => swapOrder(table, rows[idx], rows[idx - 1]), null);
    await reload();
  };

  const moveDown = async (id) => {
    const idx = rows.findIndex((r) => r.id === id);
    if (idx === -1 || idx >= rows.length - 1) return;
    await run(() => swapOrder(table, rows[idx], rows[idx + 1]), null);
    await reload();
  };

  return { rows, loading, error, reload, create, update, remove, toggle, duplicate, moveUp, moveDown };
}
