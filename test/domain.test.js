import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSeed } from '../src/seed.js';
import { transition } from '../src/domain.js';
import { validState } from '../src/validate.js';
import { marketplace, offerDetail, wallet, mentorDesk, mySessions, creditAudit, MINUTE, DAY } from '../src/index.js';

const now = Date.parse('2027-01-06T10:00:00Z');
const iso = ms => new Date(ms).toISOString();
function demo() {
  let state = createSeed(now);
  function check() {
    assert.ok(validState(state));
    assert.ok(creditAudit(state).reconciled);
    for (const m of state.members) assert.ok(wallet(state, m.id).reconciled);
  }
  function act(type, input = {}, at = now) {
    const before = JSON.stringify(state);
    const next = transition(state, { memberId: state.meta.currentMemberId, type, input }, at);
    assert.equal(JSON.stringify(state), before);
    if (next.ok) state = next.state;
    check();
    return next;
  }
  const as = id => assert.ok(act('switchMember', { id }).ok);
  function offer(title, startMinutes, cost = 1, durationMin = 30) {
    const slots = startMinutes.map(m => iso(now + m * MINUTE));
    const r = act('createOffer', { title, category: 'Design', level: 'Beginner', durationMin, cost, slots });
    assert.ok(r.ok, r.error);
    return state.offers.find(o => o.id === r.result.offerId);
  }
  check();
  return { get s() { return state; }, act, as, offer };
}
const pick = (o, i = 0) => ({ offerId: o.id, slotId: o.slots[i].id });
const named = (d, title) => d.s.offers.find(o => o.title.startsWith(title));
const session = (d, learner, title) => d.s.bookings.find(b => b.learnerId === learner && b.titleSnapshot.startsWith(title));

test('demo catalogue, combined search, sorting, day groups and fully booked SQL', () => {
  const d = demo();
  assert.equal(d.s.offers.length, 30);
  const all = marketplace(d.s, {}, now);
  assert.equal(all.at(-1).ratingLabel, 'New');
  assert.equal(all[0].title, 'Figma for Beginners');
  const filtered = marketplace(d.s, { search: '  aArAV ', category: 'Programming', level: 'Beginner', sort: 'costAsc' }, now);
  assert.deepEqual(filtered.map(o => o.title), ['Python Basics for Beginners']);
  for (const sort of ['costAsc', 'costDesc']) {
    const costs = marketplace(d.s, { sort }, now).map(o => o.cost);
    assert.deepEqual(costs, [...costs].sort((a,b) => sort === 'costAsc' ? a-b : b-a));
  }
  const sql = all.find(o => o.title === 'SQL Query Tuning');
  assert.equal(sql.openCount, 0);
  assert.ok(sql.fullyBooked);
  assert.ok(offerDetail(d.s, sql.id, now).days.every(group => group.slots.every(slot => slot.status === 'Taken')));
  assert.equal(marketplace(d.s, { search: 'absent' }, now).length, 0);
});

test('booking checks run in order, snapshot the price, lock the slot and debit the learner once', () => {
  const d = demo();
  assert.equal(d.act('bookSlot', {}).code, 'SLOT_MISSING');
  const python = named(d, 'Python');
  assert.equal(d.act('bookSlot', pick(python)).code, 'OWN_OFFER');
  assert.equal(d.act('bookSlot', pick(named(d, 'React'))).code, 'LOW_BALANCE');
  d.as('meera');
  assert.equal(wallet(d.s).balance, 10);
  assert.equal(d.act('bookSlot', pick(python)).code, 'PAST_SLOT');
  assert.equal(d.act('bookSlot', pick(python, 1)).code, 'TAKEN_SLOT');
  const slot = pick(python, 2);
  const result = d.act('bookSlot', slot).result;
  assert.match(result.bookingId, /^SS-[0-9A-Z]{6}$/);
  assert.equal(result.balanceAfter, 7);
  assert.equal(wallet(d.s).entries[0].amount, -3);
  assert.equal(wallet(d.s, 'aarav').balance, 4);
  assert.equal(d.act('bookSlot', slot).code, 'TAKEN_SLOT');
  assert.equal(mySessions(d.s, 'Booked')[0].mentorName, 'Aarav Mehta');
});

test('partial overlap blocks, adjacent intervals pass, and limit precedes balance', () => {
  const d = demo();
  const a = d.offer('Adjacent lessons', [60, 90, 120, 150], 3);
  const b = d.offer('Overlapping lesson', [75]);
  d.as('meera');
  assert.ok(d.act('bookSlot', pick(a)).ok);
  assert.equal(d.act('bookSlot', pick(b)).code, 'OVERLAP');
  assert.ok(d.act('bookSlot', pick(a, 1)).ok);
  assert.ok(d.act('bookSlot', pick(a, 2)).ok);
  assert.equal(wallet(d.s).balance, 1);
  assert.equal(d.act('bookSlot', pick(a, 3)).code, 'BOOKING_LIMIT');
});

for (const [before, cost, expected] of [[300, 3, 3], [120, 3, 3], [119, 3, 1], [60, 1, 0], [-1, 3, 1]]) {
  test(`cancellation ${before} minutes before start refunds ${expected} of ${cost} and releases the slot`, () => {
    const d = demo();
    const o = d.offer('Refund practice', [360], cost);
    d.as('meera');
    const { bookingId } = d.act('bookSlot', pick(o)).result;
    const at = now + (360 - before) * MINUTE;
    assert.equal(d.act('cancelBooking', { bookingId }, at).result.refund, expected);
    assert.equal(d.s.ledger.at(-1).amount, expected);
    assert.equal(d.s.ledger.at(-1).type, 'REFUND');
    assert.equal(d.s.offers.at(-1).slots[0].bookingId, null);
    assert.equal(creditAudit(d.s).forfeited, cost - expected);
    assert.equal(d.act('cancelBooking', { bookingId }, at).code, 'CANCEL_STATUS');
    if (before > 0) assert.ok(d.act('bookSlot', pick(o), at).ok);
  });
}

test('mentor ownership, start boundary, terminal statuses, payment, and one learner rating', () => {
  const d = demo();
  const future = d.s.bookings.find(b => b.learnerId === 'rohan' && Date.parse(b.startsAt) > now);
  const input = { bookingId: future.id };
  assert.equal(d.act('completeBooking', input).code, 'TOO_EARLY');
  d.as('kabir');
  assert.equal(d.act('completeBooking', input).code, 'WRONG_MEMBER');
  assert.equal(d.act('cancelBooking', input).code, 'WRONG_MEMBER');
  d.as('rohan');
  assert.equal(d.act('rateBooking', { ...input, rating: 5 }).code, 'RATE_STATUS');
  const learnerBalance = wallet(d.s).balance;
  d.as('aarav');
  assert.equal(d.act('completeBooking', { bookingId: session(d, 'priya', 'Resume').id }).code, 'CANCELLED');
  const at = Date.parse(future.startsAt);
  assert.equal(d.act('completeBooking', input, at).result.balanceAfter, 7);
  assert.equal(d.act('completeBooking', input, at).code, 'COMPLETED');
  assert.equal(d.s.ledger.at(-1).type, 'EARNING');
  assert.equal(d.act('rateBooking', { ...input, rating: 5 }, at).code, 'WRONG_MEMBER');
  const rows = mentorDesk(d.s, at).bookings;
  assert.deepEqual(rows.map(b => b.startsAt), rows.map(b => b.startsAt).sort());
  d.as('rohan');
  assert.equal(wallet(d.s).balance, learnerBalance);
  assert.equal(d.act('cancelBooking', input, at).code, 'CANCEL_STATUS');
  for (const rating of [0, 3.5, 6, '5']) assert.equal(d.act('rateBooking', { ...input, rating }, at).code, 'INVALID_RATING');
  const old = named(d, 'Python');
  assert.equal(d.act('rateBooking', { ...input, rating: 1 }, at).result.average, (old.ratingSum + 1) / (old.ratingCount + 1));
  assert.equal(d.act('rateBooking', { ...input, rating: 4 }, at).code, 'ALREADY_RATED');
  assert.equal(mySessions(d.s, 'Completed').find(b => b.id === input.bookingId).canRate, false);
});

test('offer creation validates every field, impossible dates, slot range, duplicates and overlap', () => {
  const d = demo();
  const invalid = d.act('createOffer', { title: ' ', cost: 6 });
  assert.deepEqual(Object.keys(invalid.fields).sort(), ['category','cost','durationMin','level','slots','title']);
  const base = { title: '  New workshop  ', category: 'Music', level: 'Advanced', durationMin: 60, cost: 5 };
  for (const slots of [[], [iso(now)], [iso(now + 30 * DAY + 1)], ['bad'], ['2027-02-30T12:00Z'],
    Array(11).fill(iso(now + DAY)), [iso(now + DAY), iso(now + DAY)], [iso(now + DAY), iso(now + DAY + MINUTE)]]) {
    assert.equal(d.act('createOffer', { ...base, slots }).code, 'INVALID_OFFER');
  }
  const id = d.act('createOffer', { ...base, slots: [iso(now + 30 * DAY)] }).result.offerId;
  const detail = offerDetail(d.s, id, now);
  assert.equal(detail.title, 'New workshop');
  assert.equal(detail.own, true);
  assert.equal(detail.ratingLabel, 'New');
  assert.equal(detail.openCount, 1);
});

test('a confirmation crossing the refund boundary requests a new quote before cancellation', () => {
  const d = demo();
  const b = session(d, 'aarav', 'Figma');
  const at = Date.parse(b.startsAt) - 120 * MINUTE + 1;
  const before = wallet(d.s).balance;
  assert.equal(d.act('cancelBooking', { bookingId: b.id, expectedRefund: 3 }, at).code, 'REFUND_CHANGED');
  assert.equal(wallet(d.s).balance, before);
  assert.equal(d.act('cancelBooking', { bookingId: b.id, expectedRefund: 1 }, at).result.refund, 1);
});
