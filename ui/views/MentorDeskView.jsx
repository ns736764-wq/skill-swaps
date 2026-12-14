import { useEffect, useRef, useState } from 'react';
import { CATEGORIES, LEVELS, MINUTE, mentorDesk, offerDetail } from '../../src/index.js';
import {
  creditLabel,
  formatDateTimeRange,
  formatTimeRange,
  toDatetimeLocalValue,
} from '../format.js';
import { CustomSelect } from '../components/CustomSelect.jsx';
import { ModalDialog } from '../components/ModalDialog.jsx';
import { CloseIcon, LearnChevron } from '../components/Icons.jsx';

const MENTOR_CATEGORIES = CATEGORIES.map((c) => ({ value: c, label: c }));
const MENTOR_LEVELS = LEVELS.map((l) => ({ value: l, label: l }));

function createInitialSlots() {
  return [{ key: 1, value: '' }];
}

export function MentorDeskView({ state, store, now, onFeedback }) {
  const [completingId, setCompletingId] = useState(null);
  const [bookingErrors, setBookingErrors] = useState({});

  const [createOpen, setCreateOpen] = useState(false);
  const [publishedOffer, setPublishedOffer] = useState(null);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [level, setLevel] = useState('');
  const [durationMin, setDurationMin] = useState('30');
  const [cost, setCost] = useState('2');
  const [slots, setSlots] = useState(createInitialSlots);
  const nextSlotKey = useRef(2);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});
  const [shakeTick, setShakeTick] = useState(0);

  const formRef = useRef(null);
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
      setBookingErrors({});
      setCompletingId(null);
      setCreateOpen(false);
      setPublishedOffer(null);
      setFormError(null);
      setFieldErrors({});
    }
  }, [state.meta.currentMemberId, state.meta.generation]);

  const desk = mentorDesk(state, now);
  const attentionBookings = desk.bookings.filter((b) => b.status === 'Booked');
  const settledBookings = desk.bookings.filter((b) => b.status !== 'Booked');

  async function handleComplete(booking) {
    if (completingId) return;
    const actor = store.context();
    setCompletingId(booking.id);
    setBookingErrors((prev) => ({ ...prev, [booking.id]: null }));
    try {
      const res = await store.dispatch(
        'completeBooking',
        { bookingId: booking.id },
        actor
      );
      if (!res.ok) {
        setBookingErrors((prev) => ({ ...prev, [booking.id]: res.error }));
        return;
      }
      onFeedback({
        type: 'success',
        text: `Marked ${booking.id} completed (+${creditLabel(res.result.earned)}). Balance: ${creditLabel(res.result.balanceAfter)}.`,
      });
    } finally {
      setCompletingId(null);
    }
  }

  function openCreateForm() {
    setFormError(null);
    setFieldErrors({});
    setCreateOpen(true);
  }

  function closeCreateForm() {
    if (submitting) return;
    setCreateOpen(false);
  }

  function clearFieldError(key) {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    setFormError(null);
  }

  function addSlot() {
    if (slots.length >= 10) return;
    const key = nextSlotKey.current++;
    setSlots((prev) => [...prev, { key, value: '' }]);
    clearFieldError('slots');
  }

  function addNextConsecutiveSlot() {
    if (slots.length >= 10) return;
    const dur = Number(durationMin) || 30;
    const lastVal = slots[slots.length - 1]?.value;
    let nextMs;
    if (lastVal && Number.isFinite(Date.parse(lastVal))) {
      nextMs = Date.parse(lastVal) + dur * MINUTE;
    } else {
      const d = new Date(Date.now() + 24 * 60 * MINUTE);
      d.setHours(10, 0, 0, 0);
      nextMs = d.getTime();
    }
    const key = nextSlotKey.current++;
    const formatted = toDatetimeLocalValue(nextMs);
    if (slots.length === 1 && slots[0].value === '') {
      setSlots([{ key: slots[0].key, value: formatted }]);
      clearFieldError('slots.0');
    } else {
      setSlots((prev) => [...prev, { key, value: formatted }]);
    }
    clearFieldError('slots');
  }

  function updateSlot(index, value) {
    setSlots((prev) =>
      prev.map((s, i) => (i === index ? { ...s, value } : s))
    );
    clearFieldError(`slots.${index}`);
    clearFieldError('slots');
  }

  function removeSlot(index) {
    if (slots.length <= 1) return;
    setSlots((prev) => prev.filter((_, i) => i !== index));
    setFieldErrors((prev) => {
      const next = {};
      for (const [k, v] of Object.entries(prev)) {
        if (!k.startsWith('slots')) next[k] = v;
      }
      return next;
    });
    setFormError(null);
  }

  function focusFirstInvalid(fields) {
    if (!formRef.current) return;
    const order = ['title', 'category', 'level', 'durationMin', 'cost', 'slots'];
    for (let i = 0; i < slots.length; i++) order.push(`slots.${i}`);
    const firstKey = order.find((k) => fields[k]);
    if (!firstKey) return;
    const idMap = {
      title: 'offer-title',
      category: 'offer-category',
      level: 'offer-level',
      durationMin: 'duration-30',
      cost: 'offer-cost',
      slots: 'offer-slot-0',
    };
    const targetId = firstKey.startsWith('slots.')
      ? `offer-slot-${firstKey.split('.')[1]}`
      : idMap[firstKey];
    const el = targetId ? document.getElementById(targetId) : null;
    el?.focus();
  }

  async function handleCreateOffer(e) {
    e.preventDefault();
    if (submitting) return;
    const actor = store.context();
    setSubmitting(true);
    setFormError(null);
    setFieldErrors({});
    try {
      const payload = {
        title,
        category,
        level,
        durationMin: Number(durationMin),
        cost: cost.trim() === '' ? NaN : Number(cost),
        slots: slots.map((s) => s.value),
      };
      const res = await store.dispatch('createOffer', payload, actor);
      if (!res.ok) {
        setFormError(res.error);
        if (res.fields) {
          setFieldErrors(res.fields);
          setShakeTick((t) => t + 1);
          window.requestAnimationFrame(() => focusFirstInvalid(res.fields));
        }
        return;
      }
      const createdTitle = title.trim();
      setPublishedOffer({ offerId: res.result.offerId, title: createdTitle });
      setTitle('');
      setCategory('');
      setLevel('');
      setDurationMin('30');
      setCost('2');
      setSlots(createInitialSlots());
      setFormError(null);
      setFieldErrors({});
      setCreateOpen(false);
      onFeedback({
        type: 'success',
        text: `Offer "${createdTitle}" published (${res.result.offerId}).`,
      });
    } finally {
      setSubmitting(false);
    }
  }

  function renderBookingCard(b, idx, attention) {
    return (
      <li
        key={b.id}
        className={`session-card${attention ? ' needs-attention' : ''}`}
        style={{ '--stagger': idx }}
      >
        <div className="session-card-header">
          <div>
            <div className="session-meta-top">
              <span className={`status-pill status-${b.status.toLowerCase()}`}>
                {b.status}
              </span>
              {b.status === 'Booked' ? (
                <span className={`badge ${b.canComplete ? 'status-available' : 'badge-neutral'}`}>
                  {b.canComplete ? 'Ready to complete' : 'Upcoming'}
                </span>
              ) : null}
              <code className="mono-id">{b.id}</code>
            </div>
            <h3 className="session-title">{b.titleSnapshot}</h3>
          </div>
          <div className="session-cost">{creditLabel(b.costSnapshot)}</div>
        </div>

        <dl className="session-details">
          <div>
            <dt>Learner</dt>
            <dd>{b.learnerName}</dd>
          </div>
          <div>
            <dt>When</dt>
            <dd>{formatDateTimeRange(b.startsAt, b.endsAt)}</dd>
          </div>
          {b.status === 'Completed' ? (
            <div>
              <dt>Payout</dt>
              <dd>+{creditLabel(b.costSnapshot)}</dd>
            </div>
          ) : null}
          {b.rating !== null ? (
            <div>
              <dt>Learner rating</dt>
              <dd>{b.rating} / 5</dd>
            </div>
          ) : null}
        </dl>

        {bookingErrors[b.id] ? (
          <div className="alert alert-error" role="alert">
            {bookingErrors[b.id]}
          </div>
        ) : null}

        {b.status === 'Booked' ? (
          <div className="session-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => handleComplete(b)}
              disabled={completingId === b.id}
            >
              {completingId === b.id ? 'Completing…' : 'Complete'}
            </button>
          </div>
        ) : null}
      </li>
    );
  }

  return (
    <section className="page-section" aria-labelledby="mentor-heading">
      <div className="page-header">
        <div>
          <h1 id="mentor-heading" tabIndex={-1} className="page-title">
            Mentor Desk
          </h1>
          <p className="page-subtitle">
            Complete started sessions to earn credits and publish new workshops.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={openCreateForm}
        >
          + Create offer
        </button>
      </div>

      {publishedOffer ? (
        <div className="spotlight-card" role="status">
          <div className="spotlight-header">
            <span className="spotlight-eyebrow">Workshop published</span>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setPublishedOffer(null)}
              aria-label="Dismiss published link"
            >
              <CloseIcon size={16} />
            </button>
          </div>
          <div className="session-card-header">
            <p>
              <strong>{publishedOffer.title}</strong> is now live in the workshop directory.
            </p>
            <a
              href={`#/marketplace?offer=${publishedOffer.offerId}`}
              className="btn btn-primary btn-sm t-learn"
            >
              <span>View new offer in Marketplace</span>
              <LearnChevron size={15} />
            </a>
          </div>
        </div>
      ) : null}

      <div className="mentor-stack">
        <section className="panel" aria-labelledby="mentor-bookings-heading">
          <div className="panel-header">
            <h2 id="mentor-bookings-heading" className="panel-title">
              Bookings on Your Offers
            </h2>
            <span className="panel-meta">
              {attentionBookings.length} needing attention · {desk.bookings.length} total
            </span>
          </div>

          {desk.bookings.length === 0 ? (
            <div className="empty-state-card">
              <h3>No bookings yet</h3>
              <p>When learners book your workshops, they will appear here in start-time order.</p>
            </div>
          ) : (
            <>
              {attentionBookings.length > 0 ? (
                <>
                  <h3 className="mentor-group-heading">
                    Needs attention ({attentionBookings.length})
                  </h3>
                  <ul className="session-list">
                    {attentionBookings.map((b, idx) => renderBookingCard(b, idx, true))}
                  </ul>
                </>
              ) : null}

              {settledBookings.length > 0 ? (
                <>
                  <h3 className="mentor-group-heading">
                    Settled ({settledBookings.length})
                  </h3>
                  <ul className="session-list">
                    {settledBookings.map((b, idx) => renderBookingCard(b, idx, false))}
                  </ul>
                </>
              ) : null}
            </>
          )}
        </section>

        <section className="panel" aria-labelledby="mentor-offers-heading">
          <div className="panel-header">
            <h2 id="mentor-offers-heading" className="panel-title">
              Your Published Offers
            </h2>
            <span className="panel-meta">{desk.offers.length} offers</span>
          </div>

          {desk.offers.length === 0 ? (
            <div className="empty-state-card">
              <h3>No offers published yet</h3>
              <p>Publish a workshop offer with 1–10 future time slots to start mentoring.</p>
              <button type="button" className="btn btn-primary" onClick={openCreateForm}>
                + Create offer
              </button>
            </div>
          ) : (
            <ul className="mentor-offer-list">
              {desk.offers.map((offer) => {
                const detail = offerDetail(state, offer.id, now);
                return (
                  <li key={offer.id} className="mentor-offer-item">
                    <div className="mentor-offer-head">
                      <div>
                        <div className="offer-badges">
                          <span className={`badge badge-cat-${offer.category.toLowerCase()}`}>
                            {offer.category}
                          </span>
                          <span className="badge badge-outline">{offer.level}</span>
                        </div>
                        <h3 className="mentor-offer-title">{offer.title}</h3>
                      </div>
                      <div className="mentor-offer-stats">
                        <span>{offer.durationMin} min</span>
                        <span>{creditLabel(offer.cost)}</span>
                        <span>
                          {offer.ratingLabel}
                          {offer.ratingCount > 0 ? ` (${offer.ratingCount})` : ''}
                        </span>
                        <strong>{offer.openCount} open</strong>
                      </div>
                    </div>

                    {detail ? (
                      <ul className="mini-slot-list">
                        {detail.days.flatMap((d) =>
                          d.slots.map((slot) => (
                            <li key={slot.id} className="mini-slot-chip">
                              <span>
                                {d.day} · {formatTimeRange(slot.startsAt, offer.durationMin)}
                              </span>
                              <span className={`status-pill status-${slot.status.toLowerCase()}`}>
                                {slot.status}
                              </span>
                            </li>
                          ))
                        )}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <ModalDialog
        open={createOpen}
        onClose={closeCreateForm}
        labelledBy="new-offer-heading"
        className="dialog-wide"
      >
        <div className="dialog-content">
          <div className="dialog-header">
            <div>
              <h1 id="new-offer-heading" className="dialog-title">
                Create offer
              </h1>
              <p className="dialog-subtitle">
                Publish a workshop with 1–10 future slots within the next 30 days.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-icon"
              onClick={closeCreateForm}
              aria-label="Close create offer form"
              disabled={submitting}
            >
              <CloseIcon size={20} />
            </button>
          </div>

          <form
            ref={formRef}
            className="offer-form"
            onSubmit={handleCreateOffer}
            noValidate
            aria-labelledby="new-offer-heading"
          >
            {formError ? (
              <div className="alert alert-error" role="alert">
                {formError}
              </div>
            ) : null}

            <div className="form-group">
              <label htmlFor="offer-title">
                Title <span aria-hidden="true">*</span>
              </label>
              <span id="offer-title-hint" className="field-hint">
                3–60 characters, plain text.
              </span>
              <input
                key={fieldErrors.title ? `title-err-${shakeTick}` : 'title-ok'}
                id="offer-title"
                name="title"
                type="text"
                required
                minLength={3}
                maxLength={60}
                autoFocus
                className={`t-input${fieldErrors.title ? ' is-shaking' : ''}`}
                value={title}
                onChange={(e) => {
                  setTitle(e.target.value);
                  clearFieldError('title');
                }}
                aria-invalid={Boolean(fieldErrors.title)}
                aria-describedby={
                  fieldErrors.title
                    ? 'offer-title-hint offer-title-error'
                    : 'offer-title-hint'
                }
              />
              {fieldErrors.title ? (
                <p id="offer-title-error" className="field-error">
                  {fieldErrors.title}
                </p>
              ) : null}
            </div>

            <div className="form-row-2">
              <div className="form-group">
                <label htmlFor="offer-category">
                  Category <span aria-hidden="true">*</span>
                </label>
                <div className={`t-input${fieldErrors.category ? ' is-shaking' : ''}`} key={fieldErrors.category ? `cat-${shakeTick}` : 'cat-ok'}>
                  <CustomSelect
                    id="offer-category"
                    value={category}
                    options={MENTOR_CATEGORIES}
                    placeholder="Choose category"
                    onChange={(val) => {
                      setCategory(val);
                      clearFieldError('category');
                    }}
                    ariaInvalid={Boolean(fieldErrors.category)}
                    ariaDescribedBy={
                      fieldErrors.category ? 'offer-category-error' : undefined
                    }
                  />
                </div>
                {fieldErrors.category ? (
                  <p id="offer-category-error" className="field-error">
                    {fieldErrors.category}
                  </p>
                ) : null}
              </div>

              <div className="form-group">
                <label htmlFor="offer-level">
                  Level <span aria-hidden="true">*</span>
                </label>
                <div className={`t-input${fieldErrors.level ? ' is-shaking' : ''}`} key={fieldErrors.level ? `lvl-${shakeTick}` : 'lvl-ok'}>
                  <CustomSelect
                    id="offer-level"
                    value={level}
                    options={MENTOR_LEVELS}
                    placeholder="Choose level"
                    onChange={(val) => {
                      setLevel(val);
                      clearFieldError('level');
                    }}
                    ariaInvalid={Boolean(fieldErrors.level)}
                    ariaDescribedBy={fieldErrors.level ? 'offer-level-error' : undefined}
                  />
                </div>
                {fieldErrors.level ? (
                  <p id="offer-level-error" className="field-error">
                    {fieldErrors.level}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="form-row-2">
              <fieldset
                className="form-group fieldset-group"
                aria-describedby={
                  fieldErrors.durationMin ? 'offer-duration-error' : undefined
                }
              >
                <legend>
                  Duration <span aria-hidden="true">*</span>
                </legend>
                <div className="radio-row">
                  {[30, 60].map((mins) => (
                    <div key={mins} className="radio-pill">
                      <input
                        id={`duration-${mins}`}
                        type="radio"
                        name="durationMin"
                        value={String(mins)}
                        checked={durationMin === String(mins)}
                        onChange={(e) => {
                          setDurationMin(e.target.value);
                          clearFieldError('durationMin');
                        }}
                      />
                      <label htmlFor={`duration-${mins}`}>{mins} min</label>
                    </div>
                  ))}
                </div>
                {fieldErrors.durationMin ? (
                  <p id="offer-duration-error" className="field-error">
                    {fieldErrors.durationMin}
                  </p>
                ) : null}
              </fieldset>

              <div className="form-group">
                <label htmlFor="offer-cost">
                  Credit cost (1–5) <span aria-hidden="true">*</span>
                </label>
                <input
                  id="offer-cost"
                  name="cost"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={5}
                  step={1}
                  required
                  value={cost}
                  onChange={(e) => {
                    setCost(e.target.value);
                    clearFieldError('cost');
                  }}
                  aria-invalid={Boolean(fieldErrors.cost)}
                  aria-describedby={fieldErrors.cost ? 'offer-cost-error' : undefined}
                />
                {fieldErrors.cost ? (
                  <p id="offer-cost-error" className="field-error">
                    {fieldErrors.cost}
                  </p>
                ) : null}
              </div>
            </div>

            <fieldset
              className="form-group fieldset-group"
              aria-describedby={fieldErrors.slots ? 'offer-slots-error' : 'offer-slots-hint'}
            >
              <legend>
                Time slots (1–10) <span aria-hidden="true">*</span>
              </legend>
              <span id="offer-slots-hint" className="field-hint">
                Future local dates within 30 days, non-overlapping.
              </span>

              {fieldErrors.slots ? (
                <p id="offer-slots-error" className="field-error">
                  {fieldErrors.slots}
                </p>
              ) : null}

              <div className="slot-inputs-list">
                {slots.map((slot, index) => {
                  const errKey = `slots.${index}`;
                  const errMsg = fieldErrors[errKey];
                  const inputId = `offer-slot-${index}`;
                  const errId = `offer-slot-${index}-error`;
                  return (
                    <div key={slot.key} className="slot-input-item">
                      <label htmlFor={inputId}>Slot {index + 1}</label>
                      <div className="slot-input-row">
                        <input
                          id={inputId}
                          name={`slots[${index}]`}
                          type="datetime-local"
                          value={slot.value}
                          onChange={(e) => updateSlot(index, e.target.value)}
                          aria-invalid={Boolean(errMsg)}
                          aria-describedby={errMsg ? errId : undefined}
                        />
                        <button
                          type="button"
                          className="btn btn-secondary btn-sm"
                          onClick={() => removeSlot(index)}
                          disabled={slots.length <= 1}
                          aria-label={`Remove slot ${index + 1}`}
                        >
                          Remove
                        </button>
                      </div>
                      {errMsg ? (
                        <p id={errId} className="field-error">
                          {errMsg}
                        </p>
                      ) : null}
                    </div>
                  );
                })}
              </div>

              <div className="slot-builder-actions">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={addSlot}
                  disabled={slots.length >= 10}
                >
                  + Add slot
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  onClick={addNextConsecutiveSlot}
                  disabled={slots.length >= 10}
                >
                  + Add back-to-back (+{Number(durationMin) || 30}m)
                </button>
              </div>
            </fieldset>

            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={closeCreateForm}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn btn-primary"
                disabled={submitting}
              >
                {submitting ? 'Publishing…' : 'Publish offer'}
              </button>
            </div>
          </form>
        </div>
      </ModalDialog>
    </section>
  );
}
