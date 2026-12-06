import accueil from '../content/accueil.json';
import ateliers from '../content/ateliers.json';
import bonjour from '../content/bonjour.json';
import ceramiques from '../content/ceramiques.json';
import contact from '../content/contact.json';
import footer from '../content/footer.json';
import galerie from '../content/galerie.json';
import illustrations from '../content/illustrations.json';
import legal from '../content/legal.json';
import login from '../content/login.json';
import navigation from '../content/navigation.json';
import presse from '../content/presse.json';
import reservation from '../content/reservation.json';
import seo from '../content/seo.json';
import tarot from '../content/tarot.json';

/**
 * Textes par défaut du site (fichiers JSON du dépôt). Séverine peut remplacer
 * chaque page depuis /admin/textes : la version enregistrée dans Supabase
 * (table site_content) est fusionnée sur ces valeurs, champ par champ.
 */
export const contentDefaults = {
  accueil,
  bonjour,
  illustrations,
  ceramiques,
  tarot,
  ateliers,
  presse,
  contact,
  reservation,
  navigation,
  footer,
  galerie,
  seo,
  login,
  legal,
};

export type SiteContent = typeof contentDefaults;
export type ContentPage = keyof SiteContent;

export const contentPages: { key: ContentPage; label: string; href?: string }[] = [
  { key: 'accueil', label: 'Accueil', href: '/' },
  { key: 'bonjour', label: 'Bonjour', href: '/bonjour' },
  { key: 'illustrations', label: 'Illustration', href: '/illustrations' },
  { key: 'ceramiques', label: 'Céramique', href: '/ceramiques' },
  { key: 'tarot', label: 'Tarot', href: '/tarot' },
  { key: 'ateliers', label: 'Ateliers', href: '/ateliers' },
  { key: 'presse', label: 'Presse', href: '/presse' },
  { key: 'contact', label: 'Contact', href: '/contact' },
  { key: 'reservation', label: 'Réserver un tirage', href: '/reservation' },
  { key: 'navigation', label: 'Menu & logo' },
  { key: 'footer', label: 'Pied de page' },
  { key: 'galerie', label: 'Galeries (textes communs)' },
  { key: 'seo', label: 'Référencement (titres des onglets)' },
  { key: 'login', label: 'Page de connexion', href: '/login' },
  { key: 'legal', label: 'Mentions légales, confidentialité et CGV', href: '/mentions-legales' },
];

export function isContentPage(value: unknown): value is ContentPage {
  return typeof value === 'string' && Object.hasOwn(contentDefaults, value);
}


/**
 * Fusionne une version enregistrée sur la structure par défaut.
 * - seules les clés connues sont conservées (pas d’injection de champs) ;
 * - un champ de type différent retombe sur la valeur par défaut ;
 * - les listes peuvent changer de longueur, chaque élément suit le modèle du
 *   premier élément par défaut ;
 * - les objets « dictionnaire » (clés libres, ex. pageTitles) gardent leurs clés par défaut.
 */
export function mergeContent<T>(defaults: T, override: unknown): T {
  if (Array.isArray(defaults)) {
    if (!Array.isArray(override)) return defaults;
    const template = defaults[0];
    if (template === undefined) return defaults;
    return override.map((item, index) => mergeContent(defaults[index] ?? template, item)) as T;
  }
  if (defaults && typeof defaults === 'object') {
    if (!override || typeof override !== 'object' || Array.isArray(override)) return defaults;
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(defaults as Record<string, unknown>)) {
      result[key] = mergeContent(value, (override as Record<string, unknown>)[key]);
    }
    return result as T;
  }
  if (typeof defaults === 'string') return (typeof override === 'string' ? override : defaults) as T;
  // Nombres et booléens (prix, durées, drapeaux techniques) ne sont pas modifiables depuis l’admin.
  return defaults;
}

export function buildContent(rows: { page: string; data: unknown }[] | null | undefined): SiteContent {
  const overrides = new Map((rows ?? []).filter((row) => isContentPage(row.page)).map((row) => [row.page, row.data]));
  const result = {} as Record<ContentPage, unknown>;
  for (const key of Object.keys(contentDefaults) as ContentPage[]) {
    result[key] = overrides.has(key) ? mergeContent(contentDefaults[key], overrides.get(key)) : contentDefaults[key];
  }
  return result as SiteContent;
}

/** Reconstruit un objet à partir de champs de formulaire « f:chemin.vers.0.champ ». */
export function contentFromForm(page: ContentPage, form: FormData): unknown {
  const root: Record<string, unknown> = {};
  for (const [name, value] of form.entries()) {
    if (!name.startsWith('f:') || typeof value !== 'string') continue;
    const path = name.slice(2).split('.');
    let node: Record<string, unknown> = root;
    path.forEach((segment, index) => {
      if (index === path.length - 1) { node[segment] = value.replace(/\r\n/g, '\n'); return; }
      node[segment] ??= {};
      node = node[segment] as Record<string, unknown>;
    });
  }
  return toArrays(root, contentDefaults[page]);
}

function toArrays(value: unknown, shape: unknown): unknown {
  if (Array.isArray(shape)) {
    if (!value || typeof value !== 'object') return [];
    return Object.entries(value as Record<string, unknown>)
      .filter(([key]) => /^\d+$/.test(key))
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([, item]) => toArrays(item, shape[0]));
  }
  if (shape && typeof shape === 'object' && value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([key, item]) => [key, toArrays(item, (shape as Record<string, unknown>)[key])]));
  }
  return value;
}
