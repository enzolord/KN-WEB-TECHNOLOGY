import { useMemo, useState } from 'react';
import { FaEnvelopesBulk, FaFileCsv, FaTrash, FaCopy, FaPlus, FaUserPlus } from 'react-icons/fa6';
import { useAdminCollection } from '../useAdminCollection';
import { useListFilter } from '../useListFilter';
import { PageHeader, ListToolbar, EmptyState, Skeleton, MigrationNotice, StatCard, Card } from '../components/ui';
import { AreaChart } from '../components/charts';
import { useConfirm, useToast } from '../components/Feedback';
import Modal from '../components/Modal';
import { bucketByDay, daysAgo, formatDate, nf, toCSV, downloadFile, isMissingTable } from '../lib/format';

const SOURCES = { section: 'Section newsletter', footer: 'Pied de page', admin: 'Ajout manuel', site: 'Site' };

export default function SubscribersPage() {
  const { rows, loading, error, create, remove } = useAdminCollection('newsletter_subscribers', {
    orderBy: 'created_at',
    ascending: false,
    labels: { created: 'Abonné ajouté', removed: 'Abonné retiré' },
  });
  const list = useListFilter(rows, {
    fields: ['email', 'name'],
    filters: { month: (r) => new Date(r.created_at) >= daysAgo(29) },
  });
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ email: '', name: '' });
  const confirm = useConfirm();
  const toast = useToast();
  const missing = error && isMissingTable({ message: error });

  const chart = useMemo(() => {
    let total = rows.filter((r) => new Date(r.created_at) < daysAgo(89)).length;
    return bucketByDay(rows, 90).map((b) => {
      total += b.value;
      return { ...b, value: total };
    });
  }, [rows]);

  const exportCsv = () =>
    downloadFile(
      `abonnes-newsletter-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(list.filtered, [
        { label: 'Email', key: 'email' },
        { label: 'Nom', key: 'name' },
        { label: 'Inscrit le', value: (r) => new Date(r.created_at).toLocaleDateString('fr-FR') },
        { label: 'Origine', value: (r) => SOURCES[r.source] || r.source },
      ])
    );

  const copyAll = async () => {
    try {
      await navigator.clipboard.writeText(list.filtered.map((r) => r.email).join(', '));
      toast.success(`${list.filtered.length} adresse(s) copiée(s) — à coller dans le champ « Cci » de votre email`);
    } catch {
      toast.error('Copie impossible');
    }
  };

  const onDelete = async (r) => {
    if (!(await confirm({ title: 'Retirer cet abonné ?', message: `${r.email} ne recevra plus la newsletter.`, confirmLabel: 'Retirer', danger: true }))) return;
    await remove(r.id);
  };

  const onAdd = async (e) => {
    e.preventDefault();
    await create({ email: form.email.trim().toLowerCase(), name: form.name.trim() || null, source: 'admin' });
    setForm({ email: '', name: '' });
    setAdding(false);
  };

  return (
    <div className="adm-page">
      <PageHeader
        icon={FaEnvelopesBulk}
        title="Abonnés newsletter"
        subtitle="Les personnes inscrites via le site. Exportez la liste pour l'importer dans votre outil d'emailing (Brevo, Mailchimp…)."
        actions={
          <>
            <button className="btn btn-outline btn-sm" onClick={copyAll} disabled={!list.filtered.length}>
              <FaCopy size={12} /> Copier les emails
            </button>
            <button className="btn btn-outline btn-sm" onClick={exportCsv} disabled={!list.filtered.length}>
              <FaFileCsv size={12} /> Export CSV
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => setAdding(true)} disabled={missing}>
              <FaPlus size={11} /> Ajouter
            </button>
          </>
        }
      />

      {missing && <MigrationNotice feature="Abonnés newsletter" />}

      <div className="adm-stats adm-stats-3">
        <StatCard label="Abonnés au total" icon={FaEnvelopesBulk} loading={loading} value={nf(rows.length)} />
        <StatCard label="Nouveaux (30 jours)" icon={FaUserPlus} tone="ok" loading={loading} value={nf(list.counts.month)} />
        <StatCard label="Nouveaux (7 jours)" icon={FaUserPlus} tone="accent" loading={loading} value={nf(rows.filter((r) => new Date(r.created_at) >= daysAgo(6)).length)} />
      </div>

      {rows.length > 0 && (
        <Card title="Croissance sur 90 jours">
          <AreaChart data={chart} unit="abonné(s)" height={180} />
        </Card>
      )}

      <section className="adm-card">
        <ListToolbar
          list={list}
          placeholder="Rechercher un email ou un nom…"
          options={[
            { id: 'all', label: 'Tous' },
            { id: 'month', label: '30 derniers jours' },
          ]}
        />
        {loading ? (
          <Skeleton />
        ) : list.filtered.length === 0 ? (
          <EmptyState icon={FaEnvelopesBulk} title={rows.length ? 'Aucun résultat' : 'Pas encore d’abonné'} text="Les inscriptions faites sur le site apparaîtront ici automatiquement." />
        ) : (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Email</th>
                  <th>Nom</th>
                  <th>Origine</th>
                  <th>Inscrit le</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {list.filtered.map((r) => (
                  <tr key={r.id}>
                    <td>
                      <a href={`mailto:${r.email}`}>{r.email}</a>
                    </td>
                    <td>{r.name || <span className="adm-faint">—</span>}</td>
                    <td>
                      <span className="admin-badge">{SOURCES[r.source] || r.source}</span>
                    </td>
                    <td>{formatDate(r.created_at)}</td>
                    <td>
                      <div className="admin-row-actions">
                        <button className="admin-icon-btn danger" onClick={() => onDelete(r)} aria-label="Retirer">
                          <FaTrash size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <Modal open={adding} onClose={() => setAdding(false)} title="Ajouter un abonné">
        <form onSubmit={onAdd}>
          <div className="form-group">
            <label>Email *</label>
            <input type="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="form-group">
            <label>Nom</label>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </div>
          <p className="adm-muted-small">Ajoutez uniquement des personnes qui ont accepté de recevoir vos emails.</p>
          <div className="admin-modal-foot" style={{ padding: 0, border: 'none' }}>
            <button type="button" className="btn btn-outline" onClick={() => setAdding(false)}>
              Annuler
            </button>
            <button type="submit" className="btn btn-primary">
              Ajouter
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
