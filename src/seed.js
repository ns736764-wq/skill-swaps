import { DAY, MINUTE } from './config.js';
import { transition } from './domain.js';

const members = [
  ['aarav', 'Aarav Mehta', '#126156'], ['meera', 'Meera Iyer', '#67378B'],
  ['rohan', 'Rohan Das', '#365987'], ['priya', 'Priya Nair', '#944131'],
  ['kabir', 'Kabir Singh', '#815C17'], ['isha', 'Isha Verma', '#934673']
];
const catalog = [
  ['Python Basics for Beginners', 'aarav', 'Programming', 'Beginner', 60, 3, 47, 10],
  ['Git & GitHub Workflow', 'aarav', 'Programming', 'Intermediate', 30, 2, 24, 5],
  ['Resume & LinkedIn Review', 'aarav', 'Career', 'Beginner', 30, 1, 18, 4],
  ['React Hooks Deep Dive', 'meera', 'Programming', 'Advanced', 60, 5, 39, 8],
  ['SQL Query Tuning', 'meera', 'Programming', 'Advanced', 60, 5, 19, 4],
  ['Conversational Spanish', 'rohan', 'Languages', 'Beginner', 30, 2, 24, 5],
  ['Tabla Rhythms Intro', 'rohan', 'Music', 'Intermediate', 60, 4, 0, 0],
  ['Guitar Chords in 60 Minutes', 'priya', 'Music', 'Beginner', 60, 3, 33, 7],
  ['Japanese Hiragana Starter', 'priya', 'Languages', 'Beginner', 30, 2, 19, 4],
  ['Public Speaking Practice', 'priya', 'Career', 'Intermediate', 30, 2, 28, 6],
  ['Figma for Beginners', 'kabir', 'Design', 'Beginner', 60, 3, 49, 10],
  ['Physics: Mechanics Revision', 'kabir', 'Academics', 'Intermediate', 60, 3, 23, 5],
  ['Calculus Problem Clinic', 'isha', 'Academics', 'Intermediate', 60, 4, 18, 4],
  ['UI Design Critique', 'isha', 'Design', 'Intermediate', 30, 2, 0, 0],
  ['TypeScript Type Gymnastics', 'meera', 'Programming', 'Intermediate', 60, 4, 24, 5],
  ['Docker & Local Dev Containers', 'aarav', 'Programming', 'Intermediate', 60, 3, 19, 4],
  ['Technical Interview Mock', 'rohan', 'Career', 'Intermediate', 60, 4, 28, 6],
  ['French Café Conversation', 'isha', 'Languages', 'Beginner', 30, 2, 23, 5],
  ['Acoustic Fingerpicking Patterns', 'priya', 'Music', 'Intermediate', 60, 3, 18, 4],
  ['Design Systems & Tokens 101', 'kabir', 'Design', 'Intermediate', 60, 4, 27, 6],
  ['Linear Algebra: Eigenvalues', 'isha', 'Academics', 'Advanced', 60, 4, 22, 5],
  ['Mandarin Tones & Pinyin', 'rohan', 'Languages', 'Beginner', 30, 2, 17, 4],
  ['Portfolio Case Study Writing', 'meera', 'Career', 'Beginner', 30, 2, 21, 5],
  ['Music Theory & Chord Progressions', 'priya', 'Music', 'Beginner', 60, 3, 25, 6],
  ['Probability & Bayes Intuition', 'kabir', 'Academics', 'Beginner', 30, 2, 16, 4],
  ['CSS Grid & Responsive Layouts', 'isha', 'Programming', 'Beginner', 30, 2, 12, 3],
  ['Freelance Proposal Clinic', 'aarav', 'Career', 'Intermediate', 30, 2, 15, 4],
  ['German Grammar Foundations', 'rohan', 'Languages', 'Intermediate', 60, 3, 11, 3],
  ['Data Structures: Trees & Graphs', 'meera', 'Programming', 'Intermediate', 60, 4, 14, 4],
  ['Watercolor Sketching Basics', 'kabir', 'Design', 'Beginner', 60, 3, 0, 0]
];

export function createSeed(now = Date.now()) {
  const iso = ms => new Date(ms).toISOString();
  const origin = now - 2 * DAY;
  let state = { meta: { schemaVersion: 1, currentMemberId: 'aarav', seededAt: iso(now),
    generation: Array.from(crypto.getRandomValues(new Uint32Array(3))).join('-') },
    members: members.map(([id, name, accent]) => ({ id, name, accent })), offers: [], bookings: [], ledger: [] };
  function act(actor, type, input, at) {
    state.meta.currentMemberId = actor;
    const next = transition(state, { memberId: actor, type, input }, at);
    if (!next.ok) throw new Error(next.error);
    state = next.state;
    return next.result;
  }
  // Round on the local clock so half-hour starts work in fractional-offset time zones.
  const base = new Date(now + DAY);
  base.setMinutes(base.getMinutes() < 30 ? 30 : 60, 0, 0);
  const special = { 0: [-30, 180], 5: [-180], 7: [90], 10: [300] };
  const slotsByIndex = [];
  catalog.forEach(([title, mentor, category, level, durationMin, cost, ratingSum, ratingCount], index) => {
    const first = base.getTime() + (index % 4) * 60 * MINUTE;
    const starts = [first, first + 2 * DAY, first + 4 * DAY];
    starts.push(...(special[index] || []).map(m => now + m * MINUTE));
    const { offerId } = act(mentor, 'createOffer', { title, category, level, durationMin, cost, slots: starts.map(iso) }, origin);
    const offer = state.offers.find(o => o.id === offerId);
    Object.assign(offer, { ratingSum, ratingCount });
    slotsByIndex.push(offer.slots.map(s => ({ offerId, slotId: s.id })));
  });
  const bookedAt = now - DAY;
  const book = (actor, row, slot) => act(actor, 'bookSlot', slotsByIndex[row][slot], bookedAt);
  const ratedLater = book('kabir', 5, 0);
  const cancelled = book('priya', 2, 0);
  book('aarav', 7, 0);
  book('aarav', 10, 0);
  book('rohan', 0, 0);
  book('rohan', 0, 1);
  book('isha', 4, 0);
  book('isha', 4, 1);
  book('priya', 4, 2);
  act('priya', 'cancelBooking', cancelled, now - 6 * 60 * MINUTE);
  act('rohan', 'completeBooking', ratedLater, now - 120 * MINUTE);
  state.meta.currentMemberId = 'aarav';
  return state;
}
