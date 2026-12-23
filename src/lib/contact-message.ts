import { bookingSender, notificationAddress, sendBookingMail } from './notifications';

export type ContactMessage = { motif: string; name: string; email: string; message: string };

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;

/** Pages autorisées comme retour après envoi, avec le paramètre d’état et l’ancre à viser. */
export const contactReturns: Record<string, { param: string; anchor: string }> = {
  '/contact': { param: 'envoi', anchor: '#formulaire' },
  '/ateliers': { param: 'inscription', anchor: '#prochaines-dates' },
};

export function validateContactMessage(form: FormData, motives: Record<string, unknown>): ContactMessage | null {
  const value = (key: string) => String(form.get(key) ?? '').replace(/\r\n/g, '\n').trim();
  const motif = value('motif');
  const name = value('name');
  const email = value('email').toLowerCase();
  const message = value('message');
  if (!Object.hasOwn(motives, motif)) return null;
  if (!name || name.length > 120 || CONTROL.test(name) || name.includes('\n')) return null;
  if (!email || email.length > 254 || !EMAIL.test(email)) return null;
  if (!message || message.length > 5000 || CONTROL.test(message)) return null;
  return { motif, name, email, message };
}

/** Un robot remplit le champ piège ou envoie le formulaire en moins de 2,5 secondes. */
export function looksAutomated(form: FormData, now = Date.now()) {
  if (String(form.get('website') ?? '').trim()) return true;
  const started = Number(form.get('started'));
  return Number.isFinite(started) && started > 0 && now - started < 2500;
}

export function contactMailPayload(input: ContactMessage, subject: string, settings: { adminEmail: string; from?: string }) {
  if (!settings.adminEmail) throw new Error('Adresse administrateur non configurée');
  return {
    from: settings.from || bookingSender,
    to: [settings.adminEmail],
    reply_to: input.email,
    subject: `${subject} — ${input.name}`,
    text: `Message envoyé depuis le site La Cartonancienne.\n\nNom : ${input.name}\nE-mail : ${input.email}\n\n${input.message}\n\nRépondez directement à cet e-mail pour écrire à ${input.name}.`,
  };
}

/** Envoi réel uniquement en mode « live » ; en mode « simulation » (tests), rien ne part. */
export async function deliverContactMessage(input: ContactMessage, subject: string) {
  const mode = import.meta.env.PRIVATE_BOOKING_MAIL_MODE;
  if (mode === 'simulation') {
    console.info('[contact message simulated]', { motif: input.motif });
    return { delivered: true, simulated: true };
  }
  if (mode !== 'live') throw new Error('Envoi d’e-mails non configuré');
  const payload = contactMailPayload(input, subject, { adminEmail: notificationAddress(import.meta.env.PRIVATE_NOTIFY_EMAIL, import.meta.env.PRIVATE_ADMIN_EMAIL), from: import.meta.env.PRIVATE_MAIL_FROM });
  return sendBookingMail(payload as Parameters<typeof sendBookingMail>[0], import.meta.env.PRIVATE_RESEND_API_KEY, `contact-${crypto.randomUUID()}`);
}
