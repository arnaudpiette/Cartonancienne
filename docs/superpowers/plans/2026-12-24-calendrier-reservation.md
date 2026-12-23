# Calendrier de réservation : plan de développement

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** remplacer le champ date par un calendrier où les jours libres sont bleus, et donner à Séverine le même calendrier pour ouvrir ses jours.

**Architecture:** deux fonctions SQL additives fournissent les jours libres et remplacent les heures d’un jour. Un module pur construit la grille du mois pour les deux écrans. Le calendrier visiteur est animé par `booking.ts` ; celui de l’administration est rendu par le serveur, sans JavaScript.

**Tech Stack:** Astro 7 (SSR Vercel), TypeScript, Sass, Supabase/PostgreSQL, node:test, Playwright, axe. Aucune dépendance nouvelle.

**Spec:** `docs/superpowers/specs/2026-12-24-calendrier-reservation-design.md`

## Global Constraints

- Node 22.x. Branche `feat/calendrier-reservation`, issue de `main`.
- Aucune écriture sur Supabase Production ni depuis une Preview (elle partage cette base). Tests sur PostgreSQL local `127.0.0.1:55432` ou serveur factice.
- Migration additive : aucune table modifiée, `admin_set_availability` conservée.
- Fuseau `Europe/Paris`, semaine commençant le lundi, textes en français.
- Bleu `#082246`, chiffre `#fffdf9`. Cases de 44 px quand la largeur le permet, jamais moins de 40 px.
- Visibilité : six mois à partir d’aujourd’hui. Période SQL plafonnée à 190 jours.
- Plages par pas de 30 minutes, deux au plus par jour. Matin 10:00–13:00, après-midi 14:00–18:00. Répétition : 0, 4 ou 8 semaines suivantes.
- Une panne n’affiche jamais le message de vacances.

## Review Focus

1. Un jour se remplit pendant que la page est ouverte : le toucher affiche « aucun créneau » et sa case perd son bleu (tâche 3).
2. Le visiteur change de tirage pendant un chargement lent : la réponse tardive de l’ancien tirage est ignorée (tâche 3).
3. Il est 17 h et le dernier départ était à 16 h : aujourd’hui n’est plus bleu (tâche 1).
4. Séverine enregistre depuis une page restée ouverte la veille : le jour passé est refusé avec un message clair (tâches 1 et 5).
5. Des textes de réservation ont déjà été personnalisés dans l’administration : les nouveaux textes apparaissent quand même (tâche 4).

## Fichiers

| Fichier | Rôle |
| --- | --- |
| `supabase/migrations/20261224090000_booking_calendar.sql` (nouveau) | Les deux fonctions SQL |
| `src/lib/calendar.ts` (nouveau) | Grille du mois, dates, libellés ; sans accès réseau |
| `src/lib/agenda.ts` (nouveau) | État des jours côté admin, lecture du formulaire |
| `src/lib/availability.ts` (nouveau) | Lecture des jours libres pour l’API et la page |
| `src/styles/calendar.scss` (nouveau) | Style commun aux deux calendriers |
| `src/scripts/booking.ts`, `src/pages/reservation.astro` | Calendrier visiteur |
| `src/components/AdminCalendar.astro` (nouveau), `src/pages/admin/agenda.astro` | Calendrier de Séverine |
| `src/pages/api/reservations.ts`, `src/pages/api/admin/agenda.ts` | API |
| `src/content/reservation.json`, `src/lib/content/schemas.ts` | Textes |
| `tests/support/stub-supabase.mjs`, `tests/calendar.spec.ts`, `playwright.calendar.config.ts` (nouveaux) | Tests navigateur avec base factice |

---

### Task 1: Fonctions SQL

**Files:**
- Create: `supabase/migrations/20261224090000_booking_calendar.sql`
- Test: `tests/booking-db.test.mjs`

**Interfaces:**
- Produces: `public_available_days(p_service_slug text, p_from date, p_to date) returns table(day date)`
- Produces: `admin_replace_days(p_days date[], p_ranges jsonb) returns void`, avec `p_ranges` de la forme `[{"start":"10:00","end":"13:00"}]`
- Erreurs : `forbidden`, `invalid_range`, `past_day`, `booking_conflict:AAAA-MM-JJ`, `window_spans_days:AAAA-MM-JJ`

- [ ] **Step 1: Écrire les tests.** Charger la migration à la fin de la liste existante, puis ajouter des sous-tests. Utiliser des jours relatifs (`parisDay() + n`) pour ce qui dépend de l’horizon. `admin` désigne `asRole('authenticated', …, { app_metadata: { role: 'admin' } })`.

| Test | Attendu |
| --- | --- |
| Plage de 60 min | jour renvoyé pour `tarot-solo`, absent pour `roue-astrologique` |
| Jour dont tous les horaires sont réservés | absent |
| Aujourd’hui, plage ouverte dont le dernier départ est passé (plage insérée en SQL, de `now() - 3 h` à `now() + 30 min`) | absent |
| `p_to - p_from` = 191 | `/invalid_range/` |
| `anon` appelle `admin_replace_days` | `/permission denied/` |
| Compte connecté non admin | `/forbidden/` |
| Matin et après-midi, puis matin seul | une seule plage reste pour ce jour ; les autres jours sont intacts |
| `[]` | le jour n’a plus de plage |
| `10:15`, fin ≤ début, chevauchement, trois plages, liste de jours vide | `/invalid_range/` |
| Veille | `/past_day/` |
| Rendez-vous de 10:00 à 11:30, nouvelle plage 10:00–11:00 | `/booking_conflict:/` |
| Cinq jours dont le troisième en conflit | erreur nommant ce jour ; **aucun** des cinq modifié |
| Rendez-vous annulé hors des nouvelles heures | accepté |
| Plage existante à cheval sur minuit | `/window_spans_days:/` |
| 10:00–13:00 le jour du passage à l’heure d’été | les horaires commencent à 10:00, heure de Paris |

- [ ] **Step 2: Vérifier l’échec.** Démarrer une base jetable : `docker run -d --rm --name carto-pg -e POSTGRES_HOST_AUTH_METHOD=trust -p 127.0.0.1:55432:5432 postgres:17`. Sans Docker, un cluster local `initdb`/`pg_ctl` sur ce port convient. Lancer `npm run test:db`. Attendu : FAIL, fonction inexistante.

- [ ] **Step 3: Écrire la migration.**
  - Les deux fonctions : `security definer`, `set search_path = public, pg_temp`.
  - `public_available_days` : pour chaque jour de `greatest(p_from, aujourd’hui à Paris)` à `p_to`, garder ceux où `public_available_slots(p_service_slug, jour)` contient un `start_at > now()`.
  - `admin_replace_days`, dans cet ordre : droits ; validation des plages triées ; jours passés ; `lock table availability_windows in share row exclusive mode` ; plages à cheval ; conflits ; suppression des plages du jour (`open` et `blocked`) ; insertion des nouvelles.
  - Conflit : un rendez-vous `confirmed` dont `end_at > now()` et dont le début tombe ce jour-là n’est contenu dans aucune nouvelle plage.
  - Conversion locale : `(jour + heure) at time zone 'Europe/Paris'`.
  - Droits : `revoke execute … from public, anon, authenticated`, puis `grant` à `anon, authenticated` pour la première et à `authenticated` seul pour la seconde.

- [ ] **Step 4: Vérifier.** `npm run test:db`. Attendu : PASS, anciens sous-tests compris.

- [ ] **Step 5: Commit.** `git commit -m "feat: fonctions de calendrier des réservations"`

### Task 2: Grille et dates

**Files:**
- Create: `src/lib/calendar.ts`, `tests/calendar.test.ts`
- Modify: `package.json` (ajouter le test au script `test`)

**Interfaces:**
- Produces (dates `AAAA-MM-JJ`, mois `AAAA-MM`) :
  - `monthGrid(month: string): (string | null)[][]`
  - `addMonths(month: string, count: number): string`
  - `horizonDay(today: string): string`
  - `isMonth(value: string): boolean`
  - `monthLabel(month: string): string`, `dayLabel(day: string): string`
  - `repeatDays(day: string, weeks: 0 | 4 | 8): string[]`

- [ ] **Step 1: Écrire les tests.**

```ts
assert.deepEqual(monthGrid('2027-01')[0], [null, null, null, null, '2027-01-01', '2027-01-02', '2027-01-03']);
assert.equal(monthGrid('2027-02').length, 4);            // lundi 1er, 28 jours
assert.equal(monthGrid('2027-08').length, 6);            // dimanche 1er
assert.equal(monthGrid('2028-02').flat().filter(Boolean).length, 29);
assert.equal(addMonths('2026-12', 1), '2027-01');
assert.equal(addMonths('2027-01', -1), '2026-12');
assert.equal(horizonDay('2026-12-24'), '2027-06-24');
assert.equal(horizonDay('2026-08-31'), '2027-02-28');    // fin de mois
assert.equal(isMonth('2027-13'), false);
assert.equal(monthLabel('2027-01'), 'janvier 2027');
assert.equal(dayLabel('2027-01-07'), 'jeudi 7 janvier 2027');
assert.deepEqual(repeatDays('2027-03-22', 4), ['2027-03-22', '2027-03-29', '2027-04-05', '2027-04-12', '2027-04-19']);
assert.deepEqual(repeatDays('2027-03-22', 0), ['2027-03-22']);
```

- [ ] **Step 2: Vérifier l’échec.** `npm test`. Attendu : FAIL, module introuvable.
- [ ] **Step 3: Implémenter** en UTC à midi, pour qu’aucun fuseau ni changement d’heure ne décale un jour.
- [ ] **Step 4: Vérifier.** `npm test` et `npm run check`. Attendu : PASS, 0 erreur.
- [ ] **Step 5: Commit.** `git commit -m "feat: grille de calendrier partagée"`

### Task 3: Calendrier visiteur

**Files:**
- Create: `src/lib/availability.ts`, `src/styles/calendar.scss`
- Modify: `src/pages/api/reservations.ts`, `src/pages/reservation.astro`, `src/scripts/booking.ts`, `src/content/reservation.json`, `src/lib/content/schemas.ts`
- Test: `tests/reservation.spec.ts`, `tests/reservation.integration.spec.ts`, `tests/support/local-booking-server.mjs`

**Interfaces:**
- Consumes: `public_available_days`, fonctions de la tâche 2
- Produces: `availableDays(client, service: BookingServiceSlug): Promise<string[] | null>` (`null` = panne), d’aujourd’hui à `horizonDay`
- Produces: `GET /api/reservations?service=…` → `{ days: string[] }` ; avec `day`, réponse actuelle inchangée
- Produces: classes `.calendar`, `.calendar-day`, `.calendar-day--open`, `.calendar-day--selected`, `.calendar-day--booked`, et variable `--drawing-blue: #082246`

- [ ] **Step 1: Adapter les tests.** `mockSlots` répond `{ days: [day] }` sans paramètre `day` et `{ slots: [slot] }` avec. `day` est aujourd’hui + 30 jours et `slot` commence ce jour-là à 10:00, heure de Paris. `choose` clique sur le bouton `/disponible/` au lieu de remplir la date. Les plages 2030 du serveur d’intégration deviennent aujourd’hui + 30 et + 31 ; y charger la migration et autoriser `public_available_days`. Ajouter :

| Test | Attendu |
| --- | --- |
| Ouverture de l’étape 2 | mois du premier jour libre ; un seul bouton nommé « jeudi 7 janvier 2027, disponible » (date selon le jour simulé) |
| Couleurs | fond `rgb(8, 34, 70)`, texte `rgb(255, 253, 249)` |
| Jour non libre | pas un bouton, pas atteignable au clavier |
| Flèches | précédente désactivée au mois courant, suivante au mois de `horizonDay` |
| Sélection | `aria-pressed="true"`, horaires affichés, « Continuer » actif après le choix d’un horaire |
| Largeur 320 px | cases ≥ 40 px, aucun défilement horizontal, axe sans erreur |
| Jour rempli entre-temps (`slots: []`) | texte « Aucun créneau », jours relus, case sans bleu |
| Réponse lente du Tarot solo, puis passage à la Roue | seuls les jours de la Roue restent affichés |
| Panne des jours (503) | message d’erreur et « Réessayer » ; après succès, calendrier affiché |
| API : `service=constructor` sans `day` ; `day=` vide | 400 ; 400 |

  Le test « Invalid date » garde seulement sa partie e-mail : une date invalide ne peut plus être saisie.

- [ ] **Step 2: Vérifier l’échec.** `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/google-chrome npm run test:e2e -- reservation.spec.ts`. Attendu : FAIL sur le calendrier.

- [ ] **Step 3: Implémenter l’API** avec `url.searchParams.has('day')` pour distinguer les deux lectures.

- [ ] **Step 4: Implémenter le calendrier.** Un `<table>` avec en-têtes de jours ; les jours libres sont des `<button type="button">`. Les jours sont chargés une fois par tirage, les changements de mois ne font aucun appel. Garder l’`AbortController` existant. Après un conflit 409, relire les jours. Nouveaux textes sous `steps.date.calendar` :

```json
{ "previous": "Mois précédent", "next": "Mois suivant", "available": "disponible" }
```

  Remplacer `dateLabel` par « Choisissez un jour en bleu · heures de Paris ». `booking.ts` lit ces textes dans des attributs `data-*` rendus par la page, pour respecter les personnalisations de Séverine.

- [ ] **Step 5: Vérifier.** Commande de l’étape 2, puis `npm run test:integration`, `npm test`, `npm run check`. Attendu : PASS.
- [ ] **Step 6: Commit.** `git commit -m "feat: calendrier de réservation visiteur"`

### Task 4: Rien d’ouvert

**Files:**
- Create: `tests/support/stub-supabase.mjs`, `tests/calendar.spec.ts`, `playwright.calendar.config.ts`
- Modify: `src/lib/availability.ts`, `src/pages/reservation.astro`, `src/scripts/booking.ts`, `src/content/reservation.json`, `src/lib/content/schemas.ts`, `package.json` (script `test:calendar`)
- Test: `tests/calendar.spec.ts`, `tests/calendar.test.ts`, `tests/site-content.test.ts`

**Interfaces:**
- Consumes: `availableDays`
- Produces: `isClosed(results: (string[] | null)[]): boolean`, vrai seulement si tous les résultats sont des listes vides
- Produces: serveur factice sur `127.0.0.1:55434`. `POST /__state` fixe les réponses `{ days, windows, appointments, rpcError }` ; `GET /__calls` renvoie les appels RPC reçus. Il répond aussi à `/auth/v1/token` et `/auth/v1/user` avec un utilisateur `app_metadata.role = "admin"`, pour la tâche 5. L’application de test tourne sur le port 4324.

- [ ] **Step 1: Écrire les tests.**

```ts
assert.equal(isClosed([[], []]), true);
assert.equal(isClosed([[], ['2027-01-07']]), false);
assert.equal(isClosed([[], null]), false);
assert.equal(isClosed([null, null]), false);
```

  Dans `site-content.test.ts` : une version enregistrée de `reservation` contenant seulement `intro.title` conserve ce titre et reçoit les textes `closed` par défaut.

  Navigateur : deux tirages vides → titre « Les réservations reprennent bientôt », lien `/contact#formulaire`, aucun formulaire, axe sans erreur. Roue vide seulement → le message apparaît à l’étape 2 avec « Choisir l’autre tirage », qui ramène à l’étape 1. Panne SQL → formulaire présent, message absent.

- [ ] **Step 2: Vérifier l’échec.** `npm test && npm run test:calendar`. Attendu : FAIL.
- [ ] **Step 3: Implémenter.** La page lit les deux tirages en parallèle côté serveur. Textes sous `closed` :

```json
{
  "title": "Les réservations reprennent bientôt",
  "description": "Aucun créneau n’est ouvert pour le moment. Écrivez à l’atelier pour convenir d’un rendez-vous ou être prévenu de la reprise.",
  "href": "/contact#formulaire",
  "link": "Écrire à l’atelier",
  "otherService": "Choisir l’autre tirage"
}
```

- [ ] **Step 4: Vérifier.** Même commande, puis `npm run check`. Attendu : PASS.
- [ ] **Step 5: Commit.** `git commit -m "feat: message lorsque les réservations sont fermées"`

### Task 5: Calendrier de Séverine

**Files:**
- Create: `src/lib/agenda.ts`, `src/components/AdminCalendar.astro`, `tests/agenda.test.ts`
- Modify: `src/pages/admin/agenda.astro`, `src/pages/api/admin/agenda.ts`, `src/components/AdminNavigation.astro`, `src/styles/calendar.scss`, `package.json`
- Test: `tests/agenda.test.ts`, `tests/calendar.spec.ts`

**Interfaces:**
- Consumes: `admin_replace_days`, tâche 2, styles de la tâche 3, serveur factice de la tâche 4
- Produces:
  - `type DayRange = { start: string; end: string }`
  - `agendaDays(windows, appointments): Map<string, { ranges: DayRange[]; booked: number }>` (jours et heures de Paris ; plages `open` et rendez-vous `confirmed` seulement)
  - `parseAgendaForm(form: FormData, today: string): { days: string[]; ranges: DayRange[] } | { error: string }`
  - `agendaError(message: string): string`
- Champs : `day`, `action` (`save` ou `close`), `repeat` (`0`, `4`, `8`), `on1`, `start1`, `end1`, `on2`, `start2`, `end2`

- [ ] **Step 1: Écrire les tests unitaires.** `save` avec répétition 4 → cinq jours. `close` avec répétition 4 → un seul jour et `ranges: []`. Refusés avec leur texte : aucune plage cochée, fin avant début, chevauchement, veille. Textes exacts :

| Cas | Message |
| --- | --- |
| Aucune plage | « Choisissez au moins une plage, ou fermez ce jour. » |
| Heures invalides | « Vérifiez les heures : la fin doit suivre le début, sans chevauchement. » |
| Jour passé | « Ce jour est passé. Choisissez un jour à venir. » |
| `booking_conflict:2027-01-07` | « Rien n’a été modifié : un rendez-vous est confirmé le jeudi 7 janvier 2027 en dehors de ces heures. » |
| Autre erreur | « L’enregistrement a échoué. Rien n’a été modifié. » |

- [ ] **Step 2: Écrire les tests navigateur**, après connexion par `/login` sur le serveur factice :
  - un jour ouvert est bleu ; avec un rendez-vous, son nom accessible se termine par « ouvert, 1 rendez-vous » ;
  - un jour fermé propose 10:00–13:00 et 14:00–18:00, cochées ;
  - « Enregistrer » envoie à `admin_replace_days` les jours et plages attendus, puis revient sur le même mois et le même jour avec « Jour enregistré. » ;
  - « Fermer ce jour » envoie `[]` et affiche « Jour fermé. » ;
  - un conflit renvoyé par la base affiche le message ci-dessus ;
  - `?mois=2027-13&jour=abc` affiche le mois courant sans erreur ;
  - à 320 px : pas de défilement horizontal, axe sans erreur ;
  - tout le parcours fonctionne avec JavaScript désactivé.

- [ ] **Step 3: Vérifier l’échec.** `npm test && npm run test:calendar`. Attendu : FAIL.

- [ ] **Step 4: Implémenter.**
  - Mois et jour dans l’adresse : `/admin/agenda?mois=2027-01&jour=2027-01-07`. Navigation limitée du mois courant à celui de `horizonDay`.
  - Requêtes limitées au mois affiché, sans la limite de 30 lignes.
  - Heures dans des `<select>` par pas de 30 minutes, de 07:00 à 23:00, car les téléphones ignorent souvent le pas des champs horaires.
  - Supprimer le formulaire « Ouvrir ou bloquer » et la liste des plages. Conserver tels quels les rendez-vous et les notifications.
  - `POST /api/admin/agenda` garde sa réponse 403 aux visiteurs non connectés.
  - `AdminNavigation` : « Aucun jour ouvert : touchez un jour du calendrier pour ouvrir les réservations. »

- [ ] **Step 5: Vérifier.** `npm test && npm run test:calendar && npm run check`. Attendu : PASS.
- [ ] **Step 6: Commit.** `git commit -m "feat: calendrier d’ouverture dans l’agenda"`

### Task 6: Documentation et contrôle complet

**Files:**
- Modify: `README.md` (migration 15, notée « non appliquée en Production »), `docs/GUIDE-MODIFICATION-CONTENUS.md` (ouvrir, répéter, fermer un jour)

- [ ] **Step 1: Mettre à jour les deux documents.**
- [ ] **Step 2: Tout relancer.** `npm test && npm run check && npm run build && npm run test:db && npm run test:integration && npm run test:e2e && npm run test:calendar`. Attendu : PASS partout.
- [ ] **Step 3: Regarder** les deux calendriers à 390 px et 1440 px, et le message de fermeture. Envoyer les captures à Arnaud.
- [ ] **Step 4: Commit.** `git commit -m "docs: calendrier de réservation"`

## Mise en ligne : chaque étape attend l’accord d’Arnaud

1. Pousser la branche et ouvrir la pull request.
2. Appliquer la migration sur Supabase Production (`ujyftupbmveeztqqchje`), puis contrôler en lecture seule les fonctions et leurs droits.
3. Contrôler la Preview sans rien enregistrer, puis fusionner.
4. Fusionner `feat/notify-email` et vérifier un envoi réel avant d’ouvrir le premier créneau.

Retour arrière : annuler la fusion. Les fonctions ajoutées peuvent rester, l’ancien site ne les utilise pas. Les jours ouverts restent lisibles par l’ancien parcours.
