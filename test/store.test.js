import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openSkillSwap, marketplace, mySessions, mentorDesk, wallet, creditAudit, previewBooking, previewCancellation, STORAGE_KEY, DAY } from '../src/index.js';
import { validState } from '../src/validate.js';

const initial = Date.parse('2027-02-01T12:05:00Z');
function browser() {
  let raw = null, time = initial, quota = false, queue = Promise.resolve();
  const events = new EventTarget();
  const storage = {
    getItem(key) { assert.equal(key, STORAGE_KEY); return raw; },
    setItem(key, value) {
      assert.equal(key, STORAGE_KEY);
      if (quota) throw new Error('quota');
      raw = value;
      queueMicrotask(() => events.dispatchEvent(Object.assign(new Event('storage'), { key, storageArea: storage })));
    }
  };
  const locks = { request(name, fn) {
    assert.equal(name, STORAGE_KEY);
    const result = queue.then(fn);
    queue = result.catch(() => {});
    return result;
  } };
  return {
    open: overrides => openSkillSwap({ storage, locks, events, clock: () => time, ...overrides }),
    changeTime(delta) { time += delta; }, setQuota(value) { quota = value; },
    corrupt(value) { raw = value; }, raw: () => raw
  };
}
const target = s => {
  const o = marketplace(s, { search: 'python' }, initial)[0];
  return { offerId: o.id, slotId: o.slots.find(slot => !slot.bookingId).id };
};

test('subscription updates, read-only snapshots, immediate wallet and persisted refresh', async () => {
  const env = browser();
  const app = await env.open();
  let updates = 0;
  const unsubscribe = app.subscribe(() => updates++);
  await app.dispatch('switchMember', { id: 'meera' });
  const actor = app.context(), choice = target(app.getSnapshot());
  const quote = previewBooking(app.getSnapshot(), actor.memberId, choice, initial);
  assert.equal(quote.result.balanceAfter, 7);
  const receipt = await app.dispatch('bookSlot', choice, actor);
  assert.ok(receipt.ok);
  assert.ok(Object.isFrozen(app.getSnapshot().ledger));
  assert.equal(updates, 2);
  unsubscribe();
  app.close();
  const next = await env.open();
  assert.equal(next.context().memberId, 'meera');
  assert.equal(wallet(next.getSnapshot()).balance, 7);
  assert.equal(mySessions(next.getSnapshot())[0].id, receipt.result.bookingId);
  assert.equal(previewCancellation(next.getSnapshot(), 'meera', receipt.result, initial).result.refund, 3);
  next.close();
});

test('restoring a cached page picks up changes from another tab before the next action', async () => {
  const env = browser();
  const pageEvents = new EventTarget();
  const cached = await env.open({ events: pageEvents });
  const other = await env.open();
  await other.dispatch('switchMember', { id: 'meera' });
  assert.equal(cached.context().memberId, 'aarav');

  const refreshed = new Promise(resolve => cached.subscribe(resolve));
  pageEvents.dispatchEvent(Object.assign(new Event('pageshow'), { persisted: true }));
  await refreshed;
  assert.equal(cached.context().memberId, 'meera');
  assert.ok((await cached.dispatch('bookSlot', target(cached.getSnapshot()))).ok);
  assert.equal(wallet(cached.getSnapshot()).balance, 7);
  cached.close();
  other.close();
});

test('two stale previews and concurrent confirmations yield one debit and one taken-slot rejection', async () => {
  const env = browser();
  const a = await env.open();
  await a.dispatch('switchMember', { id: 'meera' });
  const b = await env.open();
  const pick = target(a.getSnapshot());
  const responses = await Promise.all([a, b].map(app => app.dispatch('bookSlot', pick, app.context())));
  assert.deepEqual(responses.map(r => r.ok ? 'booked' : r.code).sort(), ['TAKEN_SLOT', 'booked']);
  await new Promise(resolve => setTimeout(resolve, 0));
  for (const app of [a, b]) {
    assert.equal(wallet(app.getSnapshot()).balance, 7);
    assert.equal(app.getSnapshot().ledger.filter(e => e.memberId === 'meera').length, 1);
    app.close();
  }
});

test('stale actor or demo generation cannot confirm, reset reanchors history', async () => {
  const env = browser(), a = await env.open(), b = await env.open();
  const before = a.context();
  await b.dispatch('switchMember', { id: 'meera' });
  assert.equal((await a.dispatch('bookSlot', target(a.getSnapshot()), before)).code, 'MEMBER_CHANGED');
  env.changeTime(DAY);
  await b.dispatch('resetDemo');
  assert.equal((await a.dispatch('bookSlot', {}, before)).code, 'DEMO_RESET');
  assert.equal(Date.parse(a.getSnapshot().meta.seededAt), initial + DAY);
  assert.equal(wallet(a.getSnapshot()).balance, 4);
  a.close(); b.close();
});

test('write failure never publishes a success or mutates the last saved snapshot', async () => {
  const env = browser(), a = await env.open();
  await a.dispatch('switchMember', { id: 'meera' });
  const before = a.getSnapshot(), raw = env.raw();
  env.setQuota(true);
  assert.equal((await a.dispatch('bookSlot', target(before))).code, 'STORAGE_ERROR');
  assert.equal(a.getSnapshot(), before);
  assert.equal(env.raw(), raw);
  env.setQuota(false);
  assert.ok((await a.dispatch('bookSlot', target(before))).ok);
  a.close();
});

test('blocked storage or missing locks uses an explicitly labelled in-memory demo', async () => {
  for (const overrides of [{ storage: null }, { locks: null }, { storage: { getItem() { throw new Error('denied'); } } }]) {
    const env = browser(), a = await env.open(overrides);
    assert.equal(a.persistent, false);
    assert.match(a.warning, /only in this tab/);
    assert.ok((await a.dispatch('switchMember', { id: 'meera' })).ok);
    assert.ok((await a.dispatch('bookSlot', target(a.getSnapshot()))).ok);
    assert.equal(wallet(a.getSnapshot()).balance, 7);
    assert.equal(env.raw(), null);
    a.close();
  }
});

test('missing, malformed, version-mismatched or inconsistent saved data reseeds', async () => {
  const env = browser(), first = await env.open();
  const good = env.raw();
  first.close();
  for (const corrupt of [() => '{', () => 'null', () => '{"meta":{}}',
    s => { s.meta.schemaVersion = 99; }, s => { s.ledger.pop(); },
    s => { s.offers[0].slots[0].bookingId = null; }, s => { s.meta.currentMemberId = 'missing'; }]) {
    const data = JSON.parse(good);
    env.corrupt(corrupt(data) ?? JSON.stringify(data));
    const app = await env.open();
    assert.ok(validState(app.getSnapshot()));
    assert.ok(creditAudit(app.getSnapshot()).reconciled);
    assert.notEqual(app.context().generation, data.meta.generation);
    app.close();
  }
});

test('offer, cancellation, completion and rating all survive a fresh store instance', async () => {
  const env = browser(), a = await env.open();
  const cancel = mySessions(a.getSnapshot())[0];
  await a.dispatch('cancelBooking', { bookingId: cancel.id });
  const done = mentorDesk(a.getSnapshot(), initial).bookings.find(b => b.canComplete);
  await a.dispatch('completeBooking', { bookingId: done.id });
  const newOffer = await a.dispatch('createOffer', { title: 'Peer practice', category: 'Career',
    level: 'Beginner', durationMin: 30, cost: 2, slots: [new Date(initial + DAY).toISOString()] });
  await a.dispatch('switchMember', { id: done.learnerId });
  await a.dispatch('rateBooking', { bookingId: done.id, rating: 3 });
  const before = a.getSnapshot();
  const b = await env.open();
  const restored = b.getSnapshot();
  assert.deepEqual(restored, before);
  assert.ok(restored.offers.some(o => o.id === newOffer.result.offerId));
  assert.equal(restored.bookings.find(x => x.id === cancel.id).status, 'Cancelled');
  assert.equal(restored.bookings.find(x => x.id === done.id).rating, 3);
  a.close(); b.close();
});

test('writer holds the shared lock until task-batched storage changes become visible to other tabs', async () => {
  // Each tab sees its own writes immediately. Peers see the commit at the next task.
  const env = browser();
  let committed = null, queue = Promise.resolve();
  const locks = { request(_key, fn) {
    const result = queue.then(fn);
    queue = result.catch(() => {});
    return result;
  } };
  function openTab() {
    let pending = null;
    const storage = {
      getItem() { return pending ?? committed; },
      setItem(_key, data) {
        pending = data;
        setTimeout(() => { committed = data; pending = null; }, 0);
      }
    };
    return env.open({ locks, storage });
  }
  const a = await openTab();
  await a.dispatch('switchMember', { id: 'meera' });
  const b = await openTab();
  const choice = target(a.getSnapshot());
  const [first, second] = await Promise.all([a.dispatch('bookSlot', choice), b.dispatch('bookSlot', choice)]);
  assert.ok(first.ok);
  assert.equal(second.code, 'TAKEN_SLOT');
  assert.equal(wallet(JSON.parse(committed)).balance, 7);
  a.close(); b.close();
});
