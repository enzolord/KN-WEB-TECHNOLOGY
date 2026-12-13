import { Link, useNavigate } from 'react-router-dom';
import { FaPlus, FaPenToSquare, FaTrash, FaEye, FaCopy, FaNewspaper, FaTriangleExclamation } from 'react-icons/fa6';
import { useAdminCollection } from '../useAdminCollection';
import { useListFilter } from '../useListFilter';
import { ListToolbar } from '../components/ui';
import { useConfirmDelete } from '../components/Feedback';
import { blogCategories } from '../../data/blog';
import { formatDate, timeAgo } from '../lib/format';

function statusOf(row) {
  if (row.status !== 'published') return { id: 'draft', label: 'Brouillon', cls: 'off' };
  if (row.published_at && new Date(row.published_at).getTime() > Date.now()) return { id: 'scheduled', label: 'Programmé', cls: 'warn' };
  return { id: 'published', label: 'Publié', cls: 'ok' };
}

const FILTERS = {
  published: (r) => statusOf(r).id === 'published',
  scheduled: (r) => statusOf(r).id === 'scheduled',
  draft: (r) => statusOf(r).id === 'draft',
};

/** Points à corriger pour le référencement d'un article. */
function seoIssues(row) {
  const out = [];
  if (!row.image_url) out.push('pas d’image');
  if (!row.seo_description && !row.excerpt) out.push('pas de description Google');
  if ((row.content_md || '').split(/\s+/).filter(Boolean).length < 300) out.push('moins de 300 mots');
  return out;
}

export default function BlogManager() {
  const { rows, loading, remove, duplicate } = useAdminCollection('articles', {
    orderBy: 'created_at',
    ascending: false,
    labels: { removed: 'Article supprimé' },
  });
  const list = useListFilter(rows, { fields: ['title', 'excerpt', 'category', (r) => blogCategories[r.category]], filters: FILTERS });
  const confirmDelete = useConfirmDelete();
  const navigate = useNavigate();

  const onDelete = async (row) => {
    if (!(await confirmDelete(`Supprimer l'article « ${row.title} » ?`))) return;
    await remove(row.id);
  };

  const onDuplicate = async (row) => {
    const copy = await duplicate(row);
    if (copy?.id) navigate(`/admin/blog/${copy.id}`);
  };

  return (
    <div className="admin-panel">
      <div className="admin-panel-head">
        <h2>Blog &amp; actualités ({rows.length})</h2>
        <Link to="/admin/blog/new" className="btn btn-primary btn-sm">
          <FaPlus size={12} /> Nouvel article
        </Link>
      </div>
      <p className="adm-muted-small" style={{ marginBottom: '1rem' }}>
        Publiez régulièrement pour améliorer votre référencement Google. Un article peut être <strong>programmé</strong> pour une date future : il paraîtra tout seul.
      </p>

      <ListToolbar
        list={list}
        placeholder="Rechercher un article…"
        options={[
          { id: 'all', label: 'Tous' },
          { id: 'published', label: 'Publiés' },
          { id: 'scheduled', label: 'Programmés' },
          { id: 'draft', label: 'Brouillons' },
        ]}
      />

      {loading ? (
        <p className="admin-empty">Chargement…</p>
      ) : list.filtered.length === 0 ? (
        <div className="adm-empty">
          <span className="adm-empty-icon">
            <FaNewspaper size={22} />
          </span>
          <strong>{rows.length ? 'Aucun résultat' : 'Aucun article pour le moment'}</strong>
          {!rows.length && (
            <Link to="/admin/blog/new" className="btn btn-primary btn-sm">
              Écrire le premier article
            </Link>
          )}
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th></th>
                <th>Titre</th>
                <th>Catégorie</th>
                <th>Date</th>
                <th>Statut</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {list.filtered.map((row) => {
                const st = statusOf(row);
                const issues = st.id !== 'draft' ? seoIssues(row) : [];
                return (
                  <tr key={row.id}>
                    <td>{row.image_url ? <img src={row.image_url} className="admin-table-thumb" alt="" /> : <span className="adm-thumb-empty" />}</td>
                    <td style={{ maxWidth: 340 }}>
                      <Link to={`/admin/blog/${row.id}`} className="adm-row-title">
                        {row.title}
                      </Link>
                      <span className="adm-row-sub">
                        Modifié {timeAgo(row.updated_at || row.created_at)}
                        {issues.length > 0 && (
                          <span className="adm-seo-warn" title={`À améliorer : ${issues.join(', ')}`}>
                            <FaTriangleExclamation size={10} /> SEO : {issues.join(', ')}
                          </span>
                        )}
                      </span>
                    </td>
                    <td>{blogCategories[row.category] || row.category}</td>
                    <td style={{ fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{row.published_at ? formatDate(row.published_at) : '—'}</td>
                    <td>
                      <span className={`admin-badge ${st.cls}`}>{st.label}</span>
                    </td>
                    <td>
                      <div className="admin-row-actions">
                        {st.id === 'published' && (
                          <a className="admin-icon-btn" href={`/blog/${row.slug}`} target="_blank" rel="noreferrer" aria-label="Voir sur le site" title="Voir sur le site">
                            <FaEye size={13} />
                          </a>
                        )}
                        <button className="admin-icon-btn" onClick={() => onDuplicate(row)} aria-label="Dupliquer" title="Dupliquer en brouillon">
                          <FaCopy size={12} />
                        </button>
                        <Link className="admin-icon-btn" to={`/admin/blog/${row.id}`} aria-label="Modifier" title="Modifier">
                          <FaPenToSquare size={13} />
                        </Link>
                        <button className="admin-icon-btn danger" onClick={() => onDelete(row)} aria-label="Supprimer" title="Supprimer">
                          <FaTrash size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
