// Étapes du suivi des demandes clients (colonne contact_messages.status).
export const STATUSES = [
  { id: 'new', label: 'Nouvelle', tone: 'brand' },
  { id: 'in_progress', label: 'En discussion', tone: 'info' },
  { id: 'quoted', label: 'Devis envoyé', tone: 'warn' },
  { id: 'won', label: 'Gagnée', tone: 'ok' },
  { id: 'lost', label: 'Perdue', tone: 'off' },
  { id: 'archived', label: 'Archivée', tone: 'muted' },
];
export const STATUS_BY_ID = Object.fromEntries(STATUSES.map((s) => [s.id, s]));
export const statusOf = (m) => STATUS_BY_ID[m.status] || STATUS_BY_ID.new;

export const SOURCE_LABELS = {
  contact_page: 'Page Contact',
  home_page: "Page d'accueil",
  agence_page: 'Page Agence',
};

/** Numéro au format WhatsApp (Cameroun par défaut si 9 chiffres). */
export function waNumber(phone) {
  let d = String(phone || '').replace(/\D/g, '');
  if (d.startsWith('00')) d = d.slice(2);
  if (d.length === 9) d = `237${d}`;
  return d.length >= 8 ? d : '';
}

export function firstName(name) {
  return String(name || '').trim().split(/\s+/)[0] || '';
}

export const REPLY_TEMPLATES = [
  {
    id: 'thanks',
    label: 'Accusé de réception',
    text: (m) =>
      `Bonjour ${firstName(m.name)},\n\nMerci pour votre message${m.subject ? ` concernant « ${m.subject} »` : ''}. Je l'ai bien reçu et je reviens vers vous très vite avec une proposition adaptée.\n\nBien cordialement,\nKN WEB & TECHNOLOGY`,
  },
  {
    id: 'call',
    label: 'Proposer un appel',
    text: (m) =>
      `Bonjour ${firstName(m.name)},\n\nMerci pour votre demande${m.subject ? ` (${m.subject})` : ''}. Pour bien comprendre votre projet, je vous propose un court appel de 15 minutes. Quel créneau vous arrange cette semaine ?\n\nBien cordialement,\nKN WEB & TECHNOLOGY`,
  },
  {
    id: 'quote',
    label: 'Envoi du devis',
    text: (m) =>
      `Bonjour ${firstName(m.name)},\n\nComme convenu, vous trouverez ci-joint notre devis${m.subject ? ` pour « ${m.subject} »` : ''}. Le prix est fixe, sans frais cachés. Je reste disponible pour toute question.\n\nBien cordialement,\nKN WEB & TECHNOLOGY`,
  },
  {
    id: 'followup',
    label: 'Relance',
    text: (m) =>
      `Bonjour ${firstName(m.name)},\n\nJe me permets de revenir vers vous au sujet de votre projet${m.subject ? ` « ${m.subject} »` : ''}. Avez-vous pu prendre connaissance de notre proposition ? Je reste à votre disposition.\n\nBien cordialement,\nKN WEB & TECHNOLOGY`,
  },
];
