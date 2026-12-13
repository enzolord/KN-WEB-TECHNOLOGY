import { useEffect, useMemo, useState } from 'react';
import { FaChartLine, FaEye, FaUsers, FaFileLines, FaInbox, FaGlobe, FaLink, FaMobileScreen, FaLanguage, FaShieldHalved, FaFileCsv } from 'react-icons/fa6';
import { PageHeader, StatCard, Card, Segmented, Skeleton, MigrationNotice, EmptyState } from '../components/ui';
import { AreaChart, BarList } from '../components/charts';
import { fetchPaged, safe } from '../lib/queries';
import { bucketByDay, countBy, daysAgo, trend, nf, pct, countryName, countryFlag, toCSV, downloadFile } from '../lib/format';

const PAGE_NAMES = {
  '/': 'Accueil',
  '/solutions': 'Solutions',
  '/agence': 'Agence',
  '/projets': 'Projets',
  '/blog': 'Blog',
  '/contact': 'Contact',
  '/comment-nous-travaillons': 'Notre méthode',
};
const DEVICE_LABELS = { mobile: '📱 Mobile', tablet: '📟 Tablette', desktop: '🖥️ Ordinateur' };

function pageLabel(path) {
  if (PAGE_NAMES[path]) return `${PAGE_NAMES[path]}  ·  ${path}`;
  return path;
}

export default function AnalyticsPage() {
  const [days, setDays] = useState(30);
  const [state, setState] = useState({ loading: true });
  const [metric, setMetric] = useState('visits');

  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    (async () => {
      const from = daysAgo(days * 2 - 1).toISOString();
      const [views, msgs] = await Promise.all([
        fetchPaged((sb) => sb.from('page_views').select('created_at,path,referrer,country,device,lang,session_id').gte('created_at', from).order('created_at', { ascending: false })),
        safe((sb) => sb.from('contact_messages').select('created_at').gte('created_at', from).limit(5000)),
      ]);
      if (alive) setState({ loading: false, views, msgs: msgs.data });
    })();
    return () => {
      alive = false;
    };
  }, [days]);

  const a = useMemo(() => {
    if (state.loading || state.views.error) return null;
    const start = daysAgo(days - 1);
    const all = state.views.data;
    const cur = all.filter((r) => new Date(r.created_at) >= start);
    const prev = all.filter((r) => new Date(r.created_at) < start);
    const sess = (rows) => new Set(rows.map((r) => r.session_id || `${r.created_at}`)).size;
    const msgCur = state.msgs.filter((r) => new Date(r.created_at) >= start).length;
    const msgPrev = state.msgs.length - msgCur;

    // Une visite = une session ; sa page d'entrée porte le site d'origine.
    const firstBySession = new Map();
    [...cur].reverse().forEach((r) => {
      const k = r.session_id || r.created_at;
      if (!firstBySession.has(k)) firstBySession.set(k, r);
    });
    const entries = [...firstBySession.values()];

    const dailySessions = (() => {
      const b = bucketByDay([], days);
      const sets = b.map(() => new Set());
      const idx = new Map(b.map((x, i) => [x.key, i]));
      cur.forEach((r) => {
        const i = idx.get(new Date(r.created_at).toDateString());
        if (i !== undefined) sets[i].add(r.session_id || r.created_at);
      });
      return b.map((x, i) => ({ ...x, value: sets[i].size }));
    })();

    return {
      views: cur.length,
      viewsPrev: prev.length,
      visits: sess(cur),
      visitsPrev: sess(prev),
      perVisit: sess(cur) ? Math.round((cur.length / sess(cur)) * 10) / 10 : 0,
      msgs: msgCur,
      msgsPrev: msgPrev,
      conv: sess(cur) ? pct(msgCur, sess(cur)) : 0,
      chartVisits: dailySessions,
      chartViews: bucketByDay(cur, days),
      pages: countBy(cur, (r) => r.path, 10).map((p) => ({ ...p, label: pageLabel(p.label) })),
      referrers: countBy(entries, (r) => r.referrer || 'Accès direct / inconnu', 8),
      countries: countBy(entries, (r) => r.country || '??', 8).map((c) => ({ ...c, icon: countryFlag(c.label === '??' ? null : c.label), label: c.label === '??' ? 'Inconnu' : countryName(c.label) })),
      devices: countBy(entries, (r) => DEVICE_LABELS[r.device] || 'Autre', 3),
      langs: countBy(entries, (r) => (r.lang === 'en' ? '🇬🇧 Anglais' : '🇫🇷 Français'), 2),
      raw: cur,
    };
  }, [state, days]);

  const exportCsv = () => {
    if (!a) return;
    downloadFile(
      `statistiques-${days}j-${new Date().toISOString().slice(0, 10)}.csv`,
      toCSV(a.raw, [
        { label: 'Date', value: (r) => new Date(r.created_at).toLocaleString('fr-FR') },
        { label: 'Page', key: 'path' },
        { label: 'Provenance', key: 'referrer' },
        { label: 'Pays', value: (r) => countryName(r.country) },
        { label: 'Appareil', key: 'device' },
        { label: 'Langue', key: 'lang' },
      ])
    );
  };

  const missing = !state.loading && state.views.missing;

  return (
    <div className="adm-page">
      <PageHeader
        icon={FaChartLine}
        title="Statistiques de visites"
        subtitle="Mesure maison, sans cookie et sans donnée personnelle : aucun bandeau de consentement nécessaire."
        actions={
          <>
            <Segmented
              value={days}
              onChange={setDays}
              options={[
                { id: 7, label: '7 jours' },
                { id: 30, label: '30 jours' },
                { id: 90, label: '90 jours' },
              ]}
            />
            <button className="btn btn-outline btn-sm" onClick={exportCsv} disabled={!a || !a.raw.length}>
              <FaFileCsv size={12} /> Export
            </button>
          </>
        }
      />

      {missing && <MigrationNotice feature="Statistiques de visites" />}

      <div className="adm-stats">
        <StatCard label="Visites" icon={FaUsers} loading={!a && !missing} value={a ? nf(a.visits) : '—'} trend={a ? trend(a.visits, a.visitsPrev) : undefined} trendLabel={`vs ${days} jours précédents`} />
        <StatCard label="Pages vues" icon={FaEye} tone="accent" loading={!a && !missing} value={a ? nf(a.views) : '—'} trend={a ? trend(a.views, a.viewsPrev) : undefined} trendLabel={a ? `${String(a.perVisit).replace('.', ',')} page(s) par visite` : ''} />
        <StatCard label="Demandes de contact" icon={FaInbox} tone="ok" loading={!a && !missing} value={a ? nf(a.msgs) : '—'} trend={a ? trend(a.msgs, a.msgsPrev) : undefined} trendLabel={`vs ${days} jours précédents`} to="/admin/messages" />
        <StatCard label="Taux de conversion" icon={FaFileLines} tone="gold" loading={!a && !missing} value={a ? `${String(a.conv).replace('.', ',')} %` : '—'} hint="visites qui envoient une demande" />
      </div>

      <Card
        title="Évolution"
        icon={FaChartLine}
        actions={
          <Segmented
            value={metric}
            onChange={setMetric}
            options={[
              { id: 'visits', label: 'Visites' },
              { id: 'views', label: 'Pages vues' },
            ]}
          />
        }
      >
        {state.loading ? <Skeleton rows={5} /> : a ? <AreaChart data={metric === 'visits' ? a.chartVisits : a.chartViews} unit={metric === 'visits' ? 'visite(s)' : 'page(s) vue(s)'} height={260} emptyText="Les visites apparaîtront ici dès les premières heures après la mise en ligne." /> : <EmptyState icon={FaChartLine} title="Pas encore de données" text="Exécutez le script SQL ci-dessus pour démarrer la mesure." />}
      </Card>

      <div className="adm-grid adm-grid-2">
        <Card title="Pages les plus vues" icon={FaFileLines}>
          {a ? <BarList items={a.pages} valueLabel="vue(s)" /> : <Skeleton />}
        </Card>
        <Card title="Provenance des visiteurs" icon={FaLink}>
          {a ? <BarList items={a.referrers} valueLabel="visite(s)" /> : <Skeleton />}
          <p className="adm-muted-small">« Accès direct » regroupe les liens tapés à la main, les favoris, WhatsApp et les applications qui ne transmettent pas leur provenance.</p>
        </Card>
        <Card title="Pays" icon={FaGlobe}>
          {a ? <BarList items={a.countries} valueLabel="visite(s)" /> : <Skeleton />}
        </Card>
        <Card title="Appareils et langue" icon={FaMobileScreen}>
          {a ? (
            <>
              <BarList items={a.devices} valueLabel="visite(s)" />
              <div className="adm-sep" />
              <h4 className="adm-subhead">
                <FaLanguage size={13} /> Langue choisie
              </h4>
              <BarList items={a.langs} valueLabel="visite(s)" />
            </>
          ) : (
            <Skeleton />
          )}
        </Card>
      </div>

      <p className="adm-footnote">
        <FaShieldHalved size={11} /> Ne sont pas comptés : vos propres visites (tant que vous êtes connecté à l'admin dans ce navigateur), les robots (Google, etc.) et les aperçus de liens. Une « visite » correspond à un onglet ouvert sur le site ; recharger la page en démarre une nouvelle.
      </p>
    </div>
  );
}
