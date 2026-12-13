// Briques d'interface de l'admin.
import { Link } from 'react-router-dom';
import { FaArrowTrendUp, FaArrowTrendDown, FaMagnifyingGlass, FaXmark, FaCircleInfo, FaTriangleExclamation, FaEye, FaEyeSlash } from 'react-icons/fa6';
import { Sparkline } from './charts';

export function PageHeader({ title, subtitle, icon: Icon, actions, children }) {
  return (
    <div className="adm-page-head">
      <div className="adm-page-title">
        {Icon && (
          <span className="adm-page-icon">
            <Icon size={18} />
          </span>
        )}
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {actions && <div className="adm-page-actions">{actions}</div>}
      {children}
    </div>
  );
}

export function TrendBadge({ value, invert = false, suffix = '%' }) {
  if (value === null || value === undefined) return <span className="adm-trend is-new">nouveau</span>;
  if (value === 0) return <span className="adm-trend is-flat">=</span>;
  const good = invert ? value < 0 : value > 0;
  const Icon = value > 0 ? FaArrowTrendUp : FaArrowTrendDown;
  return (
    <span className={`adm-trend ${good ? 'is-up' : 'is-down'}`}>
      <Icon size={11} /> {value > 0 ? '+' : ''}
      {value}
      {suffix}
    </span>
  );
}

export function StatCard({ label, value, icon: Icon, to, trend, trendSuffix = '%', trendLabel, spark, hint, tone = 'brand', loading }) {
  const body = (
    <>
      <div className="adm-stat-top">
        <span className={`adm-stat-icon tone-${tone}`}>{Icon && <Icon size={15} />}</span>
        <span className="adm-stat-label">{label}</span>
      </div>
      <div className="adm-stat-value">{loading ? <span className="adm-skel" style={{ width: 56, height: 28 }} /> : value}</div>
      <div className="adm-stat-foot">
        {trend !== undefined && !loading && <TrendBadge value={trend} suffix={trendSuffix} />}
        {(trendLabel || hint) && <span className="adm-stat-hint">{trendLabel || hint}</span>}
      </div>
      {spark && spark.length > 1 && (
        <div className="adm-stat-spark">
          <Sparkline data={spark} />
        </div>
      )}
    </>
  );
  return to ? (
    <Link to={to} className="adm-stat">
      {body}
    </Link>
  ) : (
    <div className="adm-stat">{body}</div>
  );
}

export function Card({ title, icon: Icon, actions, children, className = '', pad = true }) {
  return (
    <section className={`adm-card ${className}`}>
      {(title || actions) && (
        <header className="adm-card-head">
          <h3>
            {Icon && <Icon size={14} />} {title}
          </h3>
          {actions && <div className="adm-card-actions">{actions}</div>}
        </header>
      )}
      <div className={pad ? 'adm-card-body' : ''}>{children}</div>
    </section>
  );
}

export function EmptyState({ icon: Icon, title, text, action }) {
  return (
    <div className="adm-empty">
      {Icon && (
        <span className="adm-empty-icon">
          <Icon size={22} />
        </span>
      )}
      <strong>{title}</strong>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}

export function SearchInput({ value, onChange, placeholder = 'Rechercher…' }) {
  return (
    <label className="adm-search">
      <FaMagnifyingGlass size={13} />
      <input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} aria-label={placeholder} />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Effacer">
          <FaXmark size={11} />
        </button>
      )}
    </label>
  );
}

export function FilterChips({ value, onChange, options, counts = {} }) {
  return (
    <div className="adm-chips" role="tablist">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          role="tab"
          aria-selected={value === o.id}
          className={`adm-chip ${value === o.id ? 'is-active' : ''}`}
          onClick={() => onChange(o.id)}
        >
          {o.label}
          {counts[o.id] !== undefined && <span className="adm-chip-count">{counts[o.id]}</span>}
        </button>
      ))}
    </div>
  );
}

/** Barre au-dessus d'un tableau : recherche + filtres + compteur. */
export function ListToolbar({ list, options, placeholder, right }) {
  return (
    <div className="adm-toolbar">
      <SearchInput value={list.query} onChange={list.setQuery} placeholder={placeholder} />
      {options && <FilterChips value={list.filter} onChange={list.setFilter} options={options} counts={list.counts} />}
      {right && <div className="adm-toolbar-right">{right}</div>}
    </div>
  );
}

export const VISIBILITY_OPTIONS = [
  { id: 'all', label: 'Tous' },
  { id: 'visible', label: 'Visibles' },
  { id: 'hidden', label: 'Masqués' },
];

/** Badge Visible/Masqué cliquable qui bascule la visibilité. */
export function VisibilityToggle({ active, onToggle }) {
  return (
    <button
      type="button"
      className={`adm-vis ${active ? 'is-on' : 'is-off'}`}
      onClick={onToggle}
      title={active ? 'Cliquer pour masquer du site' : 'Cliquer pour afficher sur le site'}
    >
      {active ? <FaEye size={11} /> : <FaEyeSlash size={11} />}
      {active ? 'Visible' : 'Masqué'}
    </button>
  );
}

export function Callout({ tone = 'info', title, children, action }) {
  const Icon = tone === 'warn' ? FaTriangleExclamation : FaCircleInfo;
  return (
    <div className={`adm-callout is-${tone}`}>
      <Icon size={16} />
      <div>
        {title && <strong>{title}</strong>}
        <div>{children}</div>
      </div>
      {action}
    </div>
  );
}

/** Message affiché quand le SQL « update-dashboard-v2.sql » n'a pas encore été exécuté. */
export function MigrationNotice({ feature }) {
  return (
    <Callout tone="warn" title={`${feature} : une étape à faire une seule fois dans Supabase`}>
      Ouvrez Supabase → <strong>SQL Editor</strong>, collez le contenu du fichier <code>supabase/update-dashboard-v2.sql</code>{' '}
      (dans le dépôt GitHub) puis cliquez sur <strong>Run</strong>. Rechargez ensuite cette page.
    </Callout>
  );
}

export function Skeleton({ rows = 4 }) {
  return (
    <div className="adm-skel-list">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="adm-skel" style={{ width: `${90 - i * 9}%` }} />
      ))}
    </div>
  );
}

export function Segmented({ value, onChange, options }) {
  return (
    <div className="adm-segmented">
      {options.map((o) => (
        <button key={o.id} type="button" className={value === o.id ? 'is-active' : ''} onClick={() => onChange(o.id)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}
