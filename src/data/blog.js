import seoImg from '../assets/images/services/seo.webp';
import whatsappImg from '../assets/images/services/whatsapp-business.webp';
import mobileMoneyImg from '../assets/images/services/mobile-money.webp';
import iaImg from '../assets/images/services/automatisation-ia.webp';
import siteWebImg from '../assets/images/services/site-web.webp';
import contentImg from '../assets/images/misc/image_blog.webp';

export const blogCategories = {
  seo: 'SEO Local',
  whatsapp: 'WhatsApp Business',
  ecommerce: 'E-commerce',
  ia: 'IA & Automatisation',
};

// `publishedAt` (ISO) is formatted per language at display time, and the
// article bodies live in blogContent.js so that they are only downloaded when an
// article is opened (`readTime` is therefore stored here).
export const articles = [
  {
    id: 1,
    slug: 'seo-local-douala-edea-guide-2025',
    title: 'Comment être premier sur Google à Douala ou Édéa – Guide SEO local complet 2025',
    excerpt:
      'Découvrez les techniques avancées de référencement local au Cameroun : mots-clés géolocalisés, Google Business Profile, citations locales et netlinking.',
    category: 'seo',
    publishedAt: '2025-03-15',
    image: seoImg,
    readTime: '2 min',
  },
  {
    id: 2,
    slug: 'whatsapp-business-automatisations-ventes',
    title: '5 automatisations WhatsApp Business qui transforment vos ventes',
    excerpt:
      'Utilisez WhatsApp Business pour générer des leads 24h/24, envoyer des rappels de paiement et fidéliser vos clients grâce à des scénarios automatisés.',
    category: 'whatsapp',
    publishedAt: '2025-04-02',
    image: whatsappImg,
    readTime: '2 min',
  },
  {
    id: 3,
    slug: 'mobile-money-ecommerce-cameroun-guide',
    title: 'Mobile Money et e-commerce au Cameroun : guide complet pour lancer votre boutique en ligne',
    excerpt:
      'Orange Money, MTN Mobile Money, gestion des stocks, sécurité des paiements – tout ce qu’il faut savoir pour réussir votre boutique en ligne.',
    category: 'ecommerce',
    publishedAt: '2025-04-20',
    image: mobileMoneyImg,
    readTime: '2 min',
  },
  {
    id: 4,
    slug: 'ia-pme-5-applications-concretes',
    title: "L'intelligence artificielle pour les PME : 5 applications concrètes (sans budget énorme)",
    excerpt:
      "Chatbots, génération de contenu, analyse d'avis : découvrez 5 applications concrètes de l'IA accessibles aux petites entreprises camerounaises.",
    category: 'ia',
    publishedAt: '2025-05-05',
    image: iaImg,
    readTime: '2 min',
  },
  {
    id: 5,
    slug: 'site-web-responsive-2025',
    title: "Pourquoi votre entreprise a besoin d'un site web responsive en 2025",
    excerpt:
      '80 % des Camerounais naviguent sur mobile. Un site non adapté vous fait perdre des clients et nuit à votre référencement. Explications et solutions.',
    category: 'seo',
    publishedAt: '2025-05-12',
    image: siteWebImg,
    readTime: '2 min',
  },
  {
    id: 6,
    slug: 'strategie-contenu-pme-3-piliers',
    title: 'Stratégie de contenu pour PME : les 3 piliers qui génèrent des clients gratuitement',
    excerpt:
      'Blog, vidéos, publications WhatsApp : comment attirer des prospects sans budget publicitaire, grâce au marketing de contenu.',
    category: 'ia',
    publishedAt: '2025-05-28',
    image: contentImg,
    readTime: '2 min',
  },
];

export const getArticleBySlug = (slug) => articles.find((a) => a.slug === slug);
