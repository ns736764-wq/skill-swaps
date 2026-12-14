import { useEffect, useRef, useState } from 'react';
import { mySessions, previewCancellation, wallet } from '../../src/index.js';
import { ROUTES } from '../hooks.js';
import { creditLabel, formatDateTimeRange } from '../format.js';
import { ModalDialog } from '../components/ModalDialog.jsx';
import { CloseIcon, StarIcon } from '../components/Icons.jsx';

const STATUS_FILTERS = ['All', 'Booked', 'Completed', 'Cancelled'];

function RatingControl({ bookingId, store, onFeedback }) {
  const [selected, setSelected] = useState('');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    const numeric = Number(selected);
    if (!Number.isInteger(numeric) || numeric < 1 || numeric > 5) {
      setError('Choose a rating from 1 to 5 before saving.');
      return;
    }
    setPending(true);
    setError(null);
    const actor = store.context();
    try {
      const res = await store.dispatch(
        'rateBooking',
        { bookingId, rating: numeric },
        actor
      );
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onFeedback({
        type: 'success',
        text: `Rating saved (${res.result.rating}/5). Offer average is now ${res.result.average.toFixed(1)}.`,
      });
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="rating-form" onSubmit={handleSubmit} noValidate>
      <fieldset className="rating-fieldset" disabled={pending}>
        <legend className="rating-legend">Rate this session (1–5)</legend>
        <div className="rating-options">
          {[1, 2, 3, 4, 5].map((num) => {
            const inputId = `rate-${bookingId}-${num}`;
            const active = selected === String(num);
            return (
              <div key={num} className="rating-choice">
                <input
                  id={inputId}
                  type="radio"
                  name={`rating-${bookingId}`}
                  value={num}
                  checked={active}
                  onChange={(e) => {
                    setSelected(e.target.value);
                    setError(null);
                  }}
                  className="visually-hidden"
                />
                <label
                  htmlFor={inputId}
                  className={`rating-label${active ? ' is-selected' : ''}`}
                >
                  <StarIcon size={15} filled={selected !== '' && num <= Number(selected)} />
                  <span>{num}</span>
                </label>
              </div>
            );
          })}
        </div>
      </fieldset>
      <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
        {pending ? 'Saving…' : 'Save rating'}
      </button>
      {error ? (
        <p className="field-error" role="alert">
          {error}
        </p>
      ) : null}
    </form>
  );
}

export function SessionsView({ state, store, now, onFeedback }) {
  const [statusFilter, setStatusFilter] = useState('All');
  const [cancelDialog, setCancelDialog] = useState(null);
  const [cancelPending, setCancelPending] = useState(false);
  const [rowError, setRowError] = useState({});

  const identityRef = useRef({
    memberId: state.meta.currentMemberId,
    generation: state.meta.generation,
  });

  useEffect(() => {
    const prev = identityRef.current;
    if (
      prev.memberId !== state.meta.currentMemberId ||
      prev.generation !== state.meta.generation
    ) {
      identityRef.current = {
        memberId: state.meta.currentMemberId,
        generation: state.meta.generation,
      };
      setCancelDialog(null);
      setCancelPending(false);
      setRowError({});
    }
  }, [state.meta.currentMemberId, state.meta.generation]);

  const allSessions = mySessions(state, 'All');
  const bookedSessions = mySessions(state, 'Booked');
  const sessions = mySessions(state, statusFilter);
  const currentBalance = wallet(state).balance;

  const nextUpcoming =
    bookedSessions.find((b) => Date.parse(b.startsAt) > now) ||
    bookedSessions[0] ||
    null;

  const awaitingRatings = allSessions.filter((s) => s.canRate);

  function handleStartCancel(row) {
    setRowError((prev) => ({ ...prev, [row.id]: null }));
    const actor = store.context();
    const quote = previewCancellation(
      store.getSnapshot(),
      actor.memberId,
      { bookingId: row.id },
      Date.now()
    );
    if (!quote.ok) {
      setRowError((prev) => ({ ...prev, [row.id]: quote.error }));
      return;
    }
    setCancelDialog({
      actor,
      row,
      quote: quote.result,
      error: null,
    });
  }

  function closeCancelDialog() {
    if (cancelPending) return;
    setCancelDialog(null);
  }

  async function handleConfirmCancel() {
    if (!cancelDialog || cancelPending) return;
    setCancelPending(true);
    try {
      const res = await store.dispatch(
        'cancelBooking',
        {
          bookingId: cancelDialog.row.id,
          expectedRefund: cancelDialog.quote.refund,
        },
        cancelDialog.actor
      );
      if (!res.ok) {
        if (res.code === 'REFUND_CHANGED') {
          const refreshed = previewCancellation(
            store.getSnapshot(),
            cancelDialog.actor.memberId,
            { bookingId: cancelDialog.row.id },
            Date.now()
          );
          if (refreshed.ok) {
            setCancelDialog((prev) =>
              prev ? { ...prev, quote: refreshed.result, error: res.error } : null
            );
            return;
          }
        }
        setCancelDialog((prev) => (prev ? { ...prev, error: res.error } : null));
        return;
      }
      setCancelDialog(null);
      onFeedback({ type: 'success', text: res.result.message });
    } finally {
      setCancelPending(false);
    }
  }

  return (
    <section className="page-section" aria-labelledby="sessions-heading">
      <div className="page-header">
        <div>
          <h1 id="sessions-heading" tabIndex={-1} className="page-title">
            My Sessions
          </h1>
          <p className="page-subtitle">
            Track upcoming bookings, cancel for refunds, and rate completed workshops.
          </p>
        </div>
      </div>

      {nextUpcoming ? (
        <section className="spotlight-card" aria-labelledby="next-upcoming-heading">
          <div className="spotlight-header">
            <span id="next-upcoming-heading" className="spotlight-eyebrow">
              {Date.parse(nextUpcoming.startsAt) > now
                ? 'Next upcoming session'
                : 'Active booked session'}
            </span>
            <code className="mono-id">{nextUpcoming.id}</code>
          </div>
          <div className="session-card-header">
            <div>
              <h2 className="session-title">{nextUpcoming.titleSnapshot}</h2>
              <p className="page-subtitle">
                with {nextUpcoming.mentorName} ·{' '}
                {formatDateTimeRange(nextUpcoming.startsAt, nextUpcoming.endsAt)}
              </p>
            </div>
            {nextUpcoming.canCancel ? (
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => handleStartCancel(nextUpcoming)}
              >
                Cancel session
              </button>
            ) : null}
          </div>
        </section>
      ) : null}

      {awaitingRatings.length > 0 ? (
        <div className="attention-banner" role="status">
          <span>
            <strong>{awaitingRatings.length}</strong> completed{' '}
            {awaitingRatings.length === 1 ? 'session is' : 'sessions are'} awaiting your rating.
          </span>
          {statusFilter !== 'Completed' ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => setStatusFilter('Completed')}
            >
              Show completed ({awaitingRatings.length} unrated)
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="filter-tabs" role="group" aria-label="Filter sessions by status">
        {STATUS_FILTERS.map((status) => {
          const count =
            status === 'All'
              ? allSessions.length
              : allSessions.filter((s) => s.status === status).length;
          const active = statusFilter === status;
          return (
            <button
              key={status}
              type="button"
              className={`tab-btn${active ? ' is-active' : ''}`}
              aria-pressed={active}
              onClick={() => setStatusFilter(status)}
            >
              <span>{status}</span>
              <span className="tab-count">{count}</span>
            </button>
          );
        })}
      </div>

      <p className="results-count" aria-live="polite">
        Showing <strong>{sessions.length}</strong>{' '}
        {sessions.length === 1 ? 'session' : 'sessions'}
        {statusFilter !== 'All' ? ` (${statusFilter})` : ''}.
      </p>

      {allSessions.length === 0 ? (
        <div className="empty-state-card">
          <h2>No booked sessions yet</h2>
          <p>Explore the workshop directory to book your first session using time credits.</p>
          <a href={ROUTES.marketplace} className="btn btn-primary">
            Browse marketplace
          </a>
        </div>
      ) : sessions.length === 0 ? (
        <div className="empty-state-card">
          <h2>No {statusFilter.toLowerCase()} sessions</h2>
          <p>Try viewing all your sessions or browse the marketplace for new ones.</p>
          <div className="empty-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setStatusFilter('All')}
            >
              Show all sessions
            </button>
            <a href={ROUTES.marketplace} className="btn btn-secondary">
              Browse marketplace
            </a>
          </div>
        </div>
      ) : (
        <ul className="session-list">
          {sessions.map((row, idx) => (
            <li
              key={row.id}
              className={`session-card${row.canRate ? ' needs-rating' : ''}`}
              style={{ '--stagger': idx }}
            >
              <div className="session-card-header">
                <div>
                  <div className="session-meta-top">
                    <span className={`status-pill status-${row.status.toLowerCase()}`}>
                      {row.status}
                    </span>
                    {row.canRate ? (
                      <span className="badge status-taken">Needs rating</span>
                    ) : null}
                    <code className="mono-id">{row.id}</code>
                  </div>
                  <h2 className="session-title">{row.titleSnapshot}</h2>
                </div>
                <div className="session-cost">{creditLabel(row.costSnapshot)}</div>
              </div>

              <dl className="session-details">
                <div>
                  <dt>Mentor</dt>
                  <dd>{row.mentorName}</dd>
                </div>
                <div>
                  <dt>Learner</dt>
                  <dd>{row.learnerName}</dd>
                </div>
                <div>
                  <dt>When</dt>
                  <dd>{formatDateTimeRange(row.startsAt, row.endsAt)}</dd>
                </div>
                {row.status === 'Cancelled' ? (
                  <div>
                    <dt>Refunded</dt>
                    <dd>{creditLabel(row.refundAmount)}</dd>
                  </div>
                ) : null}
              </dl>

              {rowError[row.id] ? (
                <div className="alert alert-error" role="alert">
                  {rowError[row.id]}
                </div>
              ) : null}

              <div className="session-actions">
                {row.canCancel ? (
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => handleStartCancel(row)}
                  >
                    Cancel session
                  </button>
                ) : null}

                {row.canRate ? (
                  <RatingControl bookingId={row.id} store={store} onFeedback={onFeedback} />
                ) : null}

                {row.status === 'Completed' && row.rating !== null ? (
                  <div className="saved-rating" aria-label={`Rated ${row.rating} out of 5`}>
                    <StarIcon size={16} filled />
                    <span>Your rating: {row.rating} / 5</span>
                  </div>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}

      <ModalDialog
        open={Boolean(cancelDialog)}
        onClose={closeCancelDialog}
        labelledBy="cancel-dialog-title"
      >
        {cancelDialog ? (
          <div className="dialog-content">
            <div className="dialog-header">
              <div>
                <h1 id="cancel-dialog-title" className="dialog-title">
                  Cancel session?
                </h1>
                <p className="dialog-subtitle">
                  Review your refund amount and resulting balance before confirming.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                onClick={closeCancelDialog}
                aria-label="Close cancellation dialog"
                disabled={cancelPending}
              >
                <CloseIcon size={20} />
              </button>
            </div>

            {cancelDialog.error ? (
              <div className="alert alert-error" role="alert">
                {cancelDialog.error}
              </div>
            ) : null}

            <dl className="receipt-grid">
              <div>
                <dt>Session</dt>
                <dd>
                  <strong>{cancelDialog.row.titleSnapshot}</strong>{' '}
                  <code className="mono-id">{cancelDialog.row.id}</code>
                </dd>
              </div>
              <div>
                <dt>Scheduled time</dt>
                <dd>
                  {formatDateTimeRange(cancelDialog.row.startsAt, cancelDialog.row.endsAt)}
                </dd>
              </div>
              <div>
                <dt>Exact refund</dt>
                <dd>
                  <strong>{creditLabel(cancelDialog.quote.refund)}</strong> (
                  {cancelDialog.quote.reason} of {creditLabel(cancelDialog.row.costSnapshot)})
                </dd>
              </div>
              <div>
                <dt>Resulting balance</dt>
                <dd>
                  <span className="balance-preview-pill">
                    {creditLabel(currentBalance)} →{' '}
                    {creditLabel(currentBalance + cancelDialog.quote.refund)} after refund
                  </span>
                </dd>
              </div>
            </dl>

            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={closeCancelDialog}
                disabled={cancelPending}
                autoFocus
              >
                Keep session
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmCancel}
                disabled={cancelPending}
              >
                {cancelPending ? 'Cancelling…' : 'Confirm cancellation'}
              </button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </section>
  );
}
