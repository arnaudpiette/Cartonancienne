export interface LinkContent {
  href: string;
  label: string;
}

export interface HomeContent {
  brandSignature: string;
  hero: { titleLines: string[]; eggAlt: string; scrollLabel: string; quickLinksLabel: string; quickLinks: LinkContent[]; cta: LinkContent };
  gift: { eyebrow: string; title: string; description: string; link: string; href: string };
  atelier: { caption: string };
  gallery: { title: string; linksLabel: string; illustrationsHref: string; illustrationsLink: string; ceramicsHref: string; ceramicsLink: string };
  splitLinks: {
    illustrations: { href: string; eyebrow: string; title: string; link: string };
    tarot: { href: string; eyebrow: string; title: string; link: string };
    workshops: { href: string; eyebrow: string; title: string; link: string };
  };
  about: { href: string; eyebrow: string; title: string; link: string };
  press: { href: string; eyebrow: string; title: string; description: string; link: string; outletsLabel: string; outlets: string[] };
  contact: { href: string; description: string; link: string };
}

export interface BonjourContent {
  intro: { eyebrow: string; title: string; lead: string; practices: string };
  sections: { title: string; paragraphs: string[] }[];
  closing: string;
  links: { ariaLabel: string; eyebrow: string; items: LinkContent[] };
}

export interface TarotContent {
  intro: { eyebrow: string; title: string; imageAlt: string; paragraphs: string[]; linkHref: string; link: string };
  offersHeading: { eyebrow: string; title: string };
  pricingDurationUnit: string;
  bookingServices: {
    solo: { title: string; description: string; price: number; duration: number };
    astrologicalWheel: { title: string; description: string; price: number; duration: number };
  };
  offers: {
    solo: { number: string; status: string; title: string; link: string };
    astrologicalWheel: { number: string; status: string; title: string; link: string };
    event: { number: string; title: string; description: string; link: string; contactMotif: string };
    gift: { number: string; title: string; description: string; link: string; contactMotif: string };
  };
  editorial: { eyebrow: string; title: string; paragraphs: string[] };
}

export interface AteliersContent {
  intro: { eyebrow: string; title: string; description: string };
  cards: { slug: string; eyebrow: string; title: string; description: string; imageAlt: string }[];
  detail: { open: string; close: string; practical: string; link: string; contactMotif: string };
  workshopActions: {
    ariaLabel: string;
    dates: { eyebrow: string; title: string; description: string; link: string; contactMotif: string };
    privatisation: { eyebrow: string; title: string; description: string; link: string; contactMotif: string };
  };
  editorial: {
    eyebrow: string;
    title: string;
    paragraphs: string[];
    finalLink: string;
    finalContactMotif: string;
  };
}

export interface ContactMotive {
  label: string;
  subject: string;
  body: string;
}

export interface ContactContent {
  email: string;
  intro: { eyebrow: string; title: string; description: string };
  selection: { eyebrow: string; description: string; openLink: string; returnHref: string; returnLink: string };
  choices: {
    eyebrow: string;
    title: string;
    items: { number: string; title: string; description: string; links: { motif: string; label: string }[] }[];
  };
  direct: {
    name: string;
    phone: string;
    phoneHref: string;
    instagramHandle: string;
    instagramHref: string;
    reservationHref: string;
    reservationLink: string;
    photoAlt: string;
  };
  motives: Record<string, ContactMotive>;
}

export interface NavigationContent {
  brand: { homeHref: string; leading: string; emphasis: string; homeLabel: string };
  links: LinkContent[];
  desktopAriaLabel: string;
  mobileAriaLabel: string;
  login: LinkContent;
  cta: LinkContent;
  menu: { openLabel: string; closeLabel: string };
}

export interface FooterContent {
  homeHref: string; homeLabel: string; tagline: string; navLabel: string; copyright: string;
  press: LinkContent; contact: LinkContent; instagram: LinkContent & { handle: string }; legal: LinkContent; privacy: LinkContent; terms: LinkContent; login: LinkContent; credit: LinkContent;
}

export interface SeoContent {
  siteName: string;
  defaultTitle: string;
  defaultDescription: string;
  shareImageAlt: string;
  pageTitles: Record<string, string>;
  pageDescriptions: Record<string, string>;
}

export interface GalleryContent {
  eyebrow: string;
  filters: { ariaLabel: string; all: string; illustrations: string; ceramics: string };
  emptyState: string;
  cardLink: string;
  editorialImageAltSeparator: string;
  detail: { backLink: string; yearLabel: string; creditLabel: string };
}

export interface ArtworkContent {
  slug: string;
  title: string;
  category: string;
  categoryLabel: string;
  alt: string;
  credit: string;
  description: string;
}

export interface ArtworksContent {
  artworks: ArtworkContent[];
}

export interface IllustrationsContent {
  intro: { eyebrow: string; title: string; description: string };
  latest: { eyebrow: string; title: string; description: string; link: string; linkHref: string };
  selection: { eyebrow: string; title: string; description: string };
  portfolio: { eyebrow: string; title: string; downloadHref: string; downloadLink: string; projectHref: string; projectLink: string };
}

export interface CeramiquesContent {
  intro: { eyebrow: string; title: string; description: string };
  galleryTitle: string;
  editorial: {
    title: string;
    paragraphs: string[];
    videoSrc: string;
    videoFallback: string;
    commissionHref: string;
    commissionLink: string;
    collectionsTitle: string;
    collections: { slug: string; title: string; description: string; link: string; linkHref: string }[];
  };
}

export interface PresseContent {
  eyebrow: string;
  title: string;
  description: string;
  linksLabel: string;
  links: (LinkContent & { external: boolean })[];
  galleryLabel: string;
}

export interface ReservationContent {
  intro: { eyebrow: string; title: string };
  noscript: { beforeLink: string; contactHref: string; link: string; afterLink: string };
  closed: { title: string; description: string; href: string; link: string; otherService: string };
  progress: { ariaLabel: string; labels: string[] };
  steps: {
    service: { eyebrow: string; title: string; legend: string; servicePrefix: string; selectedLabel: string };
    date: { eyebrow: string; title: string; dateLabel: string; calendar: { previous: string; next: string; available: string }; slotsLegend: string };
    details: {
      eyebrow: string;
      title: string;
      firstNameLabel: string;
      lastNameLabel: string;
      emailLabel: string;
      privacyBeforeLink: string;
      privacyContactHref: string;
      privacyLink: string;
    };
    confirmation: { eyebrow: string; title: string; submit: string };
  };
  buttons: { continue: string; back: string; retry: string };
  paymentOnSite: string;
  confirmation: { eyebrow: string; title: string; questionHref: string; questionLink: string };
  messages: {
    searchingSlots: string;
    availabilityUnavailable: string;
    availableSlot: string;
    availableSlots: string;
    noAvailability: string;
    availabilityLoadFailed: string;
    fieldErrors: { firstName: string; lastName: string; email: string };
    detailsError: string;
    submitPending: string;
    submitError: string;
    serverResponseError: string;
    mailStatus: { sent: string; simulation: string; pending: string };
    serviceDurationUnit: string;
  };
  summaryLabels: { service: string; duration: string; appointment: string; price: string; contact: string; timezone: string };
}

export interface LoginContent {
  eyebrow: string;
  title: string;
  errors: { notConfigured: string; invalidCredentials: string };
  usernameLabel: string;
  passwordLabel: string;
  showPassword: string;
  hidePassword: string;
  submit: string;
}

export interface TestimonialsContent {
  eyebrow: string;
  title: string;
  items: { quote: string; author: string }[];
}

export interface LegalDocumentContent {
  eyebrow: string;
  title: string;
  updated: string;
  intro: string;
  sections: { title: string; paragraphs: string[] }[];
}

export interface LegalContent {
  linksLabel: string;
  mentions: LegalDocumentContent;
  privacy: LegalDocumentContent;
  terms: LegalDocumentContent;
}
