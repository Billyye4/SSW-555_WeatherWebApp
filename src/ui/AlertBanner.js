// Active alerts for the location on screen and every saved location (US-07, #20).
// While a place is on screen the card stays visible, so "no alerts" is stated, not just implied.
export class AlertBanner {
  #root;
  #summary;
  #list;
  #onSelectLocation;

  constructor(rootEl, { onSelectLocation }) {
    this.#root = rootEl;
    this.#summary = rootEl.querySelector('[data-field="summary"]');
    this.#list = rootEl.querySelector('[data-field="list"]');
    this.#onSelectLocation = onSelectLocation;
  }

  // The line about the place on screen, or null when its alerts are listed instead.
  // `alerts` is undefined while checking, null if the check failed, or an Alert[].
  static summary(location, alerts) {
    if (alerts === undefined) return { kind: 'checking', text: `Checking for alerts in ${location.name}…` };
    if (alerts === null) return { kind: 'failed', text: `Couldn't check for alerts in ${location.name} right now.` };
    if (!alerts.length) return { kind: 'clear', text: `✓ No active alerts for ${location.name}.` };
    return null;
  }

  // entries: [{ location, alerts, isCurrent }]; only the current entry's alerts can be undefined or null.
  render(entries) {
    const items = entries.flatMap(({ location, alerts, isCurrent }) =>
      (alerts ?? []).map((alert) => this.#item(alert, location, isCurrent)));
    this.#list.replaceChildren(...items);

    const current = entries.find((entry) => entry.isCurrent);
    const summary = current ? AlertBanner.summary(current.location, current.alerts) : null;
    this.#summary.hidden = !summary;
    this.#summary.textContent = summary?.text ?? '';
    this.#summary.dataset.kind = summary?.kind ?? '';

    this.#root.hidden = !current && items.length === 0;
  }

  #item(alert, location, isCurrent) {
    const li = document.createElement('li');
    li.className = `alert alert-${alert.severity.toLowerCase()}`;

    const header = document.createElement('div');
    header.className = 'alert-header';
    const badge = document.createElement('span');
    badge.className = 'alert-badge';
    badge.textContent = `⚠ ${alert.severity}`;
    const title = document.createElement('strong');
    title.textContent = alert.title;
    const place = document.createElement('span');
    place.className = 'alert-place';
    place.textContent = location.name;
    header.append(badge, title, place);
    li.append(header);

    if (alert.headline) {
      const headline = document.createElement('p');
      headline.textContent = alert.headline;
      li.append(headline);
    }

    if (alert.description) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.textContent = alert.source === 'NWS' ? 'Details from the National Weather Service' : 'About this alert';
      const body = document.createElement('p');
      body.className = 'alert-description';
      body.textContent = alert.description;
      details.append(summary, body);
      li.append(details);
    }

    if (!isCurrent) {
      const view = document.createElement('button');
      view.type = 'button';
      view.className = 'alert-view';
      view.textContent = `View ${location.name} weather`;
      view.addEventListener('click', () => this.#onSelectLocation(location));
      li.append(view);
    }
    return li;
  }
}
