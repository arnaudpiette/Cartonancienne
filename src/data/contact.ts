import { contact } from '../lib/content';
import type { ContactContent } from '../lib/content/schemas';

export const contactEmail = contact.email;

export function contactHref(motif?: string, content: ContactContent = contact) {
  const item = contactMotif(motif, content);
  return `mailto:${content.email}?subject=${encodeURIComponent(item.subject)}&body=${encodeURIComponent(item.body)}`;
}

export function contactPageHref(motif: string) {
  return `/contact?motif=${encodeURIComponent(motif)}`;
}

export function contactMotif(motif?: string, content: ContactContent = contact) {
  return content.motives[motif || ''] || content.motives.ateliers;
}
