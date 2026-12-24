# La Cartonancienne

Site Astro de Séverine Piette, rendu côté serveur avec l’adaptateur Vercel. Les pages publiques, l’administration et les API sont dans `src/pages/`. Astro/Sharp produit les variantes WebP nécessaires au build à partir des images source.

## Environnement local

Utiliser Node 22.23.4, indiqué dans `.nvmrc` ; `package.json` accepte Node 22.x.

```bash
nvm install 22.23.4
nvm use 22.23.4
npm ci
npm run dev
```

Ouvrir `http://localhost:4321`. Les commandes de vérification disponibles sont `npm run check`, `npm test`, `npm run build` et `npm run test:e2e`. `npm run preview` sert à vérifier le build local. `npm run test:calendar` vérifie l’agenda et le message de fermeture avec un faux Supabase local. Les tests de base de données (`npm run test:db`) et d’intégration (`npm run test:integration`) nécessitent une configuration dédiée ; ne pas les diriger vers la Production.

Le build utilise `output: 'server'` et `@astrojs/vercel` dans `astro.config.mjs`. Une branche de travail déploie une Preview ; la branche `main` déploie en Production. Vérifier le projet et l’environnement Vercel avant toute opération de déploiement. Le réglage Node du projet Vercel doit être aligné séparément avec Node 22 avant mise en ligne ; le fichier `.nvmrc` ne change pas ce réglage distant.

## Services et configuration

- Astro/Vercel : pages, API et rendu serveur.
- Supabase Auth, PostgreSQL et Storage : connexion, réservations, œuvres et médias. Le bucket `artworks` est privé ; `/api/artwork-image` contrôle la publication avant de servir une image.
- Resend : transport des notifications de réservation et des messages du formulaire de contact lorsque `PRIVATE_BOOKING_MAIL_MODE` vaut `live`. En mode `simulation`, rien ne part ; avec toute autre valeur, le formulaire de contact affiche une erreur et propose d’écrire depuis la messagerie. Les messages sont envoyés à `PRIVATE_NOTIFY_EMAIL` (à défaut `PRIVATE_ADMIN_EMAIL`, qui reste l’identifiant de connexion à l’administration), avec l’adresse du visiteur en réponse (`reply_to`) ; ils ne sont pas stockés dans Supabase.
- Vercel Web Analytics : composant `@vercel/analytics` chargé sur les pages publiques (sans cookie). Les statistiques n’apparaissent qu’une fois Web Analytics activé dans le tableau de bord Vercel du projet.
- One.com : DNS et messagerie du domaine. Le réglage `Reply-To` du site ne crée pas de boîte mail chez One.com.

Supabase Production est l’unique projet utilisé par le site (`ujyftupbmveeztqqchje`). Les environnements Vercel Preview et Production restent séparés, mais leurs variables Supabase doivent viser ce même projet. Ne jamais copier de clé dans le dépôt ni utiliser une clé `service_role` dans l’application. Le Login utilise Supabase Auth côté serveur ; l’autorisation administrateur vient de `app_metadata.role`. Ne jamais inscrire de mot de passe dans le code ou la documentation. Voir [docs/supabase-environments.md](docs/supabase-environments.md) pour les règles d’exploitation.

## Migrations locales

Le dépôt contient, dans `supabase/migrations/` :

1. `001_cartonancienne.sql`
2. `002_booking_agenda.sql`
3. `003_fix_booking_slot_ambiguity.sql`
4. `004_fix_agenda_admin_grants.sql`
5. `005_fix_agenda_move_ambiguity.sql`
6. `006_notification_delivery_outbox.sql`
7. `007_artwork_portfolio_management.sql`
8. `008_published_artworks_require_slug.sql`
9. `009_booking_request_idempotency.sql`
10. `20261111222342_keep_legacy_booking_rpc_during_rollout.sql`
11. `20261112000222_notification_email_event_timestamp.sql`
12. `20261116215223_harden_booking_rpc_and_delivery.sql`
13. `20261205231551_site_content_and_media.sql` — tables `site_content` et `site_media`, bucket public `site-media` (textes et images modifiables depuis l’administration). Appliquée sur Supabase Production le 6 décembre 2026 (version distante `20261205231551`).
14. `20261206090000_restrict_rpc_execute.sql` — retire l’accès anonyme aux fonctions d’administration de l’agenda et le droit implicite `PUBLIC` sur les fonctions du tunnel de réservation (les fonctions publiques restent appelables par `anon`, par conception). Appliquée sur Supabase Production le 6 décembre 2026 via l’éditeur SQL : elle n’apparaît donc pas dans l’historique `supabase_migrations` du projet distant.
15. `20261224090000_booking_calendar.sql` — fonctions `public_available_days` (jours libres du calendrier) et `admin_replace_days` (heures d’un jour), et un index sur les plages. Aucune donnée modifiée. Appliquée sur Supabase Production le 24 décembre 2026 ; l’historique distant l’enregistre sous `20261224184026`.

La présence de ces fichiers ne prouve pas que l’historique distant est aligné. Vérifier en lecture seule les objets et versions réellement présents sur Supabase Production avant toute proposition de migration. Ne pas rejouer les anciennes migrations sur des objets existants ; aucune migration ou écriture de test ne doit être appliquée en Production sans autorisation explicite.

## Réservations et images

Les créneaux sont gérés dans `/admin/agenda`. Séverine y ouvre ses jours sur un calendrier ; un jour non ouvert est fermé. Le même calendrier (`src/lib/calendar.ts`, `src/styles/calendar.scss`) affiche en bleu, dans `/reservation`, les jours où il reste un horaire assez long pour le tirage choisi. Sans aucun jour libre pour les deux tirages, la page affiche « Les réservations reprennent bientôt ». Les réservations et notifications utilisent les fonctions et la boîte d’envoi définies par les migrations locales ; les dates sont affichées en `Europe/Paris`. L’envoi réel exige une configuration serveur explicite et une validation séparée. Le tunnel public est dans `/reservation`. Le compte rendu de recette est dans [reservation-qa.md](reservation-qa.md).

Toutes les images et tous les pictos du site sont décrits par des « emplacements » dans `src/data/media-slots.ts` (images d’origine, légendes, liens). Séverine peut les remplacer, les réordonner, les masquer ou en ajouter depuis `/admin/medias` ; les textes de toutes les pages se modifient depuis `/admin/textes`. Les versions enregistrées vivent dans Supabase (`site_media`, `site_content`) et se superposent aux valeurs du dépôt ; sans migration ou en cas d’erreur de lecture, le site affiche les valeurs du dépôt. Les pictos sont des dessins de Séverine détourés et teintés en bleu encre (`#082246`) dans `src/assets/pictos/` ; l’envoi d’une image avec l’option « Détourer et bleuter » applique le même traitement côté serveur (`src/lib/media-processing.ts`). Les prix et durées des réservations ne sont pas modifiables depuis l’administration. L’inventaire des sources et variantes est dans [IMAGE_AUDIT.md](IMAGE_AUDIT.md). Les fichiers originaux exclus du build restent protégés par `.gitignore` ; `dist/`, `.astro/`, `.vercel/`, les résultats Playwright et les fichiers d’environnement ne doivent pas être versionnés.

Les images d’origine passent par `astro:assets` (sharp) avec une qualité de 70 (72 pour les pictos) et des variantes responsives. Les images envoyées depuis l’administration sont converties en WebP à l’envoi, puis servies elles aussi en variantes redimensionnées par `/_image` (le domaine Supabase Storage est autorisé dans `image.remotePatterns`).

## Référencement (SEO)

- `PUBLIC_SITE_URL` doit être l’adresse principale du site, **avec www** : `https://www.lacartonancienne.com`. Elle sert aux URL canoniques, au plan du site (`/sitemap-index.xml`), à `robots.txt` et aux images de partage. Une adresse qui redirige (sans www) ferait pointer Google vers une redirection.
- Les URL n’ont pas de barre finale (`/tarot`) ; `/tarot/` redirige en 308.
- Titres et descriptions de chaque page : `src/content/seo.json`, modifiables dans `/admin/textes` → Référencement. Les fiches œuvres utilisent leur titre et leur description.
- Image de partage par défaut : `public/og-default.jpg` (1200 × 630, photo de l’atelier).
- Données structurées : `ProfessionalService` sur toutes les pages, `WebSite` sur l’accueil.

## Conversion, contact et pages légales

- Formulaire de contact (`/contact#formulaire`) et inscription « prochaines dates » (`/ateliers#prochaines-dates`) : `src/pages/api/contact.ts` et `src/lib/contact-message.ts` (contrôle de l’origine, validation, champ piège et délai minimal contre les robots, adresses de retour limitées).
- Bon cadeau, accès rapides de l’accueil, médias de presse, témoignages (masqués tant qu’ils sont vides), étapes de commande d’illustration, disponibilité et prix des collections de céramique : tous modifiables depuis `/admin/textes`.
- Données structurées `ProfessionalService` (JSON-LD) et descriptions par page dans `seo.json`.
- Un bandeau d’alerte s’affiche dans l’administration lorsqu’aucun créneau futur n’est ouvert dans l’agenda.
- Pages légales `/mentions-legales`, `/confidentialite` et `/conditions-generales`, liées dans le pied de page et modifiables depuis `/admin/textes` (« Mentions légales, confidentialité et CGV »). Les liens s’écrivent `[texte](/adresse)` dans les paragraphes. Ces textes sont une base à faire valider : le numéro d’entreprise (BCE), l’adresse exacte, les délais d’annulation et les durées de conservation doivent être confirmés par Séverine.
