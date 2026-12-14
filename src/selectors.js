import { START_CREDITS } from './config.js';
import { balance, slotStatus } from './domain.js';

const soonest = (a, b) => a.startsAt.localeCompare(b.startsAt);
function offerCard(state, offer, now) {
  const average = offer.ratingCount ? offer.ratingSum / offer.ratingCount : null;
  const openCount = offer.slots.filter(slot => slotStatus(slot, now) === 'Available').length;
  return { ...offer, mentorName: state.members.find(m => m.id === offer.mentorId).name,
    own: offer.mentorId === state.meta.currentMemberId, average, ratingLabel: average === null ? 'New' : average.toFixed(1),
    openCount, fullyBooked: openCount === 0 };
}

export function marketplace(state, { search = '', category = 'All', level = 'All', sort = 'rating' } = {}, now = Date.now()) {
  const term = search.trim().toLowerCase();
  return state.offers.map(o => offerCard(state, o, now)).filter(o =>
    (category === 'All' || o.category === category) && (level === 'All' || o.level === level) &&
    (o.title.toLowerCase().includes(term) || o.mentorName.toLowerCase().includes(term))
  ).sort((a, b) => {
    let primary;
    if (sort === 'costAsc') primary = a.cost - b.cost;
    else if (sort === 'costDesc') primary = b.cost - a.cost;
    else primary = (b.average ?? -1) - (a.average ?? -1);
    return primary || b.ratingCount - a.ratingCount || a.title.localeCompare(b.title);
  });
}

export function offerDetail(state, offerId, now = Date.now()) {
  const offer = state.offers.find(o => o.id === offerId);
  if (!offer) return null;
  const days = new Map();
  for (const slot of [...offer.slots].sort(soonest)) {
    const date = new Date(slot.startsAt);
    const day = date.toLocaleDateString(undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' });
    if (!days.has(day)) days.set(day, []);
    days.get(day).push({ ...slot, status: slotStatus(slot, now) });
  }
  return { ...offerCard(state, offer, now), days: Array.from(days, ([day, slots]) => ({ day, slots })) };
}

export function wallet(state, memberId = state.meta.currentMemberId) {
  let running = START_CREDITS;
  const entries = state.ledger.filter(e => e.memberId === memberId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
    .map(e => ({ ...e, runningBalance: (running += e.amount) })).reverse();
  const current = balance(state, memberId);
  const ledgerSum = entries.reduce((sum, e) => sum + e.amount, 0);
  return { startingCredits: START_CREDITS, balance: current, ledgerSum, entries, reconciled: START_CREDITS + ledgerSum === current };
}

function sessionRows(state, role, status = 'All') {
  const names = new Map(state.members.map(m => [m.id, m.name]));
  return state.bookings.filter(b => b[role + 'Id'] === state.meta.currentMemberId && (status === 'All' || status === b.status))
    .sort(soonest).map(b => ({ ...b, mentorName: names.get(b.mentorId), learnerName: names.get(b.learnerId) }));
}

export function mySessions(state, status = 'All') {
  return sessionRows(state, 'learner', status).map(b => ({ ...b, canCancel: b.status === 'Booked', canRate: b.status === 'Completed' && b.rating === null }));
}

export function mentorDesk(state, now = Date.now()) {
  return { offers: state.offers.filter(o => o.mentorId === state.meta.currentMemberId).map(o => offerCard(state, o, now)),
    bookings: sessionRows(state, 'mentor').map(b => ({ ...b, canComplete: b.status === 'Booked' && Date.parse(b.startsAt) <= now })) };
}

export function creditAudit(state) {
  const wallets = state.members.reduce((sum, m) => sum + balance(state, m.id), 0);
  const escrow = state.bookings.reduce((sum, b) => sum + (b.status === 'Booked' ? b.costSnapshot : 0), 0);
  const forfeited = state.bookings.reduce((sum, b) => sum + (b.status === 'Cancelled' ? b.costSnapshot - b.refundAmount : 0), 0);
  const total = wallets + escrow + forfeited;
  const issued = START_CREDITS * state.members.length;
  return { wallets, escrow, forfeited, total, issued, reconciled: total === issued };
}
