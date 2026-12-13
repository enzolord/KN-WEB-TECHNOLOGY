// Données de la barre du haut : messages non lus et alertes (articles
// programmés, bannières/annonces qui expirent bientôt). Rafraîchi chaque minute.
import { useCallback, useEffect, useState } from 'react';
import { getSupabase } from '../lib/supabaseClient';

export function useAdminAlerts(pathname) {
  const [state, setState] = useState({ unread: 0, latest: [], alerts: [] });

  const load = useCallback(async () => {
    try {
      const sb = await getSupabase();
      const now = new Date();
      const in7 = new Date(now.getTime() + 7 * 86400000).toISOString();
      const nowIso = now.toISOString();
      const [unread, latest, scheduled, banners, annonces] = await Promise.all([
        sb.from('contact_messages').select('id', { count: 'exact', head: true }).eq('is_read', false),
        sb.from('contact_messages').select('id,name,subject,created_at').eq('is_read', false).order('created_at', { ascending: false }).limit(5),
        sb.from('articles').select('id,title,published_at').eq('status', 'published').gt('published_at', nowIso).order('published_at').limit(5),
        sb.from('banners').select('id,title,ends_at').eq('is_active', true).gte('ends_at', nowIso).lte('ends_at', in7).limit(5),
        sb.from('announcements').select('id,title,ends_at').eq('is_active', true).gte('ends_at', nowIso).lte('ends_at', in7).limit(5),
      ]);
      const alerts = [
        ...(scheduled.data || []).map((a) => ({ id: `a${a.id}`, kind: 'scheduled', text: `Article programmé : « ${a.title} »`, date: a.published_at, to: `/admin/blog/${a.id}` })),
        ...(banners.data || []).map((b) => ({ id: `b${b.id}`, kind: 'expiring', text: `La bannière « ${b.title} » expire bientôt`, date: b.ends_at, to: '/admin/banners' })),
        ...(annonces.data || []).map((b) => ({ id: `n${b.id}`, kind: 'expiring', text: `L'annonce « ${b.title} » expire bientôt`, date: b.ends_at, to: '/admin/announcements' })),
      ];
      setState({ unread: unread.count || 0, latest: latest.data || [], alerts });
    } catch {
      /* silencieux : la barre du haut ne doit jamais bloquer l'admin */
    }
  }, []);

  useEffect(() => {
    load();
  }, [load, pathname]);

  useEffect(() => {
    const t = setInterval(load, 60000);
    const onFocus = () => load();
    window.addEventListener('focus', onFocus);
    window.addEventListener('kn-admin-refresh', onFocus);
    return () => {
      clearInterval(t);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('kn-admin-refresh', onFocus);
    };
  }, [load]);

  return state;
}

/** À appeler après une action qui change les compteurs (ex. message lu). */
export function refreshAdminAlerts() {
  window.dispatchEvent(new Event('kn-admin-refresh'));
}
