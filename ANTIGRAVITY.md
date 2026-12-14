# Build the SkillSwap frontend

Use this as the implementation brief in Antigravity. Build a responsive, no-login skill exchange where a student can teach or learn using time credits. A member switcher lets a grader play either side. All five product modules already have working logic in this project. Build the presentation and interaction layer around the public ES module at `src/index.js`.

React with Vite is a suitable choice. Keep the existing package test script when adding frontend dependencies. Use hash routes so deep links survive refresh on a static host. Serve the finished app over HTTPS or localhost. A compact header should show SkillSwap, the configured roll number, an “Acting as” member selector, a live wallet chip and Reset demo. Ask for confirmation before reset. On mobile keep the roll number visible on entry and use bottom navigation.

## Connect the store once

Initialize outside the component tree at app startup. Pass the same store to all views.

```js
import { openSkillSwap, marketplace, wallet } from './src/index.js';

const store = await openSkillSwap();
const unsubscribe = store.subscribe(render);
render();

function render() {
  const state = store.getSnapshot();
  const offers = marketplace(state, { search: '', category: 'All', level: 'All', sort: 'rating' });
  const credits = wallet(state).balance;
  // Render offers, credits, state.members, state.meta.currentMemberId and store.warning.
}
// When unmounting the whole app, call unsubscribe() and store.close().
```

In React, `useSyncExternalStore(store.subscribe, store.getSnapshot)` returns the current immutable state. Keep only UI details such as filters, the selected slot and open dialogs in component state. Refresh time-sensitive labels on window focus and a short timer while a view is open. Selectors accept the current time in milliseconds. The store rechecks the real clock and the latest saved state when confirming.

## Route and interaction contract

| Route | Read model | What to build |
| --- | --- | --- |
| `#/marketplace` (default) | `marketplace(state, filters)`, `offerDetail(state, offerId)` | Search title or mentor. Combine category and level with rating or cost sort. Include result count and Clear filters. Cards show title, mentor, category, level, minutes, cost, rating/count and open count. Use the precomputed `own`, `fullyBooked`, `ratingLabel` and `openCount`. Use a disabled Fully Booked badge at zero openings. |
| Booking, within Marketplace | `detail.days` groups slots by local day. Each slot has `id`, `startsAt` and `status`. | Tag own offers. In details, show Available, Taken and Past. Route attempts through the quote helper so blocked actions show the domain message. Confirm a successful quote. Show the returned ID with Copy, time, cost and balance after. |
| `#/wallet` | `wallet(state)`, `creditAudit(state)` | Show starting credits, balance, ledger sum and reconciliation. Entries are newest first with timestamp, type, signed amount, titleSnapshot, bookingId and runningBalance. The audit can display wallets + escrow + forfeited = issued. |
| `#/sessions` | `mySessions(state, status)` | Filter All, Booked, Completed or Cancelled. Rows include names, snapshots, times and IDs. If `canCancel`, preview the refund, then confirm. If `canRate`, show an accessible 1–5 control. After saving, display the rating. |
| `#/mentor` | `mentorDesk(state)` | Display own offers and bookings on them, earliest start first. Include learner, title, time, cost and status. New-offer form uses `CATEGORIES` and `LEVELS`. Show Complete on Booked rows, including future ones so a premature attempt can display its specific error. |

Marketplace filters accept `{ search, category, level, sort }`. Pass `'All'` to clear a dropdown. Sort values are `'rating'`, `'costAsc'` and `'costDesc'`. Display dates in local time with day and duration or end time. User-entered titles are plain text.

## Preview, then confirm

Capture the acting member and demo generation when the dialog opens. Retain that context until confirmation. If the member or generation changes, dismiss pending dialogs and refresh the view. Every command resolves to `{ ok: true, result }` or `{ ok: false, code, error, fields? }`. Await the result, show the specific message, and allow a retry. Disable the confirm control while its promise is pending.

```js
import { previewBooking, previewCancellation } from './src/index.js';

// When a learner picks a slot
const actor = store.context();
const choice = { offerId, slotId };
const quote = previewBooking(store.getSnapshot(), actor.memberId, choice);
if (!quote.ok) return showInlineError(quote.error);
showConfirmation(quote.result, async () => {
  const saved = await store.dispatch('bookSlot', choice, actor);
  if (!saved.ok) return showInlineError(saved.error);
  showReceipt(saved.result); // bookingId, title, startsAt, endsAt, cost, balanceAfter
});
```

The `show…` functions in the example are frontend callbacks to implement. For cancellation, call `previewCancellation(state, actor.memberId, { bookingId })`. Display the returned `refund` and `reason`. Pass the displayed amount as `expectedRefund` at confirmation. If the store returns `REFUND_CHANGED`, show a fresh quote and ask the learner to confirm it. On success display the actual refund message returned by the command.

| Command | Input | Result on success |
| --- | --- | --- |
| `switchMember` | `{ id }` from state.members | Selected memberId |
| `bookSlot` | `{ offerId, slotId }` | Booking receipt |
| `cancelBooking` | `{ bookingId, expectedRefund }` | refund, full, reason, balanceAfter, message and bookingId |
| `completeBooking` | `{ bookingId }` | earned, balanceAfter and bookingId |
| `rateBooking` | `{ bookingId, rating }` with a numeric integer | rating, updated average and bookingId |
| `createOffer` | `{ title, category, level, durationMin, cost, slots }` | offerId |
| `resetDemo` | `{}` | Default memberId in the new demo |

Call every command as `await store.dispatch(command, input, actor)`. Use the context captured at the start of the interaction. For an immediate action capture it at the click. The active member is persisted and shared across tabs.

The offer form accepts 1–10 future slots within 30 days. Supply dates as local datetime-local strings or ISO timestamps with offsets. Convert selected duration, cost and rating to numbers. Preserve slot input order when displaying field errors. Validation returns all errors keyed by `title`, `category`, `level`, `durationMin`, `cost`, `slots`, or `slots.0`, `slots.1`, etc. Associate errors with the corresponding inputs. Show `store.warning` in a visible banner when nonempty.

## Responsive and accessible behavior

Use a three-column desktop marketplace, two columns on tablet and one on mobile. Make confirmation sheets keyboard accessible, move focus into an open dialog, and return it to its trigger when closed. Give each field a visible label, actions a 44 px touch target, and statuses a text label. Announce results in an aria-live region. Provide an escape from each empty state, such as Clear filters for zero matches and Browse marketplace for a learner with no sessions.

## Demo walkthrough for the finished interface

Start each independent scenario from Reset demo. Slot times are relative to reset.

1. Choose **Meera** and book a future open Python slot. The receipt shows a unique ID, the wallet drops from 10 to 7, and its ledger has a −3 booking. Refresh on the Wallet route and check the selected member and balance.
2. As **Aarav**, try an open React slot. It costs 5 and he has 4. Try his own Python offer for the ownership message. SQL Query Tuning starts fully booked.
3. As **Aarav**, cancel Guitar (+90 minutes) for a refund of 1. Cancel Figma (+5 hours) for 3. Reopen offer detail to see each released future slot. The audit still totals 60, including 2 forfeited credits.
4. As **Aarav** on Mentor Desk, try completing Rohan's future Python booking, then complete the one that started 30 minutes ago. Only the started booking pays 3 credits. Switch to **Rohan** and rate that completed session. **Kabir** also starts with a completed, unrated Spanish session.
5. As **Meera**, create a 30-minute Career offer costing 1 credit with four back-to-back slots tomorrow. As **Priya**, who already holds one active SQL booking, book two of the new slots, then try a third. Expect the limit message. To show an overlap independently, create a second offer starting 15 minutes into the first slot and try it as a learner holding the first slot and fewer than three bookings.
6. In two tabs, open the same available slot as **Meera**, confirm in one, then confirm the stale selection in the other. Only one booking and debit should exist. Verify the member switcher, phone-width navigation, empty states, validation messages and roll-number placement on the finished frontend.
