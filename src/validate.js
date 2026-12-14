import { CATEGORIES, LEVELS, MAX_ACTIVE, MINUTE, REFUND_WINDOW } from './config.js';
import { balance } from './domain.js';
import { creditAudit } from './selectors.js';

const record = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const string = x => typeof x === 'string' && x.length > 0;
const date = x => typeof x === 'string' && Number.isFinite(Date.parse(x)) && new Date(x).toISOString() === x;
const int = (x, min, max) => Number.isSafeInteger(x) && x >= min && x <= max;
function keyed(items) {
  if (!Array.isArray(items)) return null;
  const map = new Map();
  for (const item of items) {
    if (!record(item) || !string(item.id) || map.has(item.id)) return null;
    map.set(item.id, item);
  }
  return map;
}

// Validate persisted references and money trails before exposing a snapshot to any view.
export function validState(s) {
  if (!record(s) || !record(s.meta) || s.meta.schemaVersion !== 1 || !date(s.meta.seededAt) || !string(s.meta.generation)) return false;
  const members = keyed(s.members), offers = keyed(s.offers), bookings = keyed(s.bookings);
  if (!members?.has(s.meta.currentMemberId) || !offers || !bookings || !keyed(s.ledger)) return false;
  if (s.members.some(m => !string(m.name) || !string(m.accent))) return false;
  const slots = new Map(), expected = new Map();
  for (const o of s.offers) {
    if (!members.has(o.mentorId) || !string(o.title) || !CATEGORIES.includes(o.category) || !LEVELS.includes(o.level) ||
        ![30, 60].includes(o.durationMin) || !int(o.cost, 1, 5) || !date(o.createdAt) ||
        !int(o.ratingCount, 0, Number.MAX_SAFE_INTEGER) || !int(o.ratingSum, o.ratingCount, o.ratingCount * 5) ||
        !Array.isArray(o.slots) || !int(o.slots.length, 1, 10)) return false;
    let previousEnd = -Infinity;
    for (const slot of o.slots) {
      if (!record(slot) || !string(slot.id) || slots.has(slot.id) || slot.offerId !== o.id || !date(slot.startsAt)) return false;
      const starts = Date.parse(slot.startsAt);
      if (starts < previousEnd) return false;
      previousEnd = starts + o.durationMin * MINUTE;
      slots.set(slot.id, slot);
      if (slot.bookingId !== null) {
        const b = bookings.get(slot.bookingId);
        if (!b || b.slotId !== slot.id || b.status === 'Cancelled') return false;
      }
    }
  }
  for (const b of s.bookings) {
    const o = offers.get(b.offerId), slot = slots.get(b.slotId);
    if (!o || !slot || slot.offerId !== o.id || o.mentorId !== b.mentorId || !members.has(b.learnerId) ||
        b.learnerId === b.mentorId || slot.startsAt !== b.startsAt || !date(b.endsAt) || !date(b.createdAt) ||
        Date.parse(b.endsAt) !== Date.parse(b.startsAt) + o.durationMin * MINUTE ||
        !int(b.costSnapshot, 1, 5) || !string(b.titleSnapshot)) return false;
    expected.set(b.id + '-BOOKING', [b.learnerId, -b.costSnapshot, b.createdAt]);
    if (b.status !== 'Cancelled' && (slot.bookingId !== b.id || b.cancelledAt !== null || b.refundAmount !== null)) return false;
    if (b.status !== 'Completed' && (b.completedAt !== null || b.rating !== null)) return false;
    if (b.status === 'Completed') {
      if (!date(b.completedAt) || Date.parse(b.completedAt) < Date.parse(b.startsAt) || (b.rating !== null && !int(b.rating, 1, 5))) return false;
      expected.set(b.id + '-EARNING', [b.mentorId, b.costSnapshot, b.completedAt]);
    } else if (b.status === 'Cancelled') {
      if (!date(b.cancelledAt)) return false;
      const refund = Date.parse(b.startsAt) - Date.parse(b.cancelledAt) >= REFUND_WINDOW ? b.costSnapshot : Math.floor(b.costSnapshot / 2);
      if (refund !== b.refundAmount) return false;
      expected.set(b.id + '-REFUND', [b.learnerId, refund, b.cancelledAt]);
    } else if (b.status !== 'Booked') return false;
  }
  for (const e of s.ledger) {
    const key = e.bookingId + '-' + e.type;
    const row = expected.get(key);
    if (!row || e.memberId !== row[0] || e.amount !== row[1] || e.createdAt !== row[2] ||
        e.titleSnapshot !== bookings.get(e.bookingId)?.titleSnapshot || !string(e.note)) return false;
    expected.delete(key);
  }
  for (const m of s.members) {
    const active = s.bookings.filter(b => b.learnerId === m.id && b.status === 'Booked').sort((a,b) => a.startsAt.localeCompare(b.startsAt));
    if (balance(s, m.id) < 0 || active.length > MAX_ACTIVE || active.some((b,i) => i > 0 && b.startsAt < active[i-1].endsAt)) return false;
  }
  return expected.size === 0 && creditAudit(s).reconciled;
}
