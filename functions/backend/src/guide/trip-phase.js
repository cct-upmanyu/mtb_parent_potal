const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 330 * 60_000;

function dateDay(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  return Math.floor(Date.parse(`${value}T00:00:00Z`) / DAY_MS);
}

function istDay(now) {
  return Math.floor((now.getTime() + IST_OFFSET_MS) / DAY_MS);
}

function istDateOffset(offset, now = new Date()) {
  return new Date((istDay(now) + offset) * DAY_MS).toISOString().slice(0, 10);
}

function getTripPhase(trip, now = new Date()) {
  const start = dateDay(trip.startDate);
  const end = dateDay(trip.endDate);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 'completed';
  const today = istDay(now);
  if (today > end) return 'completed';
  if (today >= start) return 'in_progress';
  return start - today <= 7 ? 'departing_soon' : 'upcoming';
}

function getPostingWindow(trip, now = new Date(), preDepartureHours = 24, postReturnHours = 48) {
  const start = dateDay(trip.startDate);
  const end = dateDay(trip.endDate);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 'closed';
  const opens = start * DAY_MS - IST_OFFSET_MS - preDepartureHours * 3_600_000;
  const closes = (end + 1) * DAY_MS - IST_OFFSET_MS + postReturnHours * 3_600_000 - 1;
  return now.getTime() < opens ? 'opens_at' : now.getTime() <= closes ? 'open' : 'closed';
}

module.exports = { getTripPhase, getPostingWindow, istDateOffset };
