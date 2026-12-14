# SkillSwap logic

Open this folder as your Antigravity workspace. The five SkillSwap modules share one browser-side JavaScript engine with six demo members and fourteen offers. It runs without API keys, a database, or runtime dependencies.

**To build the frontend**, give Antigravity this prompt.

> Read ANTIGRAVITY.md. Implement the responsive SkillSwap frontend in this folder. Wire every screen and confirmation to src/index.js, preserve the existing logic and tests, and verify the demo walkthrough. Use the roll number configured in src/config.js.

Set `ROLL_NUMBER` in `src/config.js` to your actual number before showing the finished app. The placeholder is deliberate.

## Run the logic checks

Use Node.js 20 or later. From this folder run `npm test`. You can also run `node --test` directly. The checks cover the booking rules, refund boundaries, mentor payouts, ratings, marketplace, persistence failures and concurrent confirmations.

## How credits move

Every member opens with 10 credits. Booking a 3-credit lesson with an opening balance of 10 produces a booking ID, a ledger entry of −3 and a wallet balance of 7. The 3 credits stay in escrow until the mentor completes the session. Completion adds +3 to the mentor's ledger. Each wallet derives its balance from its opening credits and its ledger.

Cancellation at least two hours before the start refunds the full cost. A later cancellation refunds half, rounded down. A 3-credit late cancellation returns 1 to the learner and records 2 as forfeited in the system audit. Even a refund of 0 creates a ledger entry. The learner may cancel a Booked session after its start. Releasing a past slot preserves its Past status.

The audit checks that member balances, escrow and forfeited credits together equal the 60 credits issued at setup. Only Booked sessions count toward the learner's limit of three. Session intervals can touch at their endpoints.

## Code map

| File | Responsibility |
| --- | --- |
| src/index.js | Public imports for the frontend |
| src/domain.js | Booking and cancellation quotes, field validation, status transitions and ledger writes |
| src/selectors.js | Display data for the four views, including running balances and the credit audit |
| src/store.js | Immutable snapshots, subscriptions, atomic saves, same-origin tab coordination and reset |
| src/validate.js | Checks a saved snapshot's structure, ownership, slot locks and credit records before loading |
| src/seed.js | Relative-time demo data and replayed booking history |
| src/config.js | Roll number, categories, levels and shared constants |
| ANTIGRAVITY.md | Frontend brief, API examples and demonstration steps |

Use HTTPS or localhost for browser persistence and cross-tab locking. The demo shares data across tabs on the same origin and browser profile. A different device, profile or origin gets its own demo. When storage or Web Locks is unavailable, the store exposes a warning and keeps a tab-local demo in memory. A failed write during normal persistent use returns an error so the user can retry.
