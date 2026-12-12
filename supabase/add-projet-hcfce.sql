-- Ajoute la réalisation HCFCED dans la base (à lancer une fois dans Supabase › SQL Editor).
-- Le projet est placé en tête de liste ; il n'est pas ajouté deux fois.
insert into projects (slug, title, category, tagline, description, image_url, link, featured, problem, solution, tags, gallery, sort_order)
select
  'hcfce-diaspora',
  'HCFCED — Femmes Cheffes d''Entreprise de la Diaspora',
  'web',
  'Association · Site Web + tableau de bord',
  'Refonte complète du site d''un réseau de femmes entrepreneures : diaporama plein écran, annuaire des membres, agenda, adhésion en ligne avec justificatif de paiement, dons, et un tableau de bord sécurisé pour tout gérer sans toucher au code.',
  '/seed-images/hcfce-diaspora.webp',
  'https://hcfce-diaspora.fr',
  true,
  'Le Haut Conseil des Femmes Cheffes d''Entreprise de la Diaspora gérait ses adhésions par formulaire Google, ses événements et ses membres sur WhatsApp, sans site à la hauteur de son image ni outil pour mettre à jour son contenu. Le public, d''une quarantaine d''années en moyenne, avait besoin d''un site lisible et rassurant.',
  'Un site chic et lisible : accueil en plein écran avec photos et vidéos des membres, annuaire avec une page par membre, départements, agenda 2026-2027 avec export calendrier, adhésion en étapes sur téléphone avec règlement intérieur, virement et capture du paiement, page de dons. Un tableau de bord avec rôles et double authentification permet à l''équipe de tout modifier et de valider les paiements. Site pré-rendu pour Google et nom de domaine relié.',
  '["Site Web","Association","Tableau de bord","Supabase","Adhésion en ligne"]'::jsonb,
  '["/seed-images/hcfce-diaspora.webp","/seed-images/hcfce/accueil.webp","/seed-images/hcfce/a-propos.webp","/seed-images/hcfce/evenements.webp","/seed-images/hcfce/annuaire.webp","/seed-images/hcfce/adhesion.webp"]'::jsonb,
  coalesce((select min(sort_order) from projects), 0) - 1
where not exists (select 1 from projects where slug = 'hcfce-diaspora');
