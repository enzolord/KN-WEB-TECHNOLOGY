import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FaPlus, FaPenToSquare, FaTrash, FaArrowUp, FaArrowDown, FaCopy } from 'react-icons/fa6';
import { useAdminCollection } from '../useAdminCollection';
import Modal from '../components/Modal';
import { ListToolbar, VisibilityToggle, VISIBILITY_OPTIONS } from '../components/ui';
import { useListFilter, visibilityFilters } from '../useListFilter';
import { useConfirmDelete } from '../components/Feedback';
import ImageUploadField from '../components/ImageUploadField';

const emptyForm = { name: '', logo_url: '', link: '', is_active: true };

export default function PartnersManager() {
  const { rows, loading, toggle, duplicate, create, update, remove, moveUp, moveDown } = useAdminCollection('partners');
  const list = useListFilter(rows, { fields: ['name', 'link'], filters: visibilityFilters });
  const confirmDelete = useConfirmDelete();
  const [params, setParams] = useSearchParams();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };
  const openEdit = (row) => {
    setEditing(row);
    setForm({ ...emptyForm, ...row });
    setModalOpen(true);
  };
  const setField = (key, val) => setForm((f) => ({ ...f, [key]: val }));

  const onSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) await update(editing.id, form);
      else await create({ ...form, sort_order: rows.length + 1 });
      setModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (row) => {
    if (!(await confirmDelete(`Retirer le logo "${row.name}" ?`))) return;
    await remove(row.id);
  };

  // Ouverture directe depuis le menu « Nouveau » (?new=1) ou la recherche (?edit=id).
  useEffect(() => {
    if (loading) return;
    const id = params.get('edit');
    if (params.get('new')) openCreate();
    else if (id) {
      const r = rows.find((x) => String(x.id) === id);
      if (r) openEdit(r);
    }
    if (params.get('new') || id) setParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, params]);

  return (
    <div>
      <div className="admin-panel">
        <div className="admin-panel-head">
          <h2>Partenaires / logos de confiance ({rows.length})</h2>
          <button className="btn btn-primary btn-sm" onClick={openCreate}>
            <FaPlus size={12} /> Ajouter un logo
          </button>
        </div>
        <p className="admin-empty" style={{ marginBottom: '1rem' }}>
          Ces logos s'affichent sur la page d'accueil ("Ils nous font confiance"). À partir de 5 logos, ils
          défilent automatiquement.
        </p>
        <ListToolbar list={list} options={VISIBILITY_OPTIONS} placeholder="Rechercher un partenaire…" />
        {loading ? (
          <p className="admin-empty">Chargement…</p>
        ) : list.filtered.length === 0 ? (
          <p className="admin-empty">{rows.length ? 'Aucun résultat pour cette recherche.' : 'Aucun partenaire pour le moment.'}</p>
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th></th>
                  <th>Nom</th>
                  <th>Statut</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.filtered.map((row, i) => (
                  <tr key={row.id}>
                    <td>{row.logo_url && <img src={row.logo_url} className="admin-table-thumb" alt="" />}</td>
                    <td>
                      <strong>{row.name}</strong>
                    </td>
                    <td>
                      <VisibilityToggle active={row.is_active} onToggle={() => toggle(row)} />
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        <button className="admin-icon-btn" onClick={() => moveUp(row.id)} disabled={list.isFiltering || i === 0}>
                          <FaArrowUp size={12} />
                        </button>
                        <button
                          className="admin-icon-btn"
                          onClick={() => moveDown(row.id)}
                          disabled={list.isFiltering || i === list.filtered.length - 1}
                        >
                          <FaArrowDown size={12} />
                        </button>
                        <button className="admin-icon-btn" onClick={() => duplicate(row)} title="Dupliquer" aria-label="Dupliquer">
                          <FaCopy size={12} />
                        </button>
                        <button className="admin-icon-btn" onClick={() => openEdit(row)}>
                          <FaPenToSquare size={13} />
                        </button>
                        <button className="admin-icon-btn danger" onClick={() => onDelete(row)}>
                          <FaTrash size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title={editing ? 'Modifier le partenaire' : 'Nouveau partenaire'}>
        <form onSubmit={onSubmit}>
          <div className="form-group">
            <label>Nom de l'entreprise *</label>
            <input required value={form.name} onChange={(e) => setField('name', e.target.value)} />
          </div>
          <ImageUploadField label="Logo" value={form.logo_url} onChange={(v) => setField('logo_url', v)} folder="partners" />
          <div className="form-group">
            <label>Lien (optionnel)</label>
            <input value={form.link} onChange={(e) => setField('link', e.target.value)} placeholder="https://…" />
          </div>
          <div className="admin-checkbox-row">
            <input
              type="checkbox"
              id="partner-active"
              checked={form.is_active}
              onChange={(e) => setField('is_active', e.target.checked)}
            />
            <label htmlFor="partner-active">Visible sur le site</label>
          </div>
          <div className="admin-modal-foot" style={{ padding: 0, border: 'none', marginTop: 0 }}>
            <button type="button" className="btn btn-outline" onClick={() => setModalOpen(false)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
