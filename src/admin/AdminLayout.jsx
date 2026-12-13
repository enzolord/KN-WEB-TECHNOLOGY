import { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, Link, useNavigate, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  FaArrowRightFromBracket,
  FaBars,
  FaArrowUpRightFromSquare,
  FaMagnifyingGlass,
  FaPlus,
  FaBell,
  FaChevronDown,
  FaAnglesLeft,
  FaXmark,
  FaEnvelope,
  FaCalendarDays,
  FaHourglassHalf,
} from 'react-icons/fa6';
import { useAuth } from '../context/AuthContext';
import ThemeToggle from '../components/ThemeToggle';
import logoIcon from '../assets/images/logo/logo-icon-64.webp';
import { FeedbackProvider } from './components/Feedback';
import CommandPalette from './components/CommandPalette';
import { NAV_GROUPS, QUICK_CREATE, titleForPath } from './nav';
import { useAdminAlerts } from './useAdminAlerts';
import { timeAgo } from './lib/format';
import './admin.css';
import './admin-v2.css';

function readCollapsed() {
  try {
    return localStorage.getItem('kn-admin-collapsed') === '1';
  } catch {
    return false;
  }
}

function useClickOutside(ref, onOutside, active) {
  useEffect(() => {
    if (!active) return undefined;
    const fn = (e) => {
      if (ref.current && !ref.current.contains(e.target)) onOutside();
    };
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, [ref, onOutside, active]);
}

function Dropdown({ open, onClose, children, className = '' }) {
  const ref = useRef(null);
  useClickOutside(ref, onClose, open);
  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={ref}
          className={`adm-dropdown ${className}`}
          initial={{ opacity: 0, y: -6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.15 }}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function AdminLayout() {
  const { signOut, user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(readCollapsed);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [menu, setMenu] = useState(null); // 'new' | 'notif' | 'user'
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { unread, latest, alerts } = useAdminAlerts(pathname);
  const { title, group } = titleForPath(pathname);
  const notifCount = unread + alerts.length;
  const initials = (user?.email || 'A').slice(0, 1).toUpperCase();

  useEffect(() => {
    setMobileOpen(false);
    setMenu(null);
  }, [pathname]);

  useEffect(() => {
    try {
      localStorage.setItem('kn-admin-collapsed', collapsed ? '1' : '0');
    } catch {
      /* ignore */
    }
  }, [collapsed]);

  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setPaletteOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    document.title = `${unread ? `(${unread}) ` : ''}${title} · KN Admin`;
  }, [title, unread]);

  const logout = async () => {
    await signOut();
    navigate('/admin/login');
  };

  return (
    <FeedbackProvider>
      <div className={`admin-shell adm-v2 ${collapsed ? 'is-collapsed' : ''}`} data-theme-scope="admin">
        <aside className={`admin-sidebar adm-sidebar ${mobileOpen ? 'is-open' : ''}`}>
          <div className="adm-brand">
            <img src={logoIcon} alt="" width="34" height="34" />
            <div className="adm-brand-text">
              <strong>KN WEB &amp; TECHNOLOGY</strong>
              <span>Espace de gestion</span>
            </div>
            <button className="adm-sidebar-close" onClick={() => setMobileOpen(false)} aria-label="Fermer le menu">
              <FaXmark size={14} />
            </button>
          </div>

          <button className="adm-side-search" onClick={() => setPaletteOpen(true)}>
            <FaMagnifyingGlass size={12} />
            <span>Rechercher…</span>
            <kbd>Ctrl K</kbd>
          </button>

          <nav className="adm-nav" aria-label="Administration">
            {NAV_GROUPS.map((g) => (
              <div key={g.id} className="adm-nav-group">
                <div className="adm-nav-group-label">{g.label}</div>
                {g.items.map((item) => (
                  <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => `adm-nav-link ${isActive ? 'is-active' : ''}`} title={collapsed ? item.label : undefined}>
                    <item.icon size={15} className="adm-nav-icon" />
                    <span className="adm-nav-text">{item.label}</span>
                    {item.badge === 'unread' && unread > 0 && <span className="adm-nav-badge">{unread > 99 ? '99+' : unread}</span>}
                  </NavLink>
                ))}
              </div>
            ))}
          </nav>

          <div className="adm-side-foot">
            <a href="/" target="_blank" rel="noreferrer" className="adm-nav-link">
              <FaArrowUpRightFromSquare size={13} className="adm-nav-icon" />
              <span className="adm-nav-text">Voir le site</span>
            </a>
            <button className="adm-nav-link adm-collapse-btn" onClick={() => setCollapsed((v) => !v)}>
              <FaAnglesLeft size={13} className="adm-nav-icon" />
              <span className="adm-nav-text">Réduire le menu</span>
            </button>
          </div>
        </aside>
        {mobileOpen && <div className="adm-scrim" onClick={() => setMobileOpen(false)} />}

        <div className="admin-main">
          <header className="adm-topbar">
            <button className="adm-icon-btn adm-mobile-only" onClick={() => setMobileOpen(true)} aria-label="Ouvrir le menu">
              <FaBars size={15} />
            </button>
            <div className="adm-crumbs">
              {group && <span>{group}</span>}
              <h1>{title}</h1>
            </div>

            <div className="adm-top-actions">
              <button className="adm-icon-btn adm-mobile-only" onClick={() => setPaletteOpen(true)} aria-label="Rechercher">
                <FaMagnifyingGlass size={14} />
              </button>

              <div className="adm-menu-anchor">
                <button className="btn btn-primary btn-sm adm-new-btn" onClick={() => setMenu(menu === 'new' ? null : 'new')} aria-expanded={menu === 'new'}>
                  <FaPlus size={11} /> <span>Nouveau</span>
                </button>
                <Dropdown open={menu === 'new'} onClose={() => setMenu(null)} className="adm-dropdown-new">
                  <div className="adm-dropdown-title">Créer</div>
                  {QUICK_CREATE.map((c) => (
                    <Link key={c.to} to={c.to} className="adm-dropdown-item" onClick={() => setMenu(null)}>
                      <c.icon size={13} /> {c.label}
                    </Link>
                  ))}
                </Dropdown>
              </div>

              <div className="adm-menu-anchor">
                <button className="adm-icon-btn" onClick={() => setMenu(menu === 'notif' ? null : 'notif')} aria-label={`Notifications (${notifCount})`} aria-expanded={menu === 'notif'}>
                  <FaBell size={14} />
                  {notifCount > 0 && <span className="adm-dot-count">{notifCount > 9 ? '9+' : notifCount}</span>}
                </button>
                <Dropdown open={menu === 'notif'} onClose={() => setMenu(null)} className="adm-dropdown-notif">
                  <div className="adm-dropdown-title">Notifications</div>
                  {notifCount === 0 && <p className="adm-dropdown-empty">Tout est à jour 🎉</p>}
                  {latest.map((m) => (
                    <Link key={m.id} to={`/admin/messages?id=${m.id}`} className="adm-notif" onClick={() => setMenu(null)}>
                      <span className="adm-notif-icon is-msg"><FaEnvelope size={12} /></span>
                      <span>
                        <strong>{m.name}</strong> vous a écrit{m.subject ? ` — ${m.subject}` : ''}
                        <em>{timeAgo(m.created_at)}</em>
                      </span>
                    </Link>
                  ))}
                  {unread > latest.length && (
                    <Link to="/admin/messages" className="adm-dropdown-more" onClick={() => setMenu(null)}>
                      + {unread - latest.length} autre(s) demande(s) non lue(s)
                    </Link>
                  )}
                  {alerts.map((a) => (
                    <Link key={a.id} to={a.to} className="adm-notif" onClick={() => setMenu(null)}>
                      <span className={`adm-notif-icon ${a.kind === 'scheduled' ? 'is-sched' : 'is-warn'}`}>
                        {a.kind === 'scheduled' ? <FaCalendarDays size={12} /> : <FaHourglassHalf size={12} />}
                      </span>
                      <span>
                        {a.text}
                        <em>{a.kind === 'scheduled' ? 'publication' : 'fin'} {timeAgo(a.date)}</em>
                      </span>
                    </Link>
                  ))}
                </Dropdown>
              </div>

              <ThemeToggle compact className="adm-theme" />

              <div className="adm-menu-anchor">
                <button className="adm-avatar" onClick={() => setMenu(menu === 'user' ? null : 'user')} aria-label="Mon compte" aria-expanded={menu === 'user'}>
                  {initials}
                  <FaChevronDown size={9} />
                </button>
                <Dropdown open={menu === 'user'} onClose={() => setMenu(null)} className="adm-dropdown-user">
                  <div className="adm-user-card">
                    <span className="adm-avatar is-big">{initials}</span>
                    <div>
                      <strong>Administrateur</strong>
                      <span>{user?.email}</span>
                    </div>
                  </div>
                  <Link to="/admin/settings" className="adm-dropdown-item" onClick={() => setMenu(null)}>Réglages du site</Link>
                  <a href="/" target="_blank" rel="noreferrer" className="adm-dropdown-item">Voir le site</a>
                  <button className="adm-dropdown-item is-danger" onClick={logout}>
                    <FaArrowRightFromBracket size={12} /> Déconnexion
                  </button>
                </Dropdown>
              </div>
            </div>
          </header>

          <div className="admin-content adm-content">
            <Outlet />
          </div>
        </div>

        <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      </div>
    </FeedbackProvider>
  );
}
