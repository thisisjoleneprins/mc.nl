import { eventUrl, selection } from './booking';

export function initBooking(picker: HTMLFormElement) {
  const { options, lengths, online, profile } = JSON.parse(picker.dataset.config!);
  const byId = (id: string) => document.getElementById(id)!;
  const select = (name: string) => picker.elements.namedItem(name) as HTMLSelectElement;
  const cut = select('cut'), style = select('style'), extra = select('extras');
  const request = byId('request-form') as HTMLDetailsElement;
  const form = request.querySelector('form')!;
  const next = byId('next') as HTMLAnchorElement;
  const review = byId('review');
  function render() {
    let message = '';
    if (extra.value === 'cut-coach' && cut.value) {
      cut.value = '';
      message = 'Cut & Coach includes your haircut, so a separate haircut is not needed.';
    }
    const colour = select('colour').value;
    const gated = colour !== 'consultation' && (!!colour || extra.value === 'colour-coach');
    byId('visit-row').hidden = !gated;
    byId('language-row').hidden = !['cut-coach', 'colour-coach', 'coaching', 'intake'].includes(extra.value);
    if (!gated) select('visit').value = 'first';
    // Let people select the desired add-on first. Keep it while explaining
    // the prerequisite instead of greying it out or silently clearing it.
    cut.disabled = extra.value === 'cut-coach';
    style.disabled = false;
    const params = new URLSearchParams();
    new FormData(picker).forEach((v, key) => params.set(key, String(v)));
    const state = selection(options, lengths, params, online);
    for (const input of picker.querySelectorAll('select')) {
      input.setCustomValidity(state.errors[input.name as keyof typeof state.errors] ?? '');
    }
    byId('lines').replaceChildren(...state.lines.map(line => {
      const item = document.createElement('li');
      item.textContent = line;
      return item;
    }));
    byId('total').textContent = state.price;
    byId('changes').textContent = message;
    byId('notice').textContent = state.notice;
    byId('reserved').textContent = state.event
      ? (state.consult ? 'Consultation only' : 'Appointment') + ' · ' + state.event.minutes + ' minutes' : '';
    form.querySelector<HTMLTextAreaElement>('textarea[name="selection"]')!.value = state.summary;
    form.toggleAttribute('data-ready', state.valid);
    request.hidden = false;
    request.open = !state.event;
    form.querySelectorAll<HTMLButtonElement>('button[type=submit]').forEach(button => { button.disabled = !state.valid; });
    next.hidden = !state.valid;
    next.href = state.event ? '#online-booking' : '#request-form';
    next.textContent = state.event ? 'Book online · See available times' : 'Send a request';
    if (online) {
      const anchor = byId('cal-link') as HTMLAnchorElement;
      const calendar = byId('book-cal');
      calendar.replaceChildren();
      calendar.hidden = true;
      byId('show-calendar').setAttribute('aria-expanded', 'false');
      byId('show-calendar').textContent = 'Choose a time';
      byId('online-booking').hidden = !state.event;
      const url = eventUrl(profile, state.event, state.notes);
      if (url) anchor.href = url;
      else anchor.removeAttribute('href');
    }
  }

  picker.addEventListener('change', render);
  picker.addEventListener('submit', e => {
    e.preventDefault();
    byId('selection').focus();
  });
  next.addEventListener('click', () => {
    if (next.hash === '#request-form') request.open = true;
    else if (byId('book-cal').hidden) byId('show-calendar').click();
  });
  form.addEventListener('submit', e => {
    if (!form.hasAttribute('data-ready') || !picker.reportValidity()) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener('pageshow', e => { if (e.persisted) render(); });
  render();
  review.hidden = true;
}
