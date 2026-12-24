import { bookingServices, formatParis, isBookingService } from '../data/booking';
import { addMonths, dayLabel, horizonDay, monthGrid, monthLabel, parisDay } from '../lib/calendar';
import { reservation } from '../lib/content';

type Slot = { start_at: string; end_at: string };
type BookingResult = { id: string; startAt: string; duration: number; price: number; notification: 'sent' | 'pending' | 'simulation' };

export function initBooking() {
  const root = document.querySelector<HTMLElement>('#booking');
  if (!root?.querySelector('#booking-form')) return; // Page absente, ou réservations fermées.
  const get = <T extends HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const form = get<HTMLFormElement>('#booking-form');
  const panels = [...root.querySelectorAll<HTMLElement>('[data-step]')];
  const error = get<HTMLElement>('#booking-error');
  const calendar = get<HTMLElement>('#booking-calendar');
  const closedService = get<HTMLElement>('#booking-closed-service');
  const arrows = [...calendar.querySelectorAll<HTMLButtonElement>('[data-calendar]')];
  const options = get<HTMLElement>('#slots-options');
  const status = get<HTMLElement>('#slots-status');
  const retry = get<HTMLButtonElement>('#slots-retry');
  const submit = get<HTMLButtonElement>('#booking-submit');
  let step = 1;
  let days: string[] = [];
  let day = '';
  let month = '';
  let slots: Slot[] = [];
  let startAt = '';
  let busy = false;
  let requestId = '';
  let submittedPayload = '';
  let controller: AbortController | undefined;
  const service = () => new FormData(form).get('service')?.toString();
  const selectedOffer = () => { const slug = service(); return isBookingService(slug) ? bookingServices[slug] : null; };
  const field = (name: string) => form.elements.namedItem(name) as HTMLInputElement;

  function clearError() { error.hidden = true; error.textContent = ''; }
  function showError(message: string) { error.textContent = message; error.hidden = false; error.focus(); }
  function showStep(next: number) {
    step = next;
    clearError();
    panels.forEach((panel, index) => { panel.hidden = index + 1 !== step; });
    root!.querySelectorAll('[data-progress]').forEach((item, index) => {
      if (index + 1 === step) item.setAttribute('aria-current', 'step');
      else item.removeAttribute('aria-current');
    });
    get<HTMLElement>(`#step-${step}-title`).focus({ preventScroll: true });
    const top = root!.getBoundingClientRect().top;
    if (top < 0) root!.scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  function updateSlotButton() {
    get<HTMLButtonElement>('[data-step="2"] [data-next]').disabled = !slots.some(slot => slot.start_at === startAt);
  }
  function renderCalendar() {
    const today = parisDay();
    const bounds: Record<string, string> = { '-1': today.slice(0, 7), '1': horizonDay(today).slice(0, 7) };
    arrows.forEach(arrow => arrow.setAttribute('aria-disabled', String(month === bounds[arrow.dataset.calendar!])));
    get<HTMLElement>('#calendar-month').textContent = monthLabel(month);
    get<HTMLElement>('#calendar-days').replaceChildren(...monthGrid(month).map(week => {
      const row = document.createElement('tr');
      row.append(...week.map(date => {
        const cell = document.createElement('td');
        if (!date) return cell;
        if (!days.includes(date)) { cell.textContent = String(Number(date.slice(8))); return cell; }
        const button = document.createElement('button');
        button.type = 'button'; button.className = 'calendar-day calendar-day--open'; button.dataset.day = date;
        button.textContent = String(Number(date.slice(8)));
        button.setAttribute('aria-label', `${dayLabel(date)}, ${calendar.dataset.available}`);
        button.addEventListener('click', () => { if (day !== date) startAt = ''; day = date; markSelectedDay(); void loadSlots(); });
        cell.append(button);
        return cell;
      }));
      return row;
    }));
    markSelectedDay();
  }
  function markSelectedDay() {
    calendar.querySelectorAll<HTMLButtonElement>('[data-day]').forEach(button => {
      const selected = button.dataset.day === day;
      button.classList.toggle('calendar-day--selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
  }
  function clearSlots() {
    slots = [];
    updateSlotButton();
    options.replaceChildren();
    get<HTMLElement>('#slots-fieldset').hidden = true;
    retry.hidden = true;
    status.textContent = '';
    closedService.hidden = true;
  }
  /** Une seule lecture à la fois : la suivante annule la précédente, dont la réponse tardive est ignorée. */
  async function read(query: Record<string, string>, apply: (data: any, signal: AbortSignal) => void | Promise<void>) {
    controller?.abort();
    const current = new AbortController();
    controller = current;
    clearSlots();
    status.textContent = reservation.messages.searchingSlots;
    get<HTMLElement>('#booking-slots').setAttribute('aria-busy', 'true');
    try {
      const data = await request(query, current.signal);
      if (controller === current) await apply(data, current.signal);
    } catch (cause) {
      if (current.signal.aborted) return;
      status.textContent = cause instanceof Error ? cause.message : reservation.messages.availabilityLoadFailed;
      retry.hidden = false;
    } finally {
      if (controller === current) get<HTMLElement>('#booking-slots').setAttribute('aria-busy', 'false');
    }
  }
  async function request(query: Record<string, string>, signal: AbortSignal) {
    const response = await fetch(`/api/reservations?${new URLSearchParams({ service: service() || '', ...query })}`, { signal, cache: 'no-store' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || reservation.messages.availabilityUnavailable);
    return data;
  }
  function showDays(next: string[]) {
    days = next;
    if (!days.includes(day)) { day = ''; startAt = ''; }
    // Toujours un mois où il reste un jour bleu, s’il en existe un.
    if (!days.some(date => date.startsWith(month || '-'))) month = (days.find(date => date.slice(0, 7) >= month) ?? days[0] ?? parisDay()).slice(0, 7);
    renderCalendar();
    calendar.hidden = !days.length;
    closedService.hidden = !!days.length;
  }
  async function loadDays() {
    const offer = selectedOffer();
    get<HTMLElement>('[data-service-context]').textContent = offer ? `${offer.title} · ${offer.duration} ${reservation.messages.serviceDurationUnit} · ${offer.price} €` : '';
    if (!days.length) calendar.hidden = true;
    await read({}, data => {
      showDays(data.days);
      status.textContent = days.length ? '' : closedService.dataset.title!;
      if (day) void loadSlots();
    });
  }
  async function loadSlots() {
    // Page restée ouverte depuis la veille : ce jour est passé, on relit le calendrier.
    if (day < parisDay()) return loadDays();
    const previous = startAt;
    startAt = '';
    await read({ day }, async (data, signal) => {
      slots = data.slots;
      if (!slots.length) {
        // Le jour s’est rempli depuis l’affichage : on rafraîchit le calendrier.
        const fresh = await request({}, signal);
        if (signal.aborted) return;
        showDays(fresh.days);
        status.textContent = days.length ? reservation.messages.noAvailability : closedService.dataset.title!;
        status.focus({ preventScroll: true });
        return;
      }
      startAt = slots.some(slot => slot.start_at === previous) ? previous : '';
      const formatter = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
      for (const slot of slots) {
        const label = document.createElement('label');
        label.className = 'booking-slot';
        const input = document.createElement('input');
        input.type = 'radio'; input.name = 'startAt'; input.value = slot.start_at; input.checked = slot.start_at === startAt;
        input.addEventListener('change', () => { startAt = input.value; updateSlotButton(); });
        label.append(input, document.createTextNode(formatter.format(new Date(slot.start_at))));
        options.append(label);
      }
      get<HTMLElement>('#slots-fieldset').hidden = false;
      const label = dayLabel(day);
      status.textContent = `${label.charAt(0).toUpperCase()}${label.slice(1)} · ${slots.length} ${slots.length === 1 ? reservation.messages.availableSlot : reservation.messages.availableSlots}`;
      updateSlotButton();
    });
  }
  function validateDetails() {
    let firstInvalid: HTMLInputElement | undefined;
    for (const name of ['firstName', 'lastName', 'email'] as const) {
      const input = field(name);
      input.value = input.value.trim();
      const valid = input.checkValidity();
      input.setAttribute('aria-invalid', String(!valid));
      get<HTMLElement>(`#${name}-error`).textContent = valid ? '' : reservation.messages.fieldErrors[name];
      if (!valid && !firstInvalid) firstInvalid = input;
    }
    if (firstInvalid) { showError(reservation.messages.detailsError); firstInvalid.focus(); return false; }
    return true;
  }
  function summary(target: HTMLElement, result?: BookingResult) {
    const offer = selectedOffer();
    if (!offer) return;
    const rows = [
      [reservation.summaryLabels.service, offer.title], [reservation.summaryLabels.duration, `${result?.duration ?? offer.duration} ${reservation.messages.serviceDurationUnit}`],
      [reservation.summaryLabels.appointment, `${formatParis(result?.startAt ?? startAt)} · ${reservation.summaryLabels.timezone}`],
      [reservation.summaryLabels.price, `${result?.price ?? offer.price} €`],
      [reservation.summaryLabels.contact, `${field('firstName').value} ${field('lastName').value}\n${field('email').value}`],
    ];
    target.replaceChildren(...rows.map(([label, value]) => {
      const row = document.createElement('div'); const dt = document.createElement('dt'); const dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = value; row.append(dt, dd); return row;
    }));
  }
  function next() {
    if (busy) return;
    if (step === 1 && selectedOffer()) { showStep(2); void loadDays(); }
    else if (step === 2 && slots.some(slot => slot.start_at === startAt)) showStep(3);
    else if (step === 3 && validateDetails()) { summary(get('#booking-summary')); showStep(4); }
  }
  root.querySelectorAll<HTMLButtonElement>('[data-next]').forEach(button => button.addEventListener('click', next));
  root.querySelectorAll<HTMLButtonElement>('[data-back]').forEach(button => button.addEventListener('click', () => {
    if (busy) return;
    showStep(step - 1);
    if (step === 2) void loadDays();
  }));
  root.querySelectorAll<HTMLInputElement>('[name="service"]').forEach(input => input.addEventListener('change', () => {
    controller?.abort(); startAt = ''; slots = []; days = []; day = ''; month = '';
    get<HTMLButtonElement>('[data-step="1"] [data-next]').disabled = false;
  }));
  arrows.forEach(arrow => arrow.addEventListener('click', () => {
    if (arrow.getAttribute('aria-disabled') === 'true') return;
    month = addMonths(month, Number(arrow.dataset.calendar));
    renderCalendar();
  }));
  get<HTMLButtonElement>('#booking-other-service').addEventListener('click', () => { showStep(1); });
  retry.addEventListener('click', () => { void loadDays(); });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    if (step !== 4) { next(); return; }
    if (!validateDetails() || !selectedOffer() || !startAt) return;
    const payload = { service: service(), startAt, firstName: field('firstName').value, lastName: field('lastName').value, email: field('email').value };
    const fingerprint = JSON.stringify(payload);
    if (!requestId || fingerprint !== submittedPayload) { requestId = crypto.randomUUID(); submittedPayload = fingerprint; }
    busy = true;
    clearError();
    form.setAttribute('aria-busy', 'true');
    submit.disabled = true;
    get<HTMLButtonElement>('[data-step="4"] [data-back]').disabled = true;
    get<HTMLElement>('#booking-submit-status').textContent = reservation.messages.submitPending;
    try {
      const response = await fetch('/api/reservations', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...payload, requestId }) });
      const data = await response.json();
      if (!response.ok) {
        if (response.status === 409) { startAt = ''; day = ''; showStep(2); await loadDays(); }
        showError(data.error || reservation.messages.submitError);
        return;
      }
      const result = data.booking as BookingResult;
      if (!result?.id || !result.startAt) throw new Error('invalid_response');
      form.hidden = true;
      get<HTMLElement>('#booking-progress').hidden = true;
      summary(get('#confirmed-summary'), result);
      get<HTMLElement>('#booking-mail-status').textContent = result.notification === 'sent' ? reservation.messages.mailStatus.sent : result.notification === 'simulation' ? reservation.messages.mailStatus.simulation : reservation.messages.mailStatus.pending;
      get<HTMLElement>('#booking-confirmed').hidden = false;
      get<HTMLElement>('#confirmed-title').focus();
    } catch {
      showError(reservation.messages.serverResponseError);
    } finally {
      busy = false;
      form.setAttribute('aria-busy', 'false'); submit.disabled = false;
      get<HTMLButtonElement>('[data-step="4"] [data-back]').disabled = false;
      get<HTMLElement>('#booking-submit-status').textContent = '';
    }
  });
}
