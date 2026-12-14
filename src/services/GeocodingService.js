import { Location } from '../models/Location.js';

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' });

// Turns a city name into Locations (US-05), and coordinates into a city name (US-04).
export class GeocodingService {
  static MAX_RESULTS = 5;
  static NAME_TIMEOUT_MS = 4000;
  #http;
  #timeoutMs;

  constructor(http, { nameTimeoutMs = GeocodingService.NAME_TIMEOUT_MS } = {}) {
    this.#http = http;
    this.#timeoutMs = nameTimeoutMs;
  }

  static url(name, count) {
    return `https://geocoding-api.open-meteo.com/v1/search?count=${count}&language=en`
      + `&name=${encodeURIComponent(name)}`;
  }

  // Open-Meteo has no reverse geocoding. BigDataCloud's client endpoint is free, needs no key,
  // and is meant to be called from the browser.
  static reverseUrl(latitude, longitude) {
    return 'https://api.bigdatacloud.net/data/reverse-geocode-client'
      + `?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`;
  }

  // The same place with its city, region, and country filled in. The coordinates stay exact, so
  // the weather is still for where the user is. If the lookup fails or is slow, the place comes
  // back unchanged, because a name isn't worth holding up the weather for.
  async nameFor(location) {
    let timer;
    const timeout = new Promise((resolve) => { timer = setTimeout(resolve, this.#timeoutMs, null); });
    try {
      const data = await Promise.race([
        this.#http.getJSON(GeocodingService.reverseUrl(location.latitude, location.longitude)),
        timeout,
      ]);
      const name = data?.city || data?.locality;
      if (!name) return location;
      const countryCode = data.countryCode || null;
      return new Location({
        name,
        region: data.principalSubdivision || null,
        country: (countryCode && countryNames.of(countryCode)) || data.countryName || null,
        countryCode,
        latitude: location.latitude,
        longitude: location.longitude,
      });
    } catch {
      return location;
    } finally {
      clearTimeout(timer);
    }
  }

  // Up to `count` matching places, best match first. Results without valid coordinates are
  // skipped, and places that round to the same id are listed once. Throws a message a user
  // can read when the name is empty or nothing matches.
  //
  // Open-Meteo only matches the place name, so "Portland, Maine" is searched as "Portland"
  // and the parts after the comma move matching states/countries to the front.
  async searchMany(name, count = GeocodingService.MAX_RESULTS) {
    const [city, ...qualifiers] = name.split(',').map((part) => part.trim().toLowerCase());
    if (!city) throw new Error('Type a city name to search.');
    // Ask for more results when narrowing by state/country, so the right one is likely included.
    const ask = qualifiers.some(Boolean) ? Math.max(count, 10) : count;
    const data = await this.#http.getJSON(GeocodingService.url(city, ask));
    const seen = new Set();
    let places = (data.results ?? [])
      .filter((r) => Number.isFinite(r.latitude) && Number.isFinite(r.longitude))
      .map((r) => Location.fromGeocoding(r))
      .filter((place) => !seen.has(place.id) && seen.add(place.id));
    places = GeocodingService.#rankByQualifiers(places, qualifiers.filter(Boolean)).slice(0, count);
    if (!places.length) throw new Error(`No city found for "${name.trim()}".`);
    return places;
  }

  // Stable sort: places matching more of the qualifiers (state, country, or country code) first.
  static #rankByQualifiers(places, qualifiers) {
    if (!qualifiers.length) return places;
    const score = (place) => {
      const fields = [place.region, place.country, place.countryCode].filter(Boolean).map((f) => f.toLowerCase());
      return qualifiers.filter((q) => fields.some((f) => f === q || f.startsWith(q))).length;
    };
    return places
      .map((place, i) => ({ place, i, s: score(place) }))
      .sort((a, b) => b.s - a.s || a.i - b.i)
      .map(({ place }) => place);
  }

  // The best match only.
  async search(name) {
    const [best] = await this.searchMany(name, 1);
    return best;
  }
}
