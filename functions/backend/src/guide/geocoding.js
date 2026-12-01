'use strict';

class MockGeocodingProvider {
  async reverse({ lat, lng }) { return { placeName: Math.abs(lat - 35.68) < .5 && Math.abs(lng - 139.76) < .5 ? 'Tokyo National Museum' : 'Current trip location', city: 'Tokyo' }; }
}
class HttpGeocodingProvider {
  constructor({ baseUrl = process.env.GEOCODING_API_BASE_URL, apiKey = process.env.GEOCODING_API_KEY } = {}) { this.baseUrl = baseUrl; this.apiKey = apiKey; }
  async reverse({ lat, lng }) {
    if (!this.baseUrl || !this.apiKey) { const error = new Error('Geocoding service is not configured; enter a place and city manually.'); error.status = 503; error.code = 'GEOCODING_NOT_CONFIGURED'; throw error; }
    const url = new URL(this.baseUrl); url.searchParams.set('lat', String(lat)); url.searchParams.set('lng', String(lng)); url.searchParams.set('key', this.apiKey);
    const response = await fetch(url, { headers: { Accept: 'application/json' } }); if (!response.ok) { const error = new Error('Geocoding provider request failed.'); error.status = 502; error.code = 'GEOCODING_UNAVAILABLE'; throw error; }
    const data = await response.json(); return { placeName: String(data.placeName || data.name || '').slice(0, 120), city: String(data.city || '').slice(0, 80) };
  }
}
function createGeocodingProvider() { return process.env.GUIDE_USE_MOCK === 'true' ? new MockGeocodingProvider() : new HttpGeocodingProvider(); }
module.exports = { MockGeocodingProvider, HttpGeocodingProvider, createGeocodingProvider };
