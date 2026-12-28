import { useEffect, useState } from 'react';
import { isSupabaseConfigured } from '../lib/supabaseClient';
import { publicSelect } from '../lib/publicApi';
import { services as staticServices } from '../data/services';
import { team as staticTeam } from '../data/team';
import { projects as staticProjects } from '../data/projects';
import { articles as staticArticles } from '../data/blog';
import { faqs as staticFaqs } from '../data/faq';
import { partners as staticPartners } from '../data/partners';
import { heroImages as staticHeroImages } from '../data/heroImages';
import { testimonials as staticTestimonials } from '../data/testimonials';
import { resolveReadTime } from '../lib/articleMeta';
import { fromSnapshot } from '../lib/snapshot';

/**
 * Generic hook: starts with the content saved in the prerendered page, or with
 * the local seed data (so the page is never empty and the site works before
 * Supabase is configured), then swaps in live data once it arrives.
 */
function useSupabaseCollection({ table, fallback, mapRow, order, filterRows, params, enabled = true, snapshotKey = table }) {
  const [data, setData] = useState(() => {
    const rows = enabled && fromSnapshot(snapshotKey);
    if (!rows) return fallback;
    const usable = filterRows ? rows.filter(filterRows) : rows;
    return mapRow ? usable.map(mapRow) : usable;
  });
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const [source, setSource] = useState(isSupabaseConfigured ? 'loading' : 'fallback');

  useEffect(() => {
    if (!isSupabaseConfigured || !enabled) return;
    let cancelled = false;

    (async () => {
      let rows;
      try {
        rows = await publicSelect(table, {
          ...params,
          ...(order && { order: `${order.column}.${order.ascending === false ? 'desc' : 'asc'}` }),
        });
        if (cancelled) return;
      } catch (error) {
        if (cancelled) return;
        console.warn(`[Supabase] Impossible de charger "${table}", utilisation des données locales.`, error.message);
        setSource('fallback');
        setLoading(false);
        return;
      }
      const usableRows = filterRows ? rows.filter(filterRows) : rows;
      if (usableRows && usableRows.length > 0) {
        setData(mapRow ? usableRows.map(mapRow) : usableRows);
        setSource('supabase');
      } else {
        setSource('fallback');
      }
      setLoading(false);
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [table, enabled]);

  return { data, loading, source };
}

export function useServices() {
  return useSupabaseCollection({
    table: 'services',
    fallback: staticServices,
    order: { column: 'sort_order' },
    filterRows: (r) => r.is_active !== false,
    mapRow: (r) => ({
      slug: r.slug,
      number: r.number,
      icon: r.icon,
      title: r.title,
      shortDesc: r.short_desc,
      price: r.price_label,
      // Euro price: from /admin when set, otherwise the default grid (src/data/services.js)
      priceEur: r.price_eur_label || staticServices.find((s) => s.slug === r.slug)?.priceEur || null,
      priceValue: r.price_value,
      image: r.image_url,
      heroTitle: r.hero_title,
      heroHighlight: r.hero_highlight,
      lead: r.lead,
      h2: r.h2,
      desc: r.description,
      features: r.features || [],
      waMessage: r.wa_message,
      metaDescription: r.meta_description,
    }),
  });
}

export function useTeam() {
  return useSupabaseCollection({
    table: 'team_members',
    fallback: staticTeam,
    order: { column: 'sort_order' },
    filterRows: (r) => r.is_active !== false,
    mapRow: (r) => ({
      id: r.id,
      name: r.name,
      role: r.role,
      desc: r.description,
      image: r.image_url,
      social: r.social || {},
    }),
  });
}

export function useProjects() {
  return useSupabaseCollection({
    table: 'projects',
    fallback: staticProjects,
    order: { column: 'sort_order' },
    filterRows: (r) => r.is_active !== false,
    mapRow: (r) => ({
      id: r.id,
      slug: r.slug,
      title: r.title,
      category: r.category,
      tagline: r.tagline,
      description: r.description,
      image: r.image_url,
      link: r.link,
      featured: r.featured,
      problem: r.problem,
      solution: r.solution,
      tags: r.tags || [],
      gallery: r.gallery && r.gallery.length ? r.gallery : [r.image_url],
    }),
  });
}

export function useProject(slug) {
  const { data: projects, loading } = useProjects();
  const project = projects.find((p) => p.slug === slug);
  return { project, loading };
}

/** Number of articles on the homepage. */
export const HOME_ARTICLES = 3;

const isLive = (r) => r.status === 'published' && (!r.published_at || new Date(r.published_at).getTime() <= Date.now());

const mapArticle = (r) => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  excerpt: r.excerpt,
  category: r.category,
  // ISO timestamp: formatted per language at display time (articleMeta.js)
  publishedAt: r.published_at,
  updatedAt: r.updated_at,
  // Typed in /admin → used as is; left empty → computed from the content
  readTime: resolveReadTime({ content_md: r.content_md }, r.read_time),
  image: r.image_url,
  content_md: r.content_md,
  seoTitle: r.seo_title,
  seoDescription: r.seo_description,
});

/**
 * List of articles, WITHOUT their body: use `useArticle` to read one.
 * `limit` keeps only the most recent ones.
 */
export function useArticles({ limit } = {}) {
  const snapshotKey = limit ? `articles:${limit}` : 'articles';
  const { data, loading, source } = useSupabaseCollection({
    table: 'articles',
    snapshotKey,
    fallback: staticArticles,
    order: { column: 'published_at', ascending: false },
    params: {
      select: 'id,slug,title,excerpt,category,published_at,updated_at,read_time,image_url,seo_title,seo_description,status',
      // Only ever show articles that are marked published AND whose publish
      // date has actually arrived — this is what makes scheduling work.
      // The date is checked in `isLive`, or by the server when limiting.
      status: 'eq.published',
      ...(limit && { limit, or: `(published_at.is.null,published_at.lte.${currentMinute()})` }),
    },
    filterRows: isLive,
    mapRow: mapArticle,
  });

  // Reading times left empty in /admin are computed from the text, which is
  // fetched afterwards so that it never delays the list itself.
  const [readTimes, setReadTimes] = useState(() =>
    Object.fromEntries((fromSnapshot(snapshotKey) || []).map((r) => [r.id, r.read_time]))
  );
  const missing = source === 'supabase' ? data.filter((a) => !a.readTime).map((a) => a.id).join(',') : '';
  useEffect(() => {
    if (!missing) return;
    let cancelled = false;
    publicSelect('articles', { select: 'id,content_md', id: `in.(${missing})` })
      .then((rows) => {
        if (!cancelled) setReadTimes((prev) => ({ ...prev, ...Object.fromEntries(rows.map((r) => [r.id, resolveReadTime(r)])) }));
      })
      .catch(() => {
        /* the badge is simply not shown */
      });
    return () => {
      cancelled = true;
    };
  }, [missing]);

  const articles = data.map((a) => (a.readTime ? a : { ...a, readTime: readTimes[a.id] || '' }));
  return { data: articles, loading, source };
}

// Rounded so that identical requests can share the same cache entry.
function currentMinute() {
  return new Date(Math.floor(Date.now() / 60_000) * 60_000).toISOString();
}

/** One article with its body. `contentLoading` is true until the body is there. */
export function useArticle(slug) {
  const { data: articles, loading: listLoading } = useArticles();
  const [full, setFull] = useState(() => {
    // { slug, article?, content? }
    const saved = fromSnapshot(`article:${slug}`);
    return saved ? { slug, article: saved.row && mapArticle(saved.row), content: saved.content } : null;
  });

  useEffect(() => {
    if (!isSupabaseConfigured && fromSnapshot(`article:${slug}`)) return;
    let cancelled = false;
    (async () => {
      let row;
      if (isSupabaseConfigured) {
        const rows = await publicSelect('articles', { slug: `eq.${slug}` }).catch(() => []);
        row = rows.find(isLive);
      }
      let content;
      if (!row && staticArticles.some((a) => a.slug === slug)) {
        content = await import('../data/blogContent').then((m) => m.articleContent[slug]).catch(() => undefined);
      }
      if (!cancelled) setFull({ slug, article: row && mapArticle(row), content });
    })();
    return () => {
      cancelled = true;
    };
  }, [slug]);

  const current = full?.slug === slug ? full : null;
  const meta = articles.find((a) => a.slug === slug);
  const article = current?.article || (meta && { ...meta, content: current?.content });
  return { article, articles, loading: listLoading || !current, contentLoading: !current };
}

export function useFaqs({ enabled = true } = {}) {
  return useSupabaseCollection({
    table: 'faqs',
    enabled,
    fallback: staticFaqs,
    order: { column: 'sort_order' },
    filterRows: (r) => r.is_active !== false,
    mapRow: (r) => ({ id: r.id, q: r.question, a: r.answer }),
  });
}

export function usePartners() {
  return useSupabaseCollection({
    table: 'partners',
    fallback: staticPartners,
    order: { column: 'sort_order' },
    filterRows: (r) => r.is_active !== false,
    mapRow: (r) => ({ id: r.id, name: r.name, logo: r.logo_url, link: r.link }),
  });
}

export function useHeroImages() {
  return useSupabaseCollection({
    table: 'hero_images',
    fallback: staticHeroImages,
    order: { column: 'sort_order' },
    filterRows: (r) => r.is_active !== false,
    mapRow: (r) => ({ id: r.id, image: r.image_url, caption: r.caption }),
  });
}

export function useTestimonials() {
  return useSupabaseCollection({
    table: 'testimonials',
    fallback: staticTestimonials,
    order: { column: 'sort_order' },
    filterRows: (r) => r.is_active !== false,
    mapRow: (r) => ({
      id: r.id,
      authorName: r.author_name,
      authorRole: r.author_role,
      photo: r.photo_url,
      message: r.message,
      rating: r.rating ?? 5,
    }),
  });
}

function isWithinWindow(startAt, endAt) {
  const now = Date.now();
  if (startAt && now < new Date(startAt).getTime()) return false;
  if (endAt && now > new Date(endAt).getTime()) return false;
  return true;
}

export function useBanners() {
  const { data } = useSupabaseCollection({
    table: 'banners',
    fallback: [],
    order: { column: 'sort_order' },
    mapRow: (r) => ({
      id: r.id,
      title: r.title,
      subtitle: r.subtitle,
      image: r.image_url,
      link: r.link_url,
      cta: r.cta_label,
      theme: r.theme,
      placement: r.placement,
      isActive: r.is_active,
      startAt: r.starts_at,
      endAt: r.ends_at,
    }),
  });
  // Only ever show banners that are switched on AND currently inside their
  // scheduled display window (this is what makes a promo "temporary").
  return data.filter((b) => b.isActive !== false && isWithinWindow(b.startAt, b.endAt));
}

const DEFAULT_SETTINGS = {
  contact: {
    phone: '+237 672 173 778',
    whatsapp: '237672173778',
    whatsappSecondary: '237640288919',
    email: 'contact@knwebtechnology.com',
    address: 'Édéa, Cameroun',
  },
  social: { facebook: '', instagram: '', linkedin: '', tiktok: '' },
};

function mergeSettings(rows) {
  const merged = { ...DEFAULT_SETTINGS };
  rows.forEach((row) => {
    merged[row.key] = { ...merged[row.key], ...row.value };
  });
  return merged;
}

export function useSettings() {
  const [settings, setSettings] = useState(() => mergeSettings(fromSnapshot('site_settings') || []));

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    let cancelled = false;
    (async () => {
      const data = await publicSelect('site_settings', { select: 'key,value' }).catch(() => null);
      if (cancelled || !data) return;
      setSettings(mergeSettings(data));
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return settings;
}

export function useAnnouncements() {
  const { data } = useSupabaseCollection({
    table: 'announcements',
    fallback: [],
    mapRow: (r) => ({
      id: r.id,
      message: r.message,
      link: r.link_url,
      linkLabel: r.link_label,
      isActive: r.is_active,
      startAt: r.starts_at,
      endAt: r.ends_at,
    }),
  });
  return data.filter((a) => a.isActive !== false && isWithinWindow(a.startAt, a.endAt));
}
