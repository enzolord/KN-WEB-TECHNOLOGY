import { useEffect } from 'react';
import { LANGUAGES, useLanguage } from '../i18n/LanguageContext';

const SITE_NAME = 'KN WEB & TECHNOLOGY';
const SITE_URL = 'https://knwebtechnology.com';
const DEFAULT_IMAGE = `${SITE_URL}/og-image.jpg`;

/** Social networks and search engines need full addresses. */
export const absoluteUrl = (url) => (url ? new URL(url, SITE_URL).href : DEFAULT_IMAGE);

/** Breadcrumb trail for search results: [[name, path], …], home excluded. */
export function breadcrumb(...items) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [['Accueil', '/'], ...items].map(([name, path], i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: `${SITE_URL}${path}`,
    })),
  };
}

// React moves <title>, <meta> and <link> to the document head by itself.
export default function Seo({
  title,
  description,
  path = '/',
  image,
  type = 'website',
  jsonLd,
  noindex = false,
}) {
  const { lang, t } = useLanguage();
  const locale = (LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0]).locale;
  const fullTitle = title ? `${title} | ${SITE_NAME}` : `${SITE_NAME} — ${t('seo.defaultTitle')}`;
  const url = `${SITE_URL}${path}`;
  const imageUrl = absoluteUrl(image);

  // Drop the default tags of index.html (or of edge/core.js), now duplicated
  useEffect(() => {
    document.head.querySelectorAll('[data-seo]').forEach((el) => el.remove());
  }, []);

  return (
    <>
      <title>{fullTitle}</title>
      {description && <meta name="description" content={description} />}
      {!noindex && <link rel="canonical" href={url} />}
      {noindex && <meta name="robots" content="noindex,nofollow" />}

      <meta property="og:type" content={type} />
      <meta property="og:site_name" content={SITE_NAME} />
      <meta property="og:title" content={fullTitle} />
      {description && <meta property="og:description" content={description} />}
      <meta property="og:url" content={url} />
      <meta property="og:image" content={imageUrl} />
      <meta property="og:locale" content={locale} />

      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={fullTitle} />
      {description && <meta name="twitter:description" content={description} />}
      <meta name="twitter:image" content={imageUrl} />

      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }}
        />
      )}
    </>
  );
}

export { SITE_NAME, SITE_URL };
