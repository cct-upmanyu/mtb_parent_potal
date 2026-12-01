'use strict';

const { istDateOffset } = require('./trip-phase');

const mockTrips = [
  { id: 'trip-jpn-2026', tourId: 'MTB-JPN-2026-041', title: 'Japan Educational Program 2026', destination: 'Tokyo & Kyoto, Japan', school: 'Greenfield International School', startDate: '2026-10-12', endDate: '2026-10-20', status: 'In progress', travellerCount: 24, guideUserIds: [process.env.GUIDE_DEMO_USER_ID || '1000000001'], contacts: [{ label: 'MyTravelBox 24×7 desk', phone: '+918045678900' }, { label: 'Tour manager', phone: '+919876543210' }, { label: 'Japan emergency', phone: '119' }, { label: 'Nearest hospital', phone: '+81338151111' }], itinerary: [{ day: 1, date: '2026-10-12', blocks: [{ time: '09:00', place: 'Narita International Airport', city: 'Tokyo' }, { time: '14:00', place: 'Hotel check-in', city: 'Tokyo' }] }, { day: 2, date: '2026-10-13', blocks: [{ time: '09:00', place: 'Tokyo National Museum', city: 'Tokyo' }, { time: '13:00', place: 'Asakusa cultural walk', city: 'Tokyo' }] }, { day: 3, date: '2026-10-14', blocks: [{ time: '10:00', place: 'Shinkansen to Kyoto', city: 'Kyoto' }] }, { day: 4, date: '2026-10-15', blocks: [{ time: '09:30', place: 'Fushimi Inari Shrine', city: 'Kyoto' }] }], rosterNames: Array.from({ length: 24 }, (_, i) => ({ firstName: ['Aarav', 'Ananya', 'Rohan', 'Mira', 'Ishaan', 'Diya'][i % 6], className: `Class ${8 + (i % 3)}` })) },
  { id: 'trip-sgp-2026', tourId: 'MTB-SGP-2026-018', title: 'Singapore Discovery Program 2026', destination: 'Singapore', school: 'Greenfield International School', startDate: '2026-12-01', endDate: '2026-12-05', status: 'Open', travellerCount: 18, guideUserIds: [process.env.GUIDE_DEMO_USER_ID || '1000000001'], contacts: [{ label: 'MyTravelBox 24×7 desk', phone: '+918045678900' }, { label: 'Tour manager', phone: '+919876543210' }, { label: 'Local emergency', phone: '995' }, { label: 'Nearest hospital', phone: '+6562223322' }], itinerary: [], rosterNames: Array.from({ length: 18 }, (_, i) => ({ firstName: ['Aarav', 'Ananya', 'Rohan', 'Mira', 'Ishaan', 'Diya'][i % 6], className: `Class ${8 + (i % 3)}` })) },
];

// Keep the demo data useful whenever the project is opened: one writable trip,
// one opening in six days, and one completed trip.
const japanStart = istDateOffset(-1);
mockTrips[0].startDate = japanStart;
mockTrips[0].endDate = istDateOffset(7);
mockTrips[0].status = 'In progress';
mockTrips[0].itinerary = mockTrips[0].itinerary.map((day, index) => ({ ...day, date: istDateOffset(index - 1) }));
mockTrips[1].startDate = istDateOffset(6);
mockTrips[1].endDate = istDateOffset(10);
mockTrips[1].status = 'Open';
mockTrips.push({ ...mockTrips[0], id: 'trip-jpn-past', tourId: 'MTB-JPN-2026-038', title: 'Japan Spring Learning Program', startDate: istDateOffset(-25), endDate: istDateOffset(-18), status: 'Completed', itinerary: [], travellerCount: 21 });

/** @typedef {Object} TripSource
 * @property {(userId: string) => Promise<Array<Object>>} listAssignedTrips
 * @property {(tripId: string) => Promise<Object|null>} getTrip
 * @property {(tripId: string) => Promise<Array<{firstName:string,className:string}>>} getRosterNames
 * @property {(userId: string, tripId: string) => Promise<boolean>} isAssigned
 */

class MockTripSource {
  async listAssignedTrips(userId) { return mockTrips.filter(trip => trip.guideUserIds.includes(String(userId))).map(({ guideUserIds, rosterNames, ...trip }) => trip); }
  async getTrip(tripId) { const trip = mockTrips.find(item => item.id === String(tripId)); if (!trip) return null; const { guideUserIds, rosterNames, ...safe } = trip; return safe; }
  async getRosterNames(tripId) { return mockTrips.find(item => item.id === String(tripId))?.rosterNames || []; }
  async isAssigned(userId, tripId) { return mockTrips.some(trip => trip.id === String(tripId) && trip.guideUserIds.includes(String(userId))); }
}

class ErpTripSource {
  constructor({ baseUrl = process.env.ERP_API_BASE_URL, token = process.env.ERP_API_TOKEN } = {}) { this.baseUrl = baseUrl; this.token = token; }
  async request(path) {
    if (!this.baseUrl || !this.token) { const error = new Error('ERP trip source is not configured.'); error.status = 503; error.code = 'ERP_NOT_CONFIGURED'; throw error; }
    const response = await fetch(`${this.baseUrl.replace(/\/$/, '')}${path}`, { headers: { Authorization: `Bearer ${this.token}`, Accept: 'application/json' } });
    if (!response.ok) { const error = new Error('ERP trip service request failed.'); error.status = 502; error.code = 'ERP_UNAVAILABLE'; throw error; }
    return response.json();
  }
  async listAssignedTrips(userId) { return this.request(`/guides/${encodeURIComponent(userId)}/trips`); }
  async getTrip(tripId) { return this.request(`/trips/${encodeURIComponent(tripId)}/guide-summary`); }
  async getRosterNames(tripId) { return this.request(`/trips/${encodeURIComponent(tripId)}/roster-names`); }
  async isAssigned(userId, tripId) { const trips = await this.listAssignedTrips(userId); return trips.some(trip => String(trip.id) === String(tripId)); }
}

function createTripSource() { return process.env.GUIDE_USE_MOCK === 'true' ? new MockTripSource() : new ErpTripSource(); }

module.exports = { MockTripSource, ErpTripSource, createTripSource };
