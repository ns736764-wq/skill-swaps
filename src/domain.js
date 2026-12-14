import { CATEGORIES, LEVELS, START_CREDITS, MAX_ACTIVE, MINUTE, DAY, REFUND_WINDOW } from './config.js';

const ok = result => ({ ok: true, result });
const fail = (code, error, fields) => ({ ok: false, code, error, ...(fields && { fields }) });
const iso = ms => new Date(ms).toISOString();
const local = isoTime => new Date(isoTime).toLocaleString();
const find = (items, id) => items.find(item => item.id === id);

export function balance(state, memberId) {
  return state.ledger.reduce((total, row) => total + (row.memberId === memberId ? row.amount : 0), START_CREDITS);
}

export function slotStatus(slot, now = Date.now()) {
  if (Date.parse(slot.startsAt) <= now) return 'Past';
  return slot.bookingId ? 'Taken' : 'Available';
}

function quoteSlot(state, memberId, { offerId, slotId }, now) {
  const offer = find(state.offers, offerId);
  const slot = offer && find(offer.slots, slotId);
  if (!slot) return fail('SLOT_MISSING', 'This slot no longer exists.');
  if (offer.mentorId === memberId) return fail('OWN_OFFER', "You can't book your own offer. Switch to another member to book it.");
  const starts = Date.parse(slot.startsAt);
  const ends = starts + offer.durationMin * MINUTE;
  if (starts <= now) return fail('PAST_SLOT', 'This slot has already started or passed. Please pick a future slot.');
  if (slot.bookingId) return fail('TAKEN_SLOT', 'Slot unavailable — someone else has already booked it.');
  const active = state.bookings.filter(b => b.learnerId === memberId && b.status === 'Booked');
  if (active.length >= MAX_ACTIVE) return fail('BOOKING_LIMIT', 'Booking limit reached — you can have at most 3 active bookings. Complete or cancel one first.');
  const clash = active.find(b => starts < Date.parse(b.endsAt) && Date.parse(b.startsAt) < ends);
  if (clash) return fail('OVERLAP', `Time clash — you already have ${clash.titleSnapshot} at ${local(clash.startsAt)}, which overlaps this slot.`);
  const credits = balance(state, memberId);
  if (credits < offer.cost) return fail('LOW_BALANCE', `Not enough credits — this session costs ${offer.cost} but your balance is ${credits}.`);
  return ok({ offerId, slotId, title: offer.title, startsAt: slot.startsAt, endsAt: iso(ends), cost: offer.cost, balanceAfter: credits - offer.cost });
}

function ownedBooking(state, bookingId, memberId, role) {
  const booking = find(state.bookings, bookingId);
  if (!booking) return fail('BOOKING_MISSING', 'This booking no longer exists.');
  if (booking[role + 'Id'] !== memberId) return fail('WRONG_MEMBER', `Only this session's ${role} can do that.`);
  return ok(booking);
}

function quoteCancel(state, memberId, { bookingId }, now) {
  const owned = ownedBooking(state, bookingId, memberId, 'learner');
  if (!owned.ok) return owned;
  const b = owned.result;
  if (b.status !== 'Booked') return fail('CANCEL_STATUS', 'Only sessions with status Booked can be cancelled.');
  const full = Date.parse(b.startsAt) - now >= REFUND_WINDOW;
  const refund = full ? b.costSnapshot : Math.floor(b.costSnapshot / 2);
  return ok({ bookingId, refund, full, reason: full ? 'full refund' : '50%, rounded down' });
}

function actingMember(state, memberId) {
  if (memberId !== state.meta.currentMemberId || !find(state.members, memberId))
    return fail('MEMBER_CHANGED', 'The acting member changed. Reopen this action for the selected member.');
  return ok(memberId);
}

export function previewBooking(state, memberId, input, now = Date.now()) {
  const actor = actingMember(state, memberId);
  return actor.ok ? quoteSlot(state, memberId, input, now) : actor;
}

export function previewCancellation(state, memberId, input, now = Date.now()) {
  const actor = actingMember(state, memberId);
  return actor.ok ? quoteCancel(state, memberId, input, now) : actor;
}

// Accept a local datetime-local value or an ISO timestamp with an explicit offset.
// Verify calendar components before Date.parse can normalize an impossible date.
export function parseSlotTime(value) {
  if (typeof value !== 'string') return NaN;
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,3}))?)?(Z|[+-]\d{2}:\d{2})?$/.exec(value);
  if (!match) return NaN;
  const [year, month, day, hour, minute, second] = match.slice(1, 7).map(v => Number(v || 0));
  const calendar = new Date(Date.UTC(year, month - 1, day));
  if (month !== calendar.getUTCMonth() + 1 || day !== calendar.getUTCDate() || hour > 23 || minute > 59 || second > 59) return NaN;
  const ms = Date.parse(value);
  if (!match[8]) {
    const date = new Date(ms);
    if (date.getHours() !== hour || date.getMinutes() !== minute || date.getDate() !== day) return NaN;
  }
  return ms;
}

function validateOffer(input, now) {
  const { category, level, durationMin, cost, slots } = input;
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const fields = {};
  if (title.length < 3 || title.length > 60) fields.title = 'Enter a title of 3–60 characters.';
  if (!CATEGORIES.includes(category)) fields.category = 'Choose a category.';
  if (!LEVELS.includes(level)) fields.level = 'Choose a level.';
  if (![30, 60].includes(durationMin)) fields.durationMin = 'Choose 30 or 60 minutes.';
  if (!Number.isInteger(cost) || cost < 1 || cost > 5) fields.cost = 'Credit cost must be a whole number from 1 to 5.';
  const times = Array.isArray(slots) ? slots.map(parseSlotTime) : [];
  if (!times.length) fields.slots = 'Add at least one time slot.';
  else if (times.length > 10) fields.slots = 'Add at most 10 time slots.';
  else {
    times.forEach((t, i) => {
      if (!Number.isFinite(t) || t <= now || t > now + 30 * DAY)
        fields['slots.' + i] = `Slot ${i + 1} must be a valid future date and time within 30 days.`;
    });
    times.sort((a, b) => a - b);
    if (!Object.keys(fields).some(k => k.startsWith('slots.')) && times.some((t, i) => i && t < times[i - 1] + durationMin * MINUTE))
      fields.slots = "Slots can't overlap or repeat.";
  }
  if (Object.keys(fields).length) return fail('INVALID_OFFER', Object.values(fields)[0], fields);
  return ok({ title, category, level, durationMin, cost, times });
}

function ledgerEntry(state, booking, memberId, type, amount, now, note) {
  state.ledger.push({ id: booking.id + '-' + type, memberId, type, amount, bookingId: booking.id,
    titleSnapshot: booking.titleSnapshot, createdAt: iso(now), note });
}

function nextBookingId(bookings, random) {
  let id;
  do { id = 'SS-' + Math.floor(random() * 36 ** 6).toString(36).padStart(6, '0').toUpperCase(); }
  while (find(bookings, id));
  return id;
}

// Each transition works on a private copy. The store publishes it only after a successful save.
export function transition(previous, action, now = Date.now(), random = Math.random) {
  const { type, memberId, input = {} } = action;
  const state = structuredClone(previous);
  const actor = actingMember(state, memberId);
  if (!actor.ok) return actor;
  let result;
  switch (type) {
    case 'switchMember': {
      if (!find(state.members, input.id)) return fail('UNKNOWN_MEMBER', 'Choose a demo member.');
      state.meta.currentMemberId = input.id;
      result = { memberId: input.id };
      break;
    }
    case 'bookSlot': {
      const quote = quoteSlot(state, memberId, input, now);
      if (!quote.ok) return quote;
      const q = quote.result;
      const offer = find(state.offers, q.offerId);
      const id = nextBookingId(state.bookings, random);
      const booking = { id, offerId: offer.id, slotId: q.slotId, learnerId: memberId, mentorId: offer.mentorId,
        titleSnapshot: q.title, costSnapshot: q.cost, startsAt: q.startsAt, endsAt: q.endsAt, status: 'Booked',
        createdAt: iso(now), cancelledAt: null, completedAt: null, refundAmount: null, rating: null };
      state.bookings.push(booking);
      find(offer.slots, q.slotId).bookingId = id;
      ledgerEntry(state, booking, memberId, 'BOOKING', -q.cost, now, 'Session booked');
      result = { ...q, bookingId: id };
      break;
    }
    case 'cancelBooking': {
      const quote = quoteCancel(state, memberId, input, now);
      if (!quote.ok) return quote;
      const { refund, reason } = quote.result;
      if (input.expectedRefund !== undefined && input.expectedRefund !== refund)
        return fail('REFUND_CHANGED', 'The refund changed while this dialog was open. Review the current refund and confirm again.');
      const b = find(state.bookings, input.bookingId);
      Object.assign(b, { status: 'Cancelled', refundAmount: refund, cancelledAt: iso(now) });
      find(find(state.offers, b.offerId).slots, b.slotId).bookingId = null;
      ledgerEntry(state, b, memberId, 'REFUND', refund, now, reason);
      result = { ...quote.result, balanceAfter: balance(state, memberId), message: `Session cancelled. ${refund} credit(s) refunded (${reason}).` };
      break;
    }
    case 'completeBooking': {
      const owned = ownedBooking(state, input.bookingId, memberId, 'mentor');
      if (!owned.ok) return owned;
      const b = owned.result;
      if (b.status === 'Cancelled') return fail('CANCELLED', "Cancelled sessions can't be completed.");
      if (b.status === 'Completed') return fail('COMPLETED', 'This session is already completed.');
      if (now < Date.parse(b.startsAt)) return fail('TOO_EARLY', `A session can only be marked Completed after its start time (${local(b.startsAt)}).`);
      Object.assign(b, { status: 'Completed', completedAt: iso(now) });
      ledgerEntry(state, b, memberId, 'EARNING', b.costSnapshot, now, 'Session completed');
      result = { bookingId: b.id, earned: b.costSnapshot, balanceAfter: balance(state, memberId) };
      break;
    }
    case 'rateBooking': {
      const owned = ownedBooking(state, input.bookingId, memberId, 'learner');
      if (!owned.ok) return owned;
      const b = owned.result;
      if (b.status !== 'Completed') return fail('RATE_STATUS', 'You can rate only completed sessions.');
      if (b.rating !== null) return fail('ALREADY_RATED', "You've already rated this session.");
      if (!Number.isInteger(input.rating) || input.rating < 1 || input.rating > 5) return fail('INVALID_RATING', 'Rating must be a whole number from 1 to 5.');
      b.rating = input.rating;
      const offer = find(state.offers, b.offerId);
      offer.ratingSum += b.rating;
      offer.ratingCount++;
      result = { bookingId: b.id, rating: b.rating, average: offer.ratingSum / offer.ratingCount };
      break;
    }
    case 'createOffer': {
      const checked = validateOffer(input, now);
      if (!checked.ok) return checked;
      const { times, ...fields } = checked.result;
      let sequence = state.offers.length + 1;
      while (find(state.offers, 'offer-' + sequence)) sequence++;
      const id = 'offer-' + sequence;
      state.offers.push({ id, mentorId: memberId, ...fields, ratingSum: 0, ratingCount: 0, createdAt: iso(now),
        slots: times.map((t, i) => ({ id: id + '-s' + (i + 1), offerId: id, startsAt: iso(t), bookingId: null })) });
      result = { offerId: id };
      break;
    }
    default: return fail('UNKNOWN_ACTION', 'Unknown SkillSwap action.');
  }
  return { ok: true, state, result };
}
