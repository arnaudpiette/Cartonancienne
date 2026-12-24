# Modifier les contenus du site

## Depuis l’espace atelier (sans toucher au code)

Une fois connectée (`/login`), Séverine dispose de deux écrans :

- **Textes du site** (`/admin/textes`) : chaque page (et le menu, le pied de page, les titres d’onglets…) a un formulaire avec tous ses textes. On peut ajouter ou retirer des paragraphes et des éléments de liste. L’enregistrement est en ligne immédiatement ; « Revenir aux textes d’origine » efface la version enregistrée.
- **Images & ordre** (`/admin/medias`) : chaque emplacement d’image du site (pictos bleus, galeries, photos) est listé par page. On peut glisser-déposer pour changer l’ordre d’affichage, masquer une image, modifier titre, légende (technique), lien et description, envoyer de nouvelles images (JPEG, PNG, WebP, TIFF, HEIC — converties en WebP) et revenir aux images d’origine. L’option « Détourer et bleuter » transforme un dessin sur fond blanc en picto bleu transparent.

Les blocs facultatifs (témoignages, étapes de commande, disponibilité et prix des céramiques) restent masqués tant que leurs champs sont vides : il suffit de les remplir pour qu’ils apparaissent. Dans les pages légales, un lien s’écrit `[texte du lien](/adresse)`.

Ces écrans nécessitent la migration `20261205231551_site_content_and_media.sql`. Les prix et durées des réservations restent modifiables uniquement dans le code (voir plus bas).

## Ouvrir et fermer des jours de réservation

Dans **Mon agenda** (`/admin/agenda`), les jours ouverts sont bleus. Un point signale un rendez-vous confirmé.

1. Touchez un jour.
2. Cochez « Matin », « Après-midi » ou les deux, et changez les heures si besoin.
3. Pour garder les mêmes heures chaque semaine, choisissez 4 ou 8 semaines sous « Répéter ».
4. Touchez « Enregistrer ». Le jour devient bleu, ici et sur la page de réservation.

Pour retirer un jour, touchez-le puis « Fermer ce jour ». Un jour qui n’est pas bleu est fermé : pour des vacances, il n’y a rien à bloquer. Répéter remplace les heures déjà enregistrées sur les semaines concernées. Si un rendez-vous confirmé se trouve en dehors des nouvelles heures, rien n’est modifié et le jour concerné est indiqué.

Quand aucun jour n’est ouvert, la page de réservation affiche « Les réservations reprennent bientôt ». Ce texte se modifie dans **Textes du site**, page « Réserver un tirage ».

## Valeurs par défaut dans le dépôt

Les textes éditoriaux par défaut du site sont dans `src/content/`. Les composants et pages Astro affichent ces données sans en recopier les formulations.

## Fichiers de contenu

| Page ou contenu | Fichier JSON |
| --- | --- |
| Accueil et Cabinet de curiosités | [`src/content/accueil.json`](../src/content/accueil.json) |
| Bonjour | [`src/content/bonjour.json`](../src/content/bonjour.json) |
| Tarot et offres | [`src/content/tarot.json`](../src/content/tarot.json) |
| Ateliers | [`src/content/ateliers.json`](../src/content/ateliers.json) |
| Contact et modèles de messages | [`src/content/contact.json`](../src/content/contact.json) |
| Illustration | [`src/content/illustrations.json`](../src/content/illustrations.json) |
| Céramique | [`src/content/ceramiques.json`](../src/content/ceramiques.json) |
| Presse | [`src/content/presse.json`](../src/content/presse.json) |
| Réservation et libellés de son parcours | [`src/content/reservation.json`](../src/content/reservation.json) |
| Fiches des œuvres locales et textes alternatifs | [`src/content/oeuvres.json`](../src/content/oeuvres.json) |
| Navigation et libellés du menu | [`src/content/navigation.json`](../src/content/navigation.json) |
| Pied de page | [`src/content/footer.json`](../src/content/footer.json) |
| Titres et description SEO | [`src/content/seo.json`](../src/content/seo.json) |
| Libellés partagés des galeries | [`src/content/galerie.json`](../src/content/galerie.json) |
| Écran de connexion | [`src/content/login.json`](../src/content/login.json) |
| Mentions légales, confidentialité, CGV | [`src/content/legal.json`](../src/content/legal.json) |

Les imports et la validation TypeScript des fichiers JSON sont regroupés dans [`src/lib/content/`](../src/lib/content/).
Ce guide concerne les pages publiques ; les écrans et textes de l’administration restent dans leurs composants existants.

## Modifier un titre, un paragraphe ou un bouton

1. Ouvrez le fichier JSON de la page dans VS Code.
2. Repérez la section concernée, dont les clés suivent l’ordre d’affichage de la page. Par exemple, le titre d’introduction de Bonjour est dans `intro.title`; ses paragraphes sont dans les tableaux `sections[].paragraphs`.
3. Remplacez uniquement la valeur entre guillemets. Conservez les guillemets doubles, les virgules entre les propriétés et les crochets des listes.
4. Les libellés et les destinations des liens sont généralement conservés ensemble dans le même objet JSON.
5. Enregistrez le fichier (`Cmd+S` sur macOS, `Ctrl+S` sous Windows/Linux).

Les accents et la ponctuation sont préservés tels quels. N’ajoutez pas de commentaires dans un fichier JSON : le format JSON ne les accepte pas.

## Tarifs et réservations

Les titres, descriptions, prix et durées des séances réservables sont dans `bookingServices` de [`src/content/tarot.json`](../src/content/tarot.json). Le site et le traitement des réservations utilisent ces mêmes valeurs ; ne créez pas de copie des prix dans un autre fichier. Les libellés du formulaire, ses messages d’état et le texte du paiement sur place se trouvent dans `reservation.json`.

Les messages d’erreur retournés par les API et les règles de validation restent associés au code de réservation afin de préserver le comportement métier.

## Modifier un texte alternatif ou une image

Les images d’origine de chaque emplacement (fichier, titre, légende, lien, texte alternatif) sont déclarées dans `src/data/media-slots.ts`. Les pictos (dessins de Séverine détourés et teintés en bleu) sont dans `src/assets/pictos/` et ont volontairement un texte alternatif vide.

Les images sources sont organisées dans `src/assets/` et sont importées ou chargées par glob statique afin qu’Astro puisse les optimiser au build. Pour remplacer une image précise :

1. Placez la nouvelle image dans le dossier éditorial correspondant, sans déplacer d’autres fichiers.
2. Pour une image importée individuellement, modifiez son import dans la page Astro concernée (par exemple `src/pages/index.astro`) et gardez son texte alternatif dans le JSON.
3. Pour une galerie, placez le fichier dans `src/assets/editorial/…` puis ajoutez-le à l’emplacement voulu dans `src/data/media-slots.ts` (l’ordre de la liste est l’ordre d’affichage). Le plus simple reste l’écran `/admin/medias`.
4. Les chemins des vidéos publiques, comme la vidéo des céramiques, sont modifiables dans `ceramiques.json`.
5. Pour changer le visuel d’une œuvre locale du Cabinet, modifiez l’import et l’association de slug dans `src/data/artworks.ts`; son titre, sa description, son crédit et son texte alternatif restent éditables dans `oeuvres.json`.

Les chemins d’images importées ne sont pas stockés en JSON : Astro doit les connaître statiquement pour optimiser les fichiers de `src/assets/`. Les médias déjà gérés par l’administration et Supabase restent inchangés.

## Visualiser et vérifier en local

Utilisez Node 22.23.4, conformément au fichier `.nvmrc` :

```bash
nvm install 22.23.4
nvm use 22.23.4
npm run dev
```

Ouvrez `http://localhost:4321`, puis vérifiez la page modifiée aux formats desktop et mobile. Avant de publier, exécutez :

```bash
npm run check
npm test
npm run build
npm run preview
```

`npm run test:e2e` lance les tests navigateur. Les tests de base de données et d’intégration nécessitent une configuration dédiée et ne doivent pas être dirigés vers la Production.

## Publier avec le workflow du dépôt

Le dépôt utilise l’intégration Git de Vercel décrite dans le `README.md` : une branche de travail produit une Preview et la branche `main` déploie en Production. Il n’y a pas de workflow GitHub Actions de déploiement dans ce dépôt.

1. Vérifiez le contenu sur la Preview de votre branche.
2. Après validation, fusionnez le changement dans `main` selon le processus Git du projet.
3. Avant un déploiement, vérifiez le projet et l’environnement Vercel. Le réglage Node du projet Vercel doit être aligné séparément sur Node 22 ; `.nvmrc` ne modifie pas ce réglage distant.

Aucun changement Supabase n’est nécessaire pour modifier les fichiers éditoriaux du dépôt. Attention : une version enregistrée depuis l’administration a priorité sur le fichier JSON pour la page concernée.

## Revenir à une version précédente

Pour retrouver l’historique d’un fichier :

```bash
git log -- src/content/bonjour.json
```

Pour restaurer uniquement ce fichier depuis un commit donné, remplacez `<commit>` par son identifiant :

```bash
git restore --source=<commit> -- src/content/bonjour.json
```

Pour annuler un changement déjà publié, utilisez `git revert <commit>` afin de créer un commit d’annulation, puis suivez le workflow habituel de revue et de fusion.
