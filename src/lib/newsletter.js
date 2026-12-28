// Inscription newsletter : enregistrée dans Supabase (table
// newsletter_subscribers, visible dans /admin → Abonnés) ET envoyée à
// Formspree (notification email). Réussit si l'un des deux a fonctionné.
import { isSupabaseConfigured } from './supabaseClient';
import { publicInsert } from './publicApi';

const FORMSPREE_ENDPOINT = 'https://formspree.io/f/xgobryya';

export async function subscribeNewsletter({ email, name = '', source = 'site', subject }) {
  const tasks = [];
  const clean = email.trim().toLowerCase();

  if (isSupabaseConfigured) {
    tasks.push(
      publicInsert('newsletter_subscribers', { email: clean, name: name.trim() || null, source }).catch((error) => {
        // 23505 = déjà inscrit : c'est un succès pour le visiteur.
        if (error.code !== '23505') throw error;
      })
    );
  }

  tasks.push(
    fetch(FORMSPREE_ENDPOINT, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email: clean, _subject: subject || 'Nouvelle inscription newsletter — KN WEB & TECHNOLOGY' }),
    }).then((res) => {
      if (!res.ok) throw new Error('formspree');
    })
  );

  const results = await Promise.allSettled(tasks);
  return results.some((r) => r.status === 'fulfilled');
}
