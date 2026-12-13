import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  FaEye,
  FaInbox,
  FaPercent,
  FaEnvelopesBulk,
  FaChartLine,
  FaListCheck,
  FaClockRotateLeft,
  FaCalendarDays,
  FaFire,
  FaPlus,
  FaNewspaper,
  FaBriefcase,
  FaQuoteLeft,
  FaLayerGroup,
  FaCircleCheck,
  FaTriangleExclamation,
  FaArrowRight,
  FaFilter,
  FaUsers,
  FaCircleQuestion,
} from 'react-icons/fa6';
import { useAuth } from '../context/AuthContext';
import { StatCard, Card, EmptyState, Skeleton, Segmented, MigrationNotice } from './components/ui';
import { AreaChart, BarList, Meter } from './components/charts';
import { safe } from './lib/queries';
import { bucketByDay, countBy, daysAgo, trend, timeAgo, formatDate, nf, pct } from './lib/format';
import { STATUSES, statusOf } from './lib/crm';

const ACTIVITY_TABLES = [
  { table: 'articles', label: 'Article', icon: FaNewspaper, title: (r) => r.title, to: (r) => `/admin/blog/${r.id}` },
  { table: 'projects', label: 'Projet', icon: FaBriefcase, title: (r) => r.title, to: (r) => `/admin/projects?edit=${r.id}` },
  { table: 'services', label: 'Service', icon: FaLayerGroup, title: (r) => r.title, to: (r) => `/admin/services?edit=${r.id}` },
  { table: 'testimonials', label: 'Témoignage', icon: FaQuoteLeft, title: (r) => r.author_name, to: () => '/admin/testimonials' },
  { table: 'team_members', label: 'Équipe', icon: FaUsers, title: (r) => r.name, to: () => '/admin/team' },
  { table: 'faqs', label: 'FAQ', icon: FaCircleQuestion, title: (r) => r.question, to: () => '/admin/faq' },
];

function greeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Bonjour';
  if (h < 18) return 'Bon après-midi';
  return 'Bonsoir';
}

export default function Dashboard() {
  const { user } = useAuth();
  const [range, setRange] = useState(30);
  const [d, setD] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      const since60 = daysAgo(59).toISOString();
      const nowIso = new Date().toISOString();
      const [messages, views, subs, subsMonth, articles, services, projects, testimonials, ...activity] = await Promise.all([
        safe((sb) => sb.from('contact_messages').select('*').gte('created_at', since60).order('created_at', { ascending: false }).limit(2000)),
        safe((sb) => sb.from('page_views').select('created_at,session_id').gte('created_at', daysAgo(59).toISOString()).limit(20000)),
        safe((sb) => sb.from('newsletter_subscribers').select('id', { count: 'exact', head: true })),
        safe((sb) => sb.from('newsletter_subscribers').select('id', { count: 'exact', head: true }).gte('created_at', daysAgo(29).toISOString())),
        safe((sb) => sb.from('articles').select('id,title,status,published_at,image_url,excerpt,seo_description,updated_at')),
        safe((sb) => sb.from('services').select('id,title,image_url,price_label,price_eur_label,is_active')),
        safe((sb) => sb.from('projects').select('id,title,image_url,is_active')),
        safe((sb) => sb.from('testimonials').select('id,author_name,photo_url,is_active')),
        ...ACTIVITY_TABLES.map((t) => safe((sb) => sb.from(t.table).select('*').order('updated_at', { ascending: false }).limit(5))),
      ]);
      if (!alive) return;
      setD({ messages, views, subs, subsMonth, articles, services, projects, testimonials, activity, nowIso });
    })();
    return () => {
      alive = false;
    };
  }, []);

  const m = useMemo(() => {
    if (!d) return null;
    const msgs = d.messages.data;
    const views = d.views.data;
    const w0 = daysAgo(6);
    const w1 = daysAgo(13);
    const inRange = (r, from, to) => {
      const t = new Date(r.created_at);
      return t >= from && (!to || t < to);
    };
    const sessions = (rows) => new Set(rows.map((r) => r.session_id || r.created_at)).size;

    const msgThis = msgs.filter((r) => inRange(r, w0)).length;
    const msgPrev = msgs.filter((r) => inRange(r, w1, w0)).length;
    const viewsThis = views.filter((r) => inRange(r, w0));
    const viewsPrev = views.filter((r) => inRange(r, w1, w0));
    const visitsThis = sessions(viewsThis);
    const visitsPrev = sessions(viewsPrev);

    const d30 = daysAgo(29);
    const visits30 = sessions(views.filter((r) => inRange(r, d30)));
    const msgs30 = msgs.filter((r) => inRange(r, d30)).length;
    const d60 = daysAgo(59);
    const visitsPrev30 = sessions(views.filter((r) => inRange(r, d60, d30)));
    const msgsPrev30 = msgs.filter((r) => inRange(r, d60, d30)).length;
    const conv = visits30 ? pct(msgs30, visits30) : null;
    const convPrev = visitsPrev30 ? pct(msgsPrev30, visitsPrev30) : null;

    // Santé du contenu
    const now = new Date();
    const arts = d.articles.data;
    const health = [];
    const drafts = arts.filter((a) => a.status !== 'published');
    const noImgArt = arts.filter((a) => a.status === 'published' && !a.image_url);
    const noSeo = arts.filter((a) => a.status === 'published' && !a.seo_description && !a.excerpt);
    const noEur = d.services.data.filter((s) => s.is_active !== false && s.price_label && !s.price_eur_label);
    const noImgProj = d.projects.data.filter((p) => p.is_active !== false && !p.image_url);
    const noPhoto = d.testimonials.data.filter((t) => t.is_active !== false && !t.photo_url);
    const lastPub = arts.filter((a) => a.status === 'published' && a.published_at && new Date(a.published_at) <= now).sort((a, b) => new Date(b.published_at) - new Date(a.published_at))[0];
    const daysSincePub = lastPub ? Math.floor((now - new Date(lastPub.published_at)) / 86400000) : null;

    health.push(
      daysSincePub === null || daysSincePub > 30
        ? { ok: false, text: daysSincePub === null ? 'Aucun article publié pour le moment' : `Dernier article publié il y a ${daysSincePub} jours — Google aime la régularité`, to: '/admin/blog/new', cta: 'Écrire' }
        : { ok: true, text: `Blog actif : dernier article il y a ${daysSincePub} jour(s)` }
    );
    if (drafts.length) health.push({ ok: false, text: `${drafts.length} brouillon(s) en attente de publication`, to: '/admin/blog', cta: 'Voir' });
    if (noImgArt.length) health.push({ ok: false, text: `${noImgArt.length} article(s) publié(s) sans image`, to: '/admin/blog', cta: 'Corriger' });
    if (noSeo.length) health.push({ ok: false, text: `${noSeo.length} article(s) sans description pour Google`, to: '/admin/blog', cta: 'Corriger' });
    health.push(noEur.length ? { ok: false, text: `${noEur.length} service(s) sans prix en euros (visiteurs hors Afrique)`, to: '/admin/services', cta: 'Compléter' } : { ok: true, text: 'Tous les services ont un prix FCFA et euros' });
    if (noImgProj.length) health.push({ ok: false, text: `${noImgProj.length} projet(s) visible(s) sans image`, to: '/admin/projects', cta: 'Corriger' });
    if (noPhoto.length) health.push({ ok: false, text: `${noPhoto.length} témoignage(s) sans photo — une photo renforce la confiance`, to: '/admin/testimonials', cta: 'Ajouter' });

    const scheduled = arts.filter((a) => a.status === 'published' && a.published_at && new Date(a.published_at) > now).sort((a, b) => new Date(a.published_at) - new Date(b.published_at));

    const activity = d.activity
      .flatMap((res, i) => res.data.map((r) => ({ ...r, _t: ACTIVITY_TABLES[i] })))
      .filter((r) => r.updated_at)
      .sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))
      .slice(0, 8);

    const pipeline = STATUSES.filter((s) => s.id !== 'archived').map((s) => ({ ...s, value: msgs.filter((r) => statusOf(r).id === s.id).length }));
    const won = pipeline.find((p) => p.id === 'won').value;
    const lost = pipeline.find((p) => p.id === 'lost').value;

    return {
      msgThis,
      msgPrev,
      visitsThis,
      visitsPrev,
      conv,
      convPrev,
      visits30,
      health,
      healthOk: health.filter((h) => h.ok).length,
      scheduled,
      activity,
      pipeline,
      winRate: won + lost ? Math.round((won / (won + lost)) * 100) : null,
      hasStatus: msgs.length === 0 || 'status' in msgs[0],
      unread: msgs.filter((r) => !r.is_read),
      bySubject: countBy(msgs.filter((r) => inRange(r, daysAgo(range - 1))), (r) => r.subject || 'Sans objet', 6),
      msgSpark: bucketByDay(msgs, 14).map((b) => b.value),
      viewSpark: bucketByDay(views, 14).map((b) => b.value),
      msgChart: bucketByDay(msgs, range),
      published: arts.filter((a) => a.status === 'published').length,
    };
  }, [d, range]);

  const name = (user?.email || '').split('@')[0];
  const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="adm-dash">
      <section className="adm-hello">
        <div>
          <span className="adm-hello-date">{today}</span>
          <h2>
            {greeting()}
            {name ? `, ${name}` : ''} 👋
          </h2>
          <p>
            {!m
              ? 'Chargement de votre tableau de bord…'
              : m.unread.length
                ? `Vous avez ${m.unread.length} demande(s) client non lue(s)${m.scheduled.length ? ` et ${m.scheduled.length} article(s) programmé(s)` : ''}.`
                : 'Aucune demande en attente. Bon moment pour publier un article ou mettre à jour vos projets.'}
          </p>
        </div>
        <div className="adm-hello-actions">
          <Link to="/admin/blog/new" className="btn btn-primary btn-sm">
            <FaPlus size={11} /> Nouvel article
          </Link>
          <Link to="/admin/messages" className="btn btn-outline btn-sm">
            <FaInbox size={12} /> Demandes clients
          </Link>
          <Link to="/admin/analytics" className="btn btn-outline btn-sm">
            <FaChartLine size={12} /> Statistiques
          </Link>
        </div>
      </section>

      {d && (d.views.missing || d.subs.missing || (m && !m.hasStatus)) && <MigrationNotice feature="Statistiques, suivi des demandes et abonnés" />}

      <div className="adm-stats">
        <StatCard
          label="Visites (7 jours)"
          icon={FaEye}
          loading={!m}
          value={d?.views.missing ? '—' : nf(m?.visitsThis)}
          trend={d?.views.missing ? undefined : trend(m?.visitsThis, m?.visitsPrev)}
          trendLabel={d?.views.missing ? 'Statistiques à activer' : 'vs 7 jours précédents'}
          spark={d?.views.missing ? null : m?.viewSpark}
          to="/admin/analytics"
        />
        <StatCard
          label="Demandes reçues (7 jours)"
          icon={FaInbox}
          tone="accent"
          loading={!m}
          value={nf(m?.msgThis)}
          trend={trend(m?.msgThis, m?.msgPrev)}
          trendLabel="vs 7 jours précédents"
          spark={m?.msgSpark}
          to="/admin/messages"
        />
        <StatCard
          label="Taux de conversion (30 j)"
          icon={FaPercent}
          tone="gold"
          loading={!m}
          value={m?.conv === null || m?.conv === undefined ? '—' : `${String(m.conv).replace('.', ',')} %`}
          trend={m?.conv !== null && m?.convPrev !== null && m ? Math.round((m.conv - m.convPrev) * 10) / 10 : undefined}
          trendSuffix=" pt"
          trendLabel={m?.conv === null ? 'demandes ÷ visites' : 'vs mois précédent'}
          hint="demandes ÷ visites"
        />
        <StatCard
          label="Abonnés newsletter"
          icon={FaEnvelopesBulk}
          tone="ok"
          loading={!m}
          value={d?.subs.missing ? '—' : nf(d?.subs.count)}
          trendLabel={d?.subs.missing ? 'À activer' : `+${nf(d?.subsMonth.count)} ce mois-ci`}
          to="/admin/subscribers"
        />
      </div>

      <div className="adm-grid adm-grid-2-1">
        <Card
          title="Demandes reçues"
          icon={FaChartLine}
          actions={
            <Segmented
              value={range}
              onChange={setRange}
              options={[
                { id: 7, label: '7 j' },
                { id: 30, label: '30 j' },
                { id: 60, label: '60 j' },
              ]}
            />
          }
        >
          {m ? <AreaChart data={m.msgChart} unit="demande(s)" emptyText="Aucune demande sur cette période." /> : <Skeleton rows={5} />}
        </Card>

        <Card title="Suivi commercial" icon={FaFilter} actions={<Link to="/admin/messages" className="adm-link">Ouvrir <FaArrowRight size={10} /></Link>}>
          {!m ? (
            <Skeleton />
          ) : (
            <>
              <ul className="adm-pipeline">
                {m.pipeline.map((p) => (
                  <li key={p.id}>
                    <Link to={`/admin/messages?status=${p.id}`}>
                      <span className={`adm-status-dot tone-${p.tone}`} />
                      <span className="adm-pipeline-label">{p.label}</span>
                      <strong>{p.value}</strong>
                    </Link>
                    <Meter value={p.value} max={Math.max(...m.pipeline.map((x) => x.value), 1)} label={p.label} />
                  </li>
                ))}
              </ul>
              <p className="adm-muted-small">
                {m.winRate === null ? 'Classez vos demandes « Gagnée » ou « Perdue » pour suivre votre taux de réussite.' : `Taux de réussite : ${m.winRate} % des demandes conclues.`}
                {' '}Sur les 60 derniers jours.
              </p>
            </>
          )}
        </Card>
      </div>

      <div className="adm-grid adm-grid-3">
        <Card title="À traiter" icon={FaInbox} actions={<Link to="/admin/messages?status=unread" className="adm-link">Tout voir <FaArrowRight size={10} /></Link>}>
          {!m ? (
            <Skeleton />
          ) : m.unread.length === 0 ? (
            <EmptyState icon={FaCircleCheck} title="Boîte à jour" text="Aucune demande non lue." />
          ) : (
            <ul className="adm-mini-list">
              {m.unread.slice(0, 5).map((msg) => (
                <li key={msg.id}>
                  <Link to={`/admin/messages?id=${msg.id}`}>
                    <span className="adm-avatar is-sm">{(msg.name || '?').slice(0, 1).toUpperCase()}</span>
                    <span className="adm-mini-main">
                      <strong>{msg.name}</strong>
                      <span>{msg.subject || msg.message?.slice(0, 60)}</span>
                    </span>
                    <em>{timeAgo(msg.created_at)}</em>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={`Santé du site ${m ? `· ${m.healthOk}/${m.health.length}` : ''}`} icon={FaListCheck}>
          {!m ? (
            <Skeleton />
          ) : (
            <ul className="adm-health">
              {m.health.map((h) => (
                <li key={h.text} className={h.ok ? 'is-ok' : 'is-todo'}>
                  {h.ok ? <FaCircleCheck size={13} /> : <FaTriangleExclamation size={13} />}
                  <span>{h.text}</span>
                  {!h.ok && h.to && (
                    <Link to={h.to} className="adm-link">
                      {h.cta}
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Services les plus demandés" icon={FaFire}>
          {!m ? <Skeleton /> : <BarList items={m.bySubject} valueLabel="demande(s)" emptyText="Les demandes reçues via le formulaire apparaîtront ici, classées par service." />}
          <p className="adm-muted-small">Sur les {range} derniers jours, selon l'objet choisi dans le formulaire.</p>
        </Card>
      </div>

      <div className="adm-grid adm-grid-2">
        <Card title="Activité récente" icon={FaClockRotateLeft}>
          {!m ? (
            <Skeleton />
          ) : m.activity.length === 0 ? (
            <EmptyState icon={FaClockRotateLeft} title="Rien pour le moment" text="Vos dernières modifications de contenu apparaîtront ici." />
          ) : (
            <ul className="adm-timeline">
              {m.activity.map((r) => {
                const Icon = r._t.icon;
                const created = r.created_at && Math.abs(new Date(r.updated_at) - new Date(r.created_at)) < 5000;
                return (
                  <li key={`${r._t.table}${r.id}`}>
                    <span className="adm-timeline-icon">
                      <Icon size={11} />
                    </span>
                    <Link to={r._t.to(r)}>
                      <strong>{r._t.title(r)}</strong>
                      <span>
                        {r._t.label} {created ? 'ajouté' : 'modifié'} · {timeAgo(r.updated_at)}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Publications" icon={FaCalendarDays} actions={<Link to="/admin/blog" className="adm-link">Blog <FaArrowRight size={10} /></Link>}>
          {!m ? (
            <Skeleton />
          ) : (
            <>
              <div className="adm-kpi-row">
                <div>
                  <strong>{m.published}</strong>
                  <span>articles publiés</span>
                </div>
                <div>
                  <strong>{m.scheduled.length}</strong>
                  <span>programmés</span>
                </div>
                <div>
                  <strong>{d.articles.data.filter((a) => a.status !== 'published').length}</strong>
                  <span>brouillons</span>
                </div>
              </div>
              {m.scheduled.length === 0 ? (
                <p className="adm-muted-small">
                  Aucun article programmé. Astuce : dans l'éditeur, choisissez une date de publication future pour qu'un article paraisse tout seul.
                </p>
              ) : (
                <ul className="adm-mini-list">
                  {m.scheduled.slice(0, 4).map((a) => (
                    <li key={a.id}>
                      <Link to={`/admin/blog/${a.id}`}>
                        <span className="adm-date-chip">
                          <b>{new Date(a.published_at).getDate()}</b>
                          {new Date(a.published_at).toLocaleDateString('fr-FR', { month: 'short' })}
                        </span>
                        <span className="adm-mini-main">
                          <strong>{a.title}</strong>
                          <span>Parution le {formatDate(a.published_at, { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}</span>
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
