// Palette de commandes (Ctrl+K / ⌘K) : aller à une page, créer un contenu,
// ou retrouver un article, un projet, un service ou une demande client.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { FaMagnifyingGlass, FaPlus, FaArrowRight, FaNewspaper, FaBriefcase, FaLayerGroup, FaInbox, FaArrowUpRightFromSquare, FaMoon } from 'react-icons/fa6';
import { NAV_ITEMS, QUICK_CREATE } from '../nav';
import { getSupabase } from '../../lib/supabaseClient';
import { normalize } from '../lib/format';
import { useTheme } from '../../context/ThemeContext';

export default function CommandPalette({ open, onClose }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const [records, setRecords] = useState([]);
  const inputRef = useRef(null);
  const listRef = useRef(null);
  const navigate = useNavigate();
  const theme = useTheme() || {};

  useEffect(() => {
    if (!open) return;
    setQ('');
    setActive(0);
    setTimeout(() => inputRef.current?.focus(), 30);
    (async () => {
      try {
        const sb = await getSupabase();
        const [a, p, s, m] = await Promise.all([
          sb.from('articles').select('id,title,status').order('created_at', { ascending: false }).limit(60),
          sb.from('projects').select('id,title').limit(60),
          sb.from('services').select('id,title').limit(40),
          sb.from('contact_messages').select('id,name,subject').order('created_at', { ascending: false }).limit(60),
        ]);
        setRecords([
          ...(a.data || []).map((r) => ({ id: `a${r.id}`, label: r.title, hint: 'Article', icon: FaNewspaper, to: `/admin/blog/${r.id}` })),
          ...(p.data || []).map((r) => ({ id: `p${r.id}`, label: r.title, hint: 'Projet', icon: FaBriefcase, to: `/admin/projects?edit=${r.id}` })),
          ...(s.data || []).map((r) => ({ id: `s${r.id}`, label: r.title, hint: 'Service', icon: FaLayerGroup, to: `/admin/services?edit=${r.id}` })),
          ...(m.data || []).map((r) => ({ id: `m${r.id}`, label: `${r.name}${r.subject ? ` — ${r.subject}` : ''}`, hint: 'Demande', icon: FaInbox, to: `/admin/messages?id=${r.id}` })),
        ]);
      } catch {
        setRecords([]);
      }
    })();
  }, [open]);

  const sections = useMemo(() => {
    const n = normalize(q.trim());
    const match = (s) => !n || normalize(s).includes(n);
    const pages = NAV_ITEMS.filter((i) => match(i.label) || match(i.group)).map((i) => ({ id: i.to, label: i.label, hint: i.group, icon: i.icon, to: i.to }));
    const creates = QUICK_CREATE.filter((c) => match(`nouveau ${c.label} créer ajouter`)).map((c) => ({ id: `new${c.to}`, label: `Nouveau : ${c.label}`, icon: FaPlus, to: c.to }));
    const actions = [
      { id: 'site', label: 'Voir le site public', icon: FaArrowUpRightFromSquare, run: () => window.open('/', '_blank') },
      ...(theme.toggleTheme ? [{ id: 'theme', label: 'Basculer clair / sombre', icon: FaMoon, run: theme.toggleTheme }] : []),
    ].filter((a) => match(a.label));
    const found = n ? records.filter((r) => match(r.label)).slice(0, 8) : [];
    return [
      { title: 'Résultats', items: found },
      { title: 'Pages', items: n ? pages : pages.slice(0, 6) },
      { title: 'Créer', items: n ? creates : creates.slice(0, 4) },
      { title: 'Actions', items: actions },
    ].filter((s) => s.items.length);
  }, [q, records, theme.toggleTheme]);

  const flat = sections.flatMap((s) => s.items);

  const go = (item) => {
    onClose();
    if (item.run) item.run();
    else navigate(item.to);
  };

  const onKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, flat.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter' && flat[active]) {
      e.preventDefault();
      go(flat[active]);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  useEffect(() => {
    listRef.current?.querySelector('.is-active')?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  let idx = -1;
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="adm-cmd-overlay" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
          <motion.div className="adm-cmd" initial={{ opacity: 0, y: -12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }} role="dialog" aria-label="Recherche rapide">
            <div className="adm-cmd-input">
              <FaMagnifyingGlass size={14} />
              <input
                ref={inputRef}
                autoFocus
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setActive(0);
                }}
                onKeyDown={onKeyDown}
                placeholder="Rechercher une page, un article, un client…"
              />
              <kbd>Échap</kbd>
            </div>
            <div className="adm-cmd-list" ref={listRef}>
              {flat.length === 0 && <p className="adm-cmd-empty">Aucun résultat pour « {q} »</p>}
              {sections.map((s) => (
                <div key={s.title}>
                  <div className="adm-cmd-section">{s.title}</div>
                  {s.items.map((it) => {
                    idx += 1;
                    const i = idx;
                    const Icon = it.icon;
                    return (
                      <button key={it.id} className={`adm-cmd-item ${i === active ? 'is-active' : ''}`} onMouseEnter={() => setActive(i)} onClick={() => go(it)}>
                        <span className="adm-cmd-icon">{Icon && <Icon size={13} />}</span>
                        <span className="adm-cmd-label">{it.label}</span>
                        {it.hint && <span className="adm-cmd-hint">{it.hint}</span>}
                        <FaArrowRight size={11} className="adm-cmd-go" />
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
            <div className="adm-cmd-foot">
              <span><kbd>↑</kbd><kbd>↓</kbd> naviguer</span>
              <span><kbd>Entrée</kbd> ouvrir</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
