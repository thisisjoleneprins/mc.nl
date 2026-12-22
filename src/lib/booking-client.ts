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
  const setDisabled = (id: string, disabled: boolean) => {
    const option = extra.querySelector<HTMLOptionElement>('option[value="' + id + '"]');
    if (option) option.disabled = disabled;
  };

  function render() {
    let message = '';
    if (extra.value === 'cut-coach' && cut.value) {
      cut.value = '';
      message = 'The separate haircut was removed because Cut & Coach includes it.';
    }
    if ((cut.value || extra.value === 'cut-coach') && style.value) {
      style.value = '';
      message += cut.value ? ' Standalone styling was removed. Choose Signature Blow-Dry after a haircut under Add-ons & coaching.'
        : ' For a styled finish with Cut & Coach, ask in your notes.';
    }
    if (!cut.value && extra.value === 'finish') {
      extra.value = '';
      message = 'The after-haircut finish was removed because it needs a haircut.';
    }
    const colour = select('colour').value;
    const gated = !!colour && colour !== 'consultation';
    const agreed = gated && select('visit').value === 'returning';
    if (!agreed && extra.value === 'colour-coach') {
      extra.value = '';
      message = 'Colour & Coach was removed because it needs an agreed colour treatment.';
    }
    byId('visit-row').hidden = !gated;
    byId('language-row').hidden = !['cut-coach', 'colour-coach', 'coaching', 'intake'].includes(extra.value);
    if (!gated) select('visit').value = 'first';
    cut.disabled = extra.value === 'cut-coach';
    style.disabled = !!cut.value || extra.value === 'cut-coach';
    setDisabled('finish', !cut.value);
    setDisabled('colour-coach', !agreed);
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
    next.hidden = !state.valid;
    next.href = state.event ? '#online-booking' : '#request-form';
    next.textContent = state.event ? 'See available times' : 'Send a request';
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
    if (!picker.reportValidity()) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  window.addEventListener('pageshow', e => { if (e.persisted) render(); });
  render();
  review.hidden = true;
}
