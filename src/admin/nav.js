import {
  FaGauge,
  FaChartLine,
  FaNewspaper,
  FaLayerGroup,
  FaUsers,
  FaBriefcase,
  FaBullhorn,
  FaCircleQuestion,
  FaInbox,
  FaGear,
  FaTag,
  FaHandshake,
  FaImages,
  FaQuoteLeft,
  FaEnvelopesBulk,
  FaPhotoFilm,
  FaBoxArchive,
} from 'react-icons/fa6';

export const NAV_GROUPS = [
  {
    id: 'pilotage',
    label: 'Pilotage',
    items: [
      { to: '/admin', label: 'Tableau de bord', icon: FaGauge, end: true },
      { to: '/admin/analytics', label: 'Statistiques', icon: FaChartLine },
    ],
  },
  {
    id: 'commercial',
    label: 'Clients',
    items: [
      { to: '/admin/messages', label: 'Demandes clients', icon: FaInbox, badge: 'unread' },
      { to: '/admin/subscribers', label: 'Abonnés newsletter', icon: FaEnvelopesBulk },
      { to: '/admin/testimonials', label: 'Témoignages', icon: FaQuoteLeft },
    ],
  },
  {
    id: 'contenu',
    label: 'Contenu',
    items: [
      { to: '/admin/blog', label: 'Blog & actualités', icon: FaNewspaper },
      { to: '/admin/services', label: 'Services & tarifs', icon: FaLayerGroup },
      { to: '/admin/projects', label: 'Projets', icon: FaBriefcase },
      { to: '/admin/team', label: 'Équipe', icon: FaUsers },
      { to: '/admin/faq', label: 'FAQ', icon: FaCircleQuestion },
    ],
  },
  {
    id: 'site',
    label: 'Mise en avant',
    items: [
      { to: '/admin/hero-images', label: 'Carrousel accueil', icon: FaImages },
      { to: '/admin/banners', label: 'Bannières promo', icon: FaTag },
      { to: '/admin/announcements', label: 'Annonces', icon: FaBullhorn },
      { to: '/admin/partners', label: 'Partenaires', icon: FaHandshake },
    ],
  },
  {
    id: 'systeme',
    label: 'Système',
    items: [
      { to: '/admin/media', label: 'Médiathèque', icon: FaPhotoFilm },
      { to: '/admin/settings', label: 'Réglages', icon: FaGear },
      { to: '/admin/backup', label: 'Sauvegarde', icon: FaBoxArchive },
    ],
  },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items.map((i) => ({ ...i, group: g.label })));

/** Créations rapides (menu « + Nouveau » et palette de commandes). */
export const QUICK_CREATE = [
  { label: 'Article de blog', to: '/admin/blog/new', icon: FaNewspaper },
  { label: 'Projet', to: '/admin/projects?new=1', icon: FaBriefcase },
  { label: 'Service', to: '/admin/services?new=1', icon: FaLayerGroup },
  { label: 'Témoignage', to: '/admin/testimonials?new=1', icon: FaQuoteLeft },
  { label: 'Bannière promo', to: '/admin/banners?new=1', icon: FaTag },
  { label: 'Annonce', to: '/admin/announcements?new=1', icon: FaBullhorn },
  { label: 'Question FAQ', to: '/admin/faq?new=1', icon: FaCircleQuestion },
  { label: "Membre d'équipe", to: '/admin/team?new=1', icon: FaUsers },
];

export function titleForPath(pathname) {
  if (pathname.startsWith('/admin/blog/new')) return { title: 'Nouvel article', group: 'Contenu' };
  if (/^\/admin\/blog\/.+/.test(pathname)) return { title: "Modifier l'article", group: 'Contenu' };
  const match = [...NAV_ITEMS].sort((a, b) => b.to.length - a.to.length).find((i) => (i.end ? pathname === i.to || pathname === i.to + '/' : pathname.startsWith(i.to)));
  return match ? { title: match.label, group: match.group } : { title: 'Administration', group: '' };
}
