import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FaInbox,
  FaWhatsapp,
  FaEnvelope,
  FaPhone,
  FaTrash,
  FaEnvelopeOpen,
  FaBoxArchive,
  FaFileCsv,
  FaArrowLeft,
  FaCopy,
  FaNoteSticky,
  FaRegCircle,
  FaCircle,
} from 'react-icons/fa6';
import { useAdminCollection } from '../useAdminCollection';
import { useListFilter } from '../useListFilter';
import { PageHeader, SearchInput, FilterChips, EmptyState, Skeleton, MigrationNotice } from '../components/ui';
import { useConfirm, useToast } from '../components/Feedback';
import { refreshAdminAlerts } from '../useAdminAlerts';
import { STATUSES, statusOf, SOURCE_LABELS, REPLY_TEMPLATES, waNumber } from '../lib/crm';
import { timeAgo, formatDateTime, toCSV, downloadFile } from '../lib/format';

const FILTERS = {
  unread: (m) => !m.is_read,
  open: (m) => ['new', 'in_progress', 'quoted'].includes(statusOf(m).id),
  ...Object.fromEntries(STATUSES.map((s) => [s.id, (m) => statusOf(m).id === s.id])),
};

const FILTER_OPTIONS = [
  { id: 'all', label: 'Toutes' },
  { id: 'unread', label: 'Non lues' },
  { id: 'open', label: 'En cours' },
  { id: 'won', label: 'Gagnées' },
  { id: 'lost', label: 'Perdues' },
  { id: 'archived', label: 'Archivées' },
];

export default function MessagesInbox() {
  const { rows, loading, update, remove } = useAdminCollection('contact_messages', {
    orderBy: 'created_at',
    ascending: false,
    labels: { removed: 'Demande supprimée', updated: 'Demande mise à jour' },
  });
  const [params, setParams] = useSearchParams();
  const list = useListFilter(rows, { fields: ['name', 'email', 'phone', 'subject', 'message', 'notes'], filters: FILTERS });
  const [selected, setSelected] = useState(new Set());
  const [notes, setNotes] = useState('');
  const [template, setTemplate] = useState(REPLY_TEMPLATES[0].id);
  const confirm = useConfirm();
  const toast = useToast();

  const currentId = params.get('id');
  const current = rows.find((r) => String(r.id) === currentId) || null;
  const hasCrm = rows.length === 0 || 'status' in rows[0];

  // Filtre initial depuis l'URL (?status=won, ?status=unread…)
  useEffect(() => {
    const st = params.get('status');
    if (st && (FILTERS[st] || st === 'all')) list.setFilter(st);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Ouvrir une demande la marque comme lue.
  useEffect(() => {
    if (!current) return;
    setNotes(current.notes || '');
    if (!current.is_read) {
      update(current.id, { is_read: true }, { silent: true }).then(refreshAdminAlerts).catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentId, current?.id]);

  const open = (m) => {
    const next = new URLSearchParams(params);
    next.set('id', m.id);
    setParams(next, { replace: true });
  };
  const close = () => {
    const next = new URLSearchParams(params);
    next.delete('id');
    setParams(next, { replace: true });
  };

  const setStatus = async (m, status) => {
    await update(m.id, { status }, { silent: true });
    toast.success(`Statut : ${STATUSES.find((s) => s.id === status).label}`);
  };

  const saveNotes = async () => {
    if (!current || (current.notes || '') === notes) return;
    await update(current.id, { notes }, { silent: true });
    toast.success('Note enregistrée');
  };

  const onDelete = async (m) => {
    const ok = await confirm({ title: 'Supprimer cette demande ?', message: `La demande de ${m.name} sera supprimée définitivement.`, confirmLabel: 'Supprimer', danger: true });
    if (!ok) return;
    await remove(m.id);
    if (current?.id === m.id) close();
    refreshAdminAlerts();
  };

  const toggleSel = (id) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allSelected = list.filtered.length > 0 && list.filtered.every((m) => selected.has(m.id));

  const bulk = async (action) => {
    const ids = [...selected];
    if (!ids.length) return;
    if (action === 'delete') {
      const ok = await confirm({ title: `Supprimer ${ids.length} demande(s) ?`, message: 'Cette action est irréversible.', confirmLabel: 'Supprimer', danger: true });
      if (!ok) return;
      await Promise.all(ids.map((id) => remove(id, { silent: true })));
      toast.success(`${ids.length} demande(s) supprimée(s)`);
    } else if (action === 'read') {
      await Promise.all(ids.map((id) => update(id, { is_read: true }, { silent: true })));
      toast.success('Marquées comme lues');
    } else if (action === 'archive') {
      await Promise.all(ids.map((id) => update(id, { status: 'archived', is_read: true }, { silent: true })));
      toast.success(`${ids.length} demande(s) archivée(s)`);
    }
    setSelected(new Set());
    refreshAdminAlerts();
  };

  const exportCsv = () => {
    const data = selected.size ? rows.filter((r) => selected.has(r.id)) : list.filtered;
    downloadFile(
      `demandes-clients-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(data, [
        { label: 'Date', value: (r) => new Date(r.created_at).toLocaleString('fr-FR') },
        { label: 'Nom', key: 'name' },
        { label: 'Email', key: 'email' },
        { label: 'Téléphone', key: 'phone' },
        { label: 'Objet', key: 'subject' },
        { label: 'Message', key: 'message' },
        { label: 'Statut', value: (r) => statusOf(r).label },
        { label: 'Notes', key: 'notes' },
        { label: 'Origine', value: (r) => SOURCE_LABELS[r.source] || r.source },
      ])
    );
  };

  const reply = useMemo(() => {
    if (!current) return null;
    const tpl = REPLY_TEMPLATES.find((t) => t.id === template) || REPLY_TEMPLATES[0];
    const text = tpl.text(current);
    const wa = waNumber(current.phone);
    return {
      text,
      wa: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(text)}` : null,
      mail: current.email ? `mailto:${current.email}?subject=${encodeURIComponent(`Re : ${current.subject || 'votre demande'} — KN WEB & TECHNOLOGY`)}&body=${encodeURIComponent(text)}` : null,
    };
  }, [current, template]);

  const copy = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success('Copié dans le presse-papiers');
    } catch {
      toast.error('Copie impossible');
    }
  };

  return (
    <div className="adm-page">
      <PageHeader
        icon={FaInbox}
        title="Demandes clients"
        subtitle="Toutes les demandes envoyées depuis les formulaires du site. Suivez chaque prospect jusqu'à la signature."
        actions={
          <button className="btn btn-outline btn-sm" onClick={exportCsv} disabled={!rows.length}>
            <FaFileCsv size={12} /> Export {selected.size ? `(${selected.size})` : 'CSV'}
          </button>
        }
      />

      {!hasCrm && <MigrationNotice feature="Suivi des demandes (statut et notes)" />}

      <div className={`adm-inbox ${current ? 'has-current' : ''}`}>
        <div className="adm-inbox-list">
          <div className="adm-inbox-tools">
            <SearchInput value={list.query} onChange={list.setQuery} placeholder="Nom, email, téléphone, objet…" />
            <FilterChips value={list.filter} onChange={list.setFilter} options={FILTER_OPTIONS} counts={list.counts} />
            <div className="adm-bulk">
              <label className="adm-check">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() => setSelected(allSelected ? new Set() : new Set(list.filtered.map((m) => m.id)))}
                  aria-label="Tout sélectionner"
                />
              </label>
              {selected.size > 0 ? (
                <>
                  <span className="adm-bulk-count">{selected.size} sélectionnée(s)</span>
                  <button className="adm-icon-btn" title="Marquer comme lues" onClick={() => bulk('read')}>
                    <FaEnvelopeOpen size={12} />
                  </button>
                  {hasCrm && (
                    <button className="adm-icon-btn" title="Archiver" onClick={() => bulk('archive')}>
                      <FaBoxArchive size={12} />
                    </button>
                  )}
                  <button className="adm-icon-btn danger" title="Supprimer" onClick={() => bulk('delete')}>
                    <FaTrash size={12} />
                  </button>
                </>
              ) : (
                <span className="adm-bulk-count">{list.filtered.length} demande(s)</span>
              )}
            </div>
          </div>

          {loading ? (
            <Skeleton rows={6} />
          ) : list.filtered.length === 0 ? (
            <EmptyState icon={FaInbox} title={rows.length ? 'Aucun résultat' : 'Aucune demande pour le moment'} text={rows.length ? 'Essayez un autre filtre ou une autre recherche.' : 'Les messages envoyés via les formulaires du site arriveront ici.'} />
          ) : (
            <ul className="adm-inbox-items">
              {list.filtered.map((m) => {
                const st = statusOf(m);
                return (
                  <li key={m.id} className={`${!m.is_read ? 'is-unread' : ''} ${current?.id === m.id ? 'is-current' : ''}`}>
                    <label className="adm-check" onClick={(e) => e.stopPropagation()}>
                      <input type="checkbox" checked={selected.has(m.id)} onChange={() => toggleSel(m.id)} aria-label={`Sélectionner ${m.name}`} />
                    </label>
                    <button className="adm-inbox-item" onClick={() => open(m)}>
                      <span className="adm-inbox-row">
                        <strong>{m.name}</strong>
                        <em>{timeAgo(m.created_at)}</em>
                      </span>
                      <span className="adm-inbox-subject">{m.subject || 'Sans objet'}</span>
                      <span className="adm-inbox-preview">{m.message}</span>
                      {hasCrm && <span className={`adm-pill tone-${st.tone}`}>{st.label}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="adm-inbox-detail">
          {!current ? (
            <EmptyState icon={FaEnvelopeOpen} title="Sélectionnez une demande" text="Son contenu, vos notes et les modèles de réponse s'afficheront ici." />
          ) : (
            <article className="adm-msg">
              <header className="adm-msg-head">
                <button className="adm-icon-btn adm-msg-back" onClick={close} aria-label="Retour à la liste">
                  <FaArrowLeft size={12} />
                </button>
                <span className="adm-avatar is-lg">{(current.name || '?').slice(0, 1).toUpperCase()}</span>
                <div className="adm-msg-who">
                  <h3>{current.name}</h3>
                  <span>
                    {formatDateTime(current.created_at)} · {SOURCE_LABELS[current.source] || current.source || 'Site'}
                  </span>
                </div>
                <div className="adm-msg-actions">
                  <button
                    className="adm-icon-btn"
                    title={current.is_read ? 'Marquer comme non lue' : 'Marquer comme lue'}
                    onClick={() => {
                      update(current.id, { is_read: !current.is_read }, { silent: true }).then(refreshAdminAlerts);
                      if (current.is_read) close();
                    }}
                  >
                    {current.is_read ? <FaRegCircle size={12} /> : <FaCircle size={10} />}
                  </button>
                  <button className="adm-icon-btn danger" title="Supprimer" onClick={() => onDelete(current)}>
                    <FaTrash size={12} />
                  </button>
                </div>
              </header>

              <div className="adm-msg-contacts">
                {current.email && (
                  <a href={`mailto:${current.email}`}>
                    <FaEnvelope size={12} /> {current.email}
                  </a>
                )}
                {current.phone && (
                  <a href={`tel:${current.phone.replace(/\s/g, '')}`}>
                    <FaPhone size={11} /> {current.phone}
                  </a>
                )}
              </div>

              {hasCrm && (
                <div className="adm-msg-status">
                  <span className="adm-label">Étape</span>
                  <div className="adm-status-steps">
                    {STATUSES.map((s) => (
                      <button key={s.id} className={`adm-pill tone-${s.tone} ${statusOf(current).id === s.id ? 'is-active' : 'is-ghost'}`} onClick={() => setStatus(current, s.id)}>
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="adm-msg-body">
                <span className="adm-label">{current.subject || 'Message'}</span>
                <p>{current.message}</p>
              </div>

              {hasCrm && (
                <div className="adm-msg-notes">
                  <span className="adm-label">
                    <FaNoteSticky size={11} /> Notes internes (jamais visibles par le client)
                  </span>
                  <textarea value={notes} onChange={(e) => setNotes(e.target.value)} onBlur={saveNotes} rows={3} placeholder="Budget évoqué, date de rappel, prochaine étape…" />
                </div>
              )}

              <div className="adm-msg-reply">
                <span className="adm-label">Répondre avec un modèle</span>
                <div className="adm-chips">
                  {REPLY_TEMPLATES.map((t) => (
                    <button key={t.id} className={`adm-chip ${template === t.id ? 'is-active' : ''}`} onClick={() => setTemplate(t.id)}>
                      {t.label}
                    </button>
                  ))}
                </div>
                <pre className="adm-reply-preview">{reply.text}</pre>
                <div className="adm-reply-actions">
                  {reply.wa && (
                    <a className="btn btn-sm adm-btn-wa" href={reply.wa} target="_blank" rel="noreferrer" onClick={() => statusOf(current).id === 'new' && hasCrm && setStatus(current, 'in_progress')}>
                      <FaWhatsapp size={14} /> WhatsApp
                    </a>
                  )}
                  {reply.mail && (
                    <a className="btn btn-outline btn-sm" href={reply.mail} onClick={() => statusOf(current).id === 'new' && hasCrm && setStatus(current, 'in_progress')}>
                      <FaEnvelope size={12} /> Email
                    </a>
                  )}
                  <button className="btn btn-outline btn-sm" onClick={() => copy(reply.text)}>
                    <FaCopy size={12} /> Copier
                  </button>
                </div>
              </div>
            </article>
          )}
        </div>
      </div>
    </div>
  );
}
