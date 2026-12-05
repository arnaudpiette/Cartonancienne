/**
 * Catalogue des emplacements d’images du site.
 *
 * Chaque emplacement a des images par défaut (fichiers du dépôt, clé relative à
 * src/assets). Dès que Séverine modifie un emplacement depuis /admin/medias, la
 * liste enregistrée dans Supabase (table site_media) remplace ces valeurs :
 * ordre, légendes, liens, images masquées ou ajoutées.
 *
 * - picto   : un dessin détouré et bleuté (haut/droite des pages). Une seule image affichée.
 * - single  : une photo unique. Une seule image affichée.
 * - gallery : une série ordonnée.
 */
export type SlotKind = 'picto' | 'single' | 'gallery';

export interface DefaultMedia {
  asset: string;
  title?: string;
  caption?: string;
  alt?: string;
  link?: string;
}

export interface MediaSlot {
  key: string;
  page: string;
  label: string;
  kind: SlotKind;
  help?: string;
  /** Champs proposés dans l’admin pour cet emplacement. */
  fields?: ('title' | 'caption' | 'link')[];
  defaults: DefaultMedia[];
}

const range = (folder: string, count: number, ext = 'webp') =>
  Array.from({ length: count }, (_, index) => ({ asset: `${folder}/${String(index + 1).padStart(2, '0')}.${ext}` }));

const pick = (folder: string, numbers: number[]) => numbers.map((n) => ({ asset: `${folder}/${String(n).padStart(2, '0')}.webp` }));

const oeuvresChoisies: DefaultMedia[] = [
  ['01-cerf-vices', 'Cerf vices', 'Crayon fusain'],
  ['02-carte-de-voeux', 'Carte de vœux', 'Plume et encre de Chine'],
  ['03-mammouth', 'Mammouth', 'Crayon fusain'],
  ['04-moulin-a-vent', 'Moulin à vent', ''],
  ['05-un-vent-a', 'Un vent à…', ''],
  ['06-leche-botte', 'Lèche-botte', ''],
  ['07-dialogue-poetique', 'Dialogue poétique', ''],
  ['08-crabe-eau-forte', 'Crabe', 'Eau-forte'],
  ['09-i-rise', 'I rise', 'Linogravure · Mini Print Festival 2024, Cadaqués'],
  ['10-mini-print-festival', 'Mini Print Festival 2024', 'Finalistes, Cadaqués'],
  ['11-chapel-series', 'Chapel Series', '« Drawing in Lockdown », S.M.A.K. Gand, 2020'],
  ['12-rue-blanche', 'Rue Blanche, les 30 ans', 'Commande'],
  ['13-chocomoon', 'Chocomoon', 'Commande'],
  ['14-gin-cab', 'Gin CAB', 'Commande'],
  ['15-epicerie-du-chalet', 'L’Épicerie du Chalet', 'Commande'],
  ['16-chalet-de-la-foret', 'Le Chalet de la Forêt', 'Commande'],
  ['17-menu-de-noel', 'Menu de Noël', 'Commande'],
  ['18-recto-verso', 'Recto Verso', 'Illustration de presse'],
].map(([file, title, caption]) => ({ asset: `editorial/illustrations/oeuvres-choisies/${file}.webp`, title, caption, alt: caption ? `${title} — ${caption}` : title }));

const derniersProjets: DefaultMedia[] = [
  ['01-cover', 'Panorama 20', 'Couverture de l’album de Marie Warnant'],
  ['02-dream-about', 'Dream About', ''],
  ['03-le-souvenir-des-siens', 'Le souvenir des siens', ''],
  ['04-les-larmes-qui-ne-coulent-pas', 'Les larmes qui ne coulent pas', ''],
  ['05-apprivoise-moi', 'Apprivoise-moi', ''],
  ['06-eternel', 'Éternel infiniment', ''],
  ['07-regne', 'Règne', ''],
  ['08-trajet', 'Trajet', ''],
].map(([file, title, caption]) => ({ asset: `editorial/illustrations/derniers-projets/${file}.webp`, title, caption, alt: `Panorama 20 — ${title}` }));

// Vaisselle : sgraffite et mishima mélangés.
const sgraffite = range('editorial/ceramiques/sgraffite', 10);
const mishima = range('editorial/ceramiques/mishima', 4);
const vaisselle = [...sgraffite];
mishima.forEach((item, index) => vaisselle.splice(2 + index * 3, 0, item));

export const mediaSlots: MediaSlot[] = [
  // Accueil
  { key: 'accueil.oeuf', page: 'Accueil', label: 'Œuf du haut de page', kind: 'single', defaults: [{ asset: 'originals/oeuf-phenix-ivoire-ombre-douce.png', alt: 'Œuf Phoenix ivoire décoré par Séverine Piette' }] },
  { key: 'accueil.cabinet-picto', page: 'Accueil', label: 'Picto du Cabinet de curiosités', kind: 'picto', defaults: [{ asset: 'pictos/mammouth.webp' }] },
  {
    key: 'accueil.cabinet', page: 'Accueil', label: 'Cabinet de curiosités', kind: 'gallery', fields: ['title', 'caption', 'link'],
    help: 'Titre = nom de l’œuvre, légende = technique. Le lien est facultatif.',
    defaults: [
      { asset: 'editorial/accueil/cabinet/carte-de-voeux.webp', title: 'Carte de vœux', caption: 'Plume et encre de Chine', alt: 'Carte de vœux dessinée à la plume et à l’encre de Chine' },
      { asset: 'editorial/accueil/cabinet/crabe-eau-forte.webp', title: 'Crabe', caption: 'Eau-forte', alt: 'Crabe gravé à l’eau-forte' },
      { asset: 'editorial/accueil/cabinet/cerf-vices.webp', title: 'Cerf vices', caption: 'Crayon fusain', alt: 'Dessin au crayon fusain d’une enfant portant des bois de cerf' },
      { asset: 'originals/oeuf-phenix-ivoire-ombre-douce.png', title: 'Oeuf Phoenix', caption: 'Céramique peinte', alt: 'Oeuf en céramique ivoire décoré d’un phoenix bleu', link: '/oeuvres/oeuf-phenix' },
      { asset: 'originals/assiette-au-crabe.png', title: 'Assiette au crabe', caption: 'Céramique peinte', alt: 'Assiette en céramique blanche décorée d’un crabe bleu', link: '/oeuvres/assiette-au-crabe' },
      { asset: 'editorial/ceramiques/sgraffite/10.webp', title: 'Plateau poulpe', caption: 'Céramique sgraffite', alt: 'Plateau en céramique sombre décoré d’un poulpe en sgraffite', link: '/oeuvres/assiette-au-poulpe' },
    ],
  },
  { key: 'accueil.picto-tarot', page: 'Accueil', label: 'Picto Tarot (ange)', kind: 'picto', defaults: [{ asset: 'pictos/ange.webp' }] },
  { key: 'accueil.picto-illustration', page: 'Accueil', label: 'Picto Illustration (Moleskine)', kind: 'picto', defaults: [{ asset: 'pictos/moleskine.webp' }] },
  { key: 'accueil.picto-ateliers', page: 'Accueil', label: 'Picto Ateliers (cristaux)', kind: 'picto', defaults: [{ asset: 'pictos/cristaux.webp' }] },
  { key: 'accueil.portrait', page: 'Accueil', label: 'Portrait « Bonjour »', kind: 'single', defaults: [{ asset: 'editorial/bonjour/02.webp', alt: 'Séverine Piette, portrait par Charles Delcourt' }] },
  { key: 'accueil.atelier-picto', page: 'Accueil', label: 'Picto « Mon atelier »', kind: 'picto', defaults: [{ asset: 'pictos/crabe.webp' }] },
  { key: 'accueil.atelier', page: 'Accueil', label: 'Grande photo de l’atelier', kind: 'single', defaults: [{ asset: 'originals/atelier.jpeg', alt: 'Bureau couvert de dessins, d’objets et de carnets dans l’atelier de Séverine Piette' }] },
  { key: 'accueil.contact-picto', page: 'Accueil', label: 'Picto du bandeau bleu (contact)', kind: 'picto', help: 'Affiché en blanc sur le bandeau bleu.', defaults: [{ asset: 'pictos/un-vent.webp' }] },

  // Bonjour
  { key: 'bonjour.picto', page: 'Bonjour', label: 'Picto (autoportrait « La Lune »)', kind: 'picto', defaults: [{ asset: 'pictos/la-lune.webp' }] },
  { key: 'bonjour.portrait', page: 'Bonjour', label: 'Portrait', kind: 'single', fields: ['caption'], defaults: [{ asset: 'editorial/bonjour/02.webp', caption: '©Charles Delcourt', alt: 'Portrait de Séverine Piette' }] },
  { key: 'bonjour.atelier', page: 'Bonjour', label: 'Photo dans l’atelier', kind: 'single', fields: ['caption'], defaults: [{ asset: 'editorial/bonjour/01.webp', caption: '©Olivia Garcia Comorera', alt: 'Dans l’atelier de Séverine Piette' }] },

  // Illustration
  { key: 'illustration.picto', page: 'Illustration', label: 'Picto (carnet Moleskine)', kind: 'picto', defaults: [{ asset: 'pictos/moleskine.webp' }] },
  { key: 'illustration.derniers-projets', page: 'Illustration', label: 'Derniers projets — Panorama 20', kind: 'gallery', fields: ['title', 'caption', 'link'], defaults: derniersProjets },
  { key: 'illustration.oeuvres-choisies', page: 'Illustration', label: 'Œuvres choisies', kind: 'gallery', fields: ['title', 'caption', 'link'], help: 'Titre et technique de chaque œuvre.', defaults: oeuvresChoisies },
  { key: 'illustration.portfolio', page: 'Illustration', label: 'Portfolio papier — couverture', kind: 'single', defaults: [{ asset: 'editorial/illustrations/portfolio/planche-01.webp', alt: 'Couverture du portfolio d’illustration de Séverine Piette' }] },

  // Céramique
  { key: 'ceramique.picto', page: 'Céramique', label: 'Picto (signature SP.)', kind: 'picto', defaults: [{ asset: 'pictos/signature-sp.webp' }] },
  {
    key: 'ceramique.derniers-projets', page: 'Céramique', label: 'Derniers projets', kind: 'gallery', fields: ['title', 'caption', 'link'],
    defaults: [
      { asset: 'originals/oeuf-phenix-ivoire-ombre-douce.png', title: 'Oeuf Phoenix', caption: 'Céramique peinte', alt: 'Oeuf en céramique ivoire décoré d’un phoenix bleu', link: '/oeuvres/oeuf-phenix' },
      { asset: 'originals/assiette-au-crabe.png', title: 'Assiette au crabe', caption: 'Céramique peinte', alt: 'Assiette en céramique blanche décorée d’un crabe bleu', link: '/oeuvres/assiette-au-crabe' },
      { asset: 'editorial/ceramiques/sgraffite/10.webp', title: 'Plateau poulpe', caption: 'Céramique sgraffite', alt: 'Plateau en céramique sombre décoré d’un poulpe en sgraffite', link: '/oeuvres/assiette-au-poulpe' },
    ],
  },
  { key: 'ceramique.collection.oeufs', page: 'Céramique', label: 'Collection — Œufs alchimiques & amulettes', kind: 'gallery', fields: ['caption', 'link'], defaults: range('editorial/ceramiques/oeufs', 6) },
  { key: 'ceramique.collection.vaisselle', page: 'Céramique', label: 'Collection — Vaisselle', kind: 'gallery', fields: ['caption', 'link'], defaults: vaisselle },
  { key: 'ceramique.collection.porte-savon', page: 'Céramique', label: 'Collection — Porte-savon', kind: 'gallery', fields: ['caption', 'link'], defaults: range('editorial/ceramiques/porte-savon', 3) },
  { key: 'ceramique.collection.cadaques', page: 'Céramique', label: 'Collection — Spéciale Cadaqués', kind: 'gallery', fields: ['caption', 'link'], defaults: range('editorial/ceramiques/cadaques', 12) },
  {
    key: 'ceramique.collection.pieces-uniques', page: 'Céramique', label: 'Collection — Pièces uniques', kind: 'gallery', fields: ['caption', 'link'],
    defaults: [
      { asset: 'editorial/ceramiques/pieces-uniques/00-oeuf-de-dragon.webp', caption: 'Oeuf de dragon — voir la vidéo', alt: 'Oeuf de dragon en céramique', link: 'https://www.instagram.com/reel/C7lsokQNBiD/' },
      ...pick('editorial/ceramiques/pieces-uniques', [4, 5, 6, 7, 8, 10]),
    ],
  },
  { key: 'ceramique.collection.commandes', page: 'Céramique', label: 'Collection — Commandes et personnalisations', kind: 'gallery', fields: ['caption', 'link'], defaults: range('editorial/ceramiques/commandes', 8) },

  // Tarot
  { key: 'tarot.picto', page: 'Tarot', label: 'Picto (ange)', kind: 'picto', defaults: [{ asset: 'pictos/ange.webp' }] },
  { key: 'tarot.image', page: 'Tarot', label: 'Image « Le Bon Tarot »', kind: 'single', defaults: [{ asset: 'originals/tarot.jpg', alt: 'Le Bon Tarot de Séverine Piette' }] },
  { key: 'tarot.portes', page: 'Tarot', label: 'Illustration « Choisir une porte » (Dream About)', kind: 'picto', defaults: [{ asset: 'pictos/dream-about.webp' }] },

  // Ateliers
  { key: 'ateliers.picto', page: 'Ateliers', label: 'Picto (cristaux)', kind: 'picto', defaults: [{ asset: 'pictos/cristaux.webp' }] },
  { key: 'ateliers.frise', page: 'Ateliers', label: 'Atelier « Personnalise ta frise »', kind: 'gallery', help: 'La première image sert de vignette.', defaults: [{ asset: 'originals/atelier-frise.jpeg' }, ...range('editorial/ateliers/frise', 17)] },
  { key: 'ateliers.ceramique', page: 'Ateliers', label: 'Atelier « Décor sur céramique »', kind: 'gallery', help: 'La première image sert de vignette.', defaults: [{ asset: 'originals/atelier-ceramique.jpeg' }, ...range('editorial/ateliers/ceramique', 9)] },
  { key: 'ateliers.tarot-visionboard', page: 'Ateliers', label: 'Atelier « Tarot & Visionboard »', kind: 'gallery', help: 'La première image sert de vignette.', defaults: [{ asset: 'editorial/ateliers/tarot-visionboard/02.webp' }, ...pick('editorial/ateliers/tarot-visionboard', [1, 3, 4, 5, 6, 7, 8, 9])] },
  { key: 'ateliers.collage', page: 'Ateliers', label: 'Atelier « Collages surréalistes »', kind: 'gallery', help: 'La première image sert de vignette.', defaults: range('editorial/ateliers/collage', 2) },

  // Presse
  { key: 'presse.picto', page: 'Presse', label: 'Picto', kind: 'picto', defaults: [{ asset: 'pictos/cerf.webp' }] },
  {
    key: 'presse.galerie', page: 'Presse', label: 'Parutions', kind: 'gallery', fields: ['caption', 'link'],
    defaults: [
      { asset: 'editorial/presse/01.webp', caption: 'JT de la RTBF, le 26/01/2024' },
      ...pick('editorial/presse', [2, 3, 4, 5]).map((item) => ({ ...item, caption: 'La Libre Belgique, le 01/06/2025' })),
      ...pick('editorial/presse', [6, 7, 8]).map((item) => ({ ...item, caption: 'So Soir, le 01/06/2024' })),
      { asset: 'editorial/presse/09.webp', caption: 'Weekend le Vif, mars 2017' },
    ],
  },

  // Contact & réservation
  { key: 'contact.picto', page: 'Contact', label: 'Picto', kind: 'picto', defaults: [{ asset: 'pictos/moulin.webp' }] },
  { key: 'contact.illustration', page: 'Contact', label: 'Illustration (sucette chou de Bruxelles)', kind: 'single', defaults: [{ asset: 'editorial/contact/sucette.webp', alt: 'Illustration d’une sucette en chou de Bruxelles' }] },
  { key: 'reservation.picto', page: 'Réserver un tirage', label: 'Picto (flamme)', kind: 'picto', defaults: [{ asset: 'pictos/flamme.webp' }] },

  // Pages techniques
  { key: 'systeme.login', page: 'Pages techniques', label: 'Picto de la page de connexion', kind: 'picto', defaults: [{ asset: 'pictos/cristaux.webp' }] },
  { key: 'systeme.404', page: 'Pages techniques', label: 'Picto de la page introuvable (404)', kind: 'picto', defaults: [{ asset: 'pictos/mammouth.webp' }] },
];

export const mediaSlotMap = new Map(mediaSlots.map((slot) => [slot.key, slot]));
export type MediaSlotKey = (typeof mediaSlots)[number]['key'];
