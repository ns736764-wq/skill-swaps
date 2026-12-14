import { STORAGE_KEY } from './config.js';
import { transition } from './domain.js';
import { createSeed } from './seed.js';
import { validState } from './validate.js';

function freeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) freeze(child);
    Object.freeze(value);
  }
  return value;
}

function readState(raw) {
  try {
    const state = JSON.parse(raw);
    return validState(state) ? state : null;
  } catch { return null; }
}
const storageError = () => ({ ok: false, code: 'STORAGE_ERROR', error: 'Could not read or save demo data. Check browser storage and try again.' });

// Call once per application instance. Options allow deterministic clocks and storage in tests.
export async function openSkillSwap(options = {}) {
  const clock = options.clock ?? Date.now;
  const events = options.events ?? globalThis.window;
  const locks = options.locks === undefined ? globalThis.navigator?.locks : options.locks;
  let storage;
  try { storage = options.storage === undefined ? globalThis.localStorage : options.storage; } catch { storage = null; }
  let persistent = Boolean(storage && locks?.request);
  let warning = persistent ? '' : 'Browser storage or locking is unavailable. Changes will last only in this tab.';
  let state, savedRaw, closed = false;
  const listeners = new Set();
  let writeCount = 0;
  const locked = fn => {
    if (!persistent) return Promise.resolve().then(fn);
    return locks.request(STORAGE_KEY, async () => {
      const previousWrites = writeCount;
      const result = fn();
      // Chrome can batch localStorage changes until the writing task finishes.
      // Keep the lock across that boundary so the next tab sees the committed slot.
      if (writeCount !== previousWrites) await new Promise(resolve => setTimeout(resolve, 0));
      return result;
    });
  };
  function publish(next, raw) {
    savedRaw = raw;
    state = freeze(next);
    for (const listener of listeners) {
      try { listener(); } catch (err) { console.error('SkillSwap view listener failed', err); }
    }
  }
  function save(next) {
    const raw = JSON.stringify(next);
    if (persistent) {
      storage.setItem(STORAGE_KEY, raw);
      writeCount++;
    }
    publish(next, raw);
  }
  function refresh() {
    if (!persistent) return;
    const raw = storage.getItem(STORAGE_KEY);
    if (state && raw === savedRaw) return;
    const found = readState(raw);
    if (found) publish(found, raw);
    else save(createSeed(clock()));
  }
  const context = () => ({ memberId: state.meta.currentMemberId, generation: state.meta.generation });
  function syncFromStorage() {
    locked(() => { if (!closed) refresh(); }).catch(() => {
      warning = 'Could not refresh demo data from browser storage. Reload to retry.';
      if (state) publish(structuredClone(state), savedRaw);
    });
  }
  function onStorage(event) {
    if ((event.key !== null && event.key !== STORAGE_KEY) || (event.storageArea && event.storageArea !== storage)) return;
    syncFromStorage();
  }
  function onPageShow(event) {
    if (event.persisted) syncFromStorage();
  }
  // Subscribe before the initial read so a commit in another tab cannot fall between the two.
  if (persistent) events?.addEventListener('storage', onStorage);
  try {
    await locked(() => persistent ? refresh() : publish(createSeed(clock()), null));
  } catch {
    events?.removeEventListener('storage', onStorage);
    persistent = false;
    warning = 'Browser storage is unavailable. Changes will last only in this tab.';
    publish(createSeed(clock()), null);
  }
  if (persistent) events?.addEventListener('pageshow', onPageShow);

  async function dispatch(type, input = {}, actor = context()) {
    try {
      return await locked(() => {
        if (closed) return { ok: false, code: 'CLOSED', error: 'Reopen the demo to continue.' };
        refresh();
        if (actor.generation !== state.meta.generation) return { ok: false, code: 'DEMO_RESET', error: 'The demo was reset. Reopen this action.' };
        if (type === 'resetDemo') {
          if (actor.memberId !== state.meta.currentMemberId) return { ok: false, code: 'MEMBER_CHANGED', error: 'The acting member changed. Reopen the reset dialog.' };
          save(createSeed(clock()));
          return { ok: true, result: { memberId: state.meta.currentMemberId } };
        }
        const next = transition(state, { type, memberId: actor.memberId, input }, clock());
        if (!next.ok) return next;
        save(next.state);
        return { ok: true, result: next.result };
      });
    } catch { return storageError(); }
  }

  return {
    getSnapshot: () => state, context, dispatch,
    get persistent() { return persistent; },
    get warning() { return warning; },
    subscribe(listener) { listeners.add(listener); return () => listeners.delete(listener); },
    close() {
      closed = true;
      listeners.clear();
      events?.removeEventListener('storage', onStorage);
      events?.removeEventListener('pageshow', onPageShow);
    }
  };
}
