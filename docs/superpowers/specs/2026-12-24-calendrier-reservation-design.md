# Calendrier de réservation : conception

Date : 24 décembre 2026. Statut : validée par Arnaud le 24 décembre 2026.

## Pourquoi

Aucun créneau n’est ouvert et aucun rendez-vous n’est enregistré. Le visiteur teste les dates une par une ; Séverine saisit chaque plage à la main, sans pouvoir ensuite la corriger ni la retirer. L’objectif : voir les jours libres d’un coup d’œil, et ouvrir un jour en quelques gestes.

## Objectifs

- Un calendrier mensuel sur `/reservation`, où les jours libres sont bleus.
- Le même calendrier dans « Mon agenda », où Séverine ouvre, corrige et ferme ses jours.
- Un message clair quand rien n’est ouvert (vacances).

## Hors périmètre

- Paiement en ligne, réservation des ateliers, bons cadeaux, synchronisation Google Agenda ou iCal.
- Délai minimum avant un rendez-vous et pause entre deux séances : il n’y en a pas aujourd’hui, et ce projet n’en ajoute pas.
- Prix, durées, e-mails et étapes 1, 3 et 4 de la réservation : inchangés.

## À éviter absolument

- Afficher « en vacances » à cause d’une panne.
- Fermer un jour en laissant un rendez-vous confirmé hors des heures ouvertes.
- Faire des essais d’écriture depuis une Preview : elle utilise la base de production.

## Approches

1. **Calendrier visiteur seulement.** Plus rapide, mais l’ouverture des créneaux reste laborieuse.
2. **Même calendrier des deux côtés.** Un peu plus de travail, un seul geste à apprendre. **Choisie par Arnaud**, sur recommandation.

## Côté visiteur

```
        ‹  janvier 2027  ›
  lu    ma    me    je    ve    sa    di
                           1     2     3
   4     5     6    [7]    8    [9]   10

  Jeudi 7 janvier :  10:00   10:30   14:00
```

- Le calendrier remplace le champ date de l’étape 2. Il s’ouvre sur le mois du premier jour libre.
- Jour libre : case pleine `#082246` (le bleu des dessins de Séverine), chiffre `#fffdf9`. Autres jours : chiffre pâle, sans action.
- Jour choisi : la case garde son bleu et prend un double contour.
- Un jour est libre s’il reste au moins un horaire à venir assez long pour le tirage choisi (60 ou 90 minutes). Changer de tirage recalcule les jours.
- Toucher un jour affiche ses horaires dessous, avec le système actuel (départs toutes les 30 minutes).
- On voit six mois, à partir d’aujourd’hui. Les flèches s’arrêtent aux limites.
- Accessibilité : chaque jour libre est un vrai bouton annoncé « jeudi 7 janvier, disponible » ; cases de 44 px minimum quand la largeur le permet, jamais moins de 40 px.

### Rien d’ouvert

- Aucun jour libre pour les deux tirages : le parcours est remplacé dès l’arrivée par « Les réservations reprennent bientôt » et un bouton vers `/contact#formulaire`.
- Un seul tirage sans disponibilité : ce message s’affiche à l’étape 2, avec un retour vers l’autre tirage.
- Panne de lecture : message d’erreur et bouton « Réessayer », jamais le message de vacances.
- Ces textes vont dans `reservation.json`, donc modifiables dans « Textes du site ».

## Côté Séverine

```
        ‹  janvier 2027  ›
   4     5     6    [7]    8    [9•]  10        • = rendez-vous

  Jeudi 7 janvier
  [x] Matin        10:00 – 13:00
  [x] Après-midi   14:00 – 18:00
  Répéter : non / 4 semaines / 8 semaines
  ( Enregistrer )   ( Fermer ce jour )
```

- Un jour ouvert est bleu, même complet ; un point signale un rendez-vous confirmé.
- Toucher un jour montre ses heures. Un jour fermé propose Matin et Après-midi, avec des heures modifiables par pas de 30 minutes. Deux plages au plus par jour.
- Enregistrer remplace les heures du jour. « Fermer ce jour » les retire toutes.
- « Répéter » applique les mêmes heures au même jour des 4 ou 8 semaines suivantes.
- Si un rendez-vous confirmé se retrouvait hors des nouvelles heures, rien n’est enregistré et l’écran nomme le jour concerné. La règle vaut pour toute la répétition : tout passe, ou rien.
- Pour les vacances, il n’y a rien à bloquer : un jour non ouvert est fermé. Le formulaire « Ouvrir ou bloquer » disparaît.
- Déplacer ou annuler un rendez-vous, et relancer un e-mail : inchangés.

## Technique

- **Base, migration additive (deux fonctions et un index de lecture, aucune donnée modifiée) :**
  - `public_available_days(p_service_slug text, p_from date, p_to date)` renvoie les jours ayant un horaire futur, en s’appuyant sur `public_available_slots`. Période plafonnée à 190 jours. `security definer`, `search_path` fixé, exécution pour `anon` et `authenticated`. Elle n’expose que des dates.
  - `admin_replace_days(p_days date[], p_ranges jsonb)` remplace les plages des jours donnés dans une seule transaction. Elle vérifie `admin_booking()`, le pas de 30 minutes, l’ordre, l’absence de chevauchement et les rendez-vous confirmés. Une liste vide ferme les jours. Elle refuse une plage existante à cheval sur deux jours. Exécution pour `authenticated` seulement.
- **API :** `GET /api/reservations?service=…` sans `day` renvoie les jours ; avec `day`, le comportement actuel est conservé. `/api/admin/agenda` appelle la nouvelle fonction.
- **Interface :** une fonction commune construit la grille du mois (lundi en premier, Europe/Paris) et une même feuille de style habille les deux calendriers. Côté admin, la page est rendue par le serveur avec des liens et des formulaires (`?mois=2027-01&jour=2027-01-07`).
- **Fermeture et réservation simultanées :** si un visiteur confirme au moment où Séverine ferme le jour, le rendez-vous reste valable et visible dans l’agenda.
- `admin_set_availability` reste en base pour permettre un retour arrière.

## Vérification

- Grille : mois commençant un lundi ou un dimanche, février, changements d’heure.
- Base locale : 60 contre 90 minutes, jour complet, horaires passés, conflit pendant une répétition, accès anonyme refusé.
- Navigateur : parcours complet au mobile et au bureau, clavier, axe, base vide, panne puis nouvel essai. Les tests existants liés au champ date sont adaptés.

## Mise en ligne

1. Valider la migration en local.
2. Avec l’accord explicite d’Arnaud, l’appliquer sur Supabase Production. L’ancien site continue de fonctionner.
3. Contrôler la Preview en lecture seule, puis fusionner dans `main`.
4. Avant le premier créneau : vérifier que les e-mails partent réellement et arrivent à la bonne adresse (branche `feat/notify-email`).
5. Au retour de Séverine : ouvrir un premier jour avec elle.

## Choix proposés, à corriger librement

Bleu `#082246` plutôt que le bleu des boutons (`#173d62`) ; matin 10:00–13:00 et après-midi 14:00–18:00 ; répétition de 4 ou 8 semaines ; visibilité à six mois ; deux plages par jour ; « Les réservations reprennent bientôt ».

## Laissé au développeur

Découpage des fichiers, noms internes et détails d’animation, dans le style actuel du site.
