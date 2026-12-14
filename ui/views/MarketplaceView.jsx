import { useEffect, useRef, useState } from 'react';
import {
  CATEGORIES,
  LEVELS,
  marketplace,
  offerDetail,
  previewBooking,
} from '../../src/index.js';
import {
  creditLabel,
  formatDateTimeRange,
  formatShortDayTime,
  formatTimeRange,
} from '../format.js';
import { ModalDialog } from '../components/ModalDialog.jsx';
import {
  ClockIcon,
  CloseIcon,
  CopyIcon,
  FilterIcon,
  StarIcon,
} from '../components/Icons.jsx';

const SORT_LABELS = {
  rating: 'Highest rated',
  costAsc: 'Cost: low to high',
  costDesc: 'Cost: high to low',
};

export function MarketplaceView({ state, store, now, offerParam, onNavigate }) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [level, setLevel] = useState('All');
  const [sort, setSort] = useState('rating');
  const [filterSheetOpen, setFilterSheetOpen] = useState(false);

  const [selectedOfferId, setSelectedOfferId] = useState(offerParam || null);
  const [slotError, setSlotError] = useState(null);
  const [pendingBooking, setPendingBooking] = useState(null);
  const [confirmPending, setConfirmPending] = useState(false);
  const [confirmError, setConfirmError] = useState(null);
  const [receipt, setReceipt] = useState(null);
  const [copiedId, setCopiedId] = useState(false);

  const earliestDayRef = useRef(null);
  const identityRef = useRef({
    memberId: state.meta.currentMemberId,
    generation: state.meta.generation,
  });

  useEffect(() => {
    if (offerParam) {
      setSelectedOfferId(offerParam);
      setSlotError(null);
    }
  }, [offerParam]);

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
      setPendingBooking(null);
      setConfirmPending(false);
      setConfirmError(null);
      setSlotError(null);
      setReceipt(null);
      setCopiedId(false);
      setSelectedOfferId(null);
    }
  }, [state.meta.currentMemberId, state.meta.generation]);

  const offers = marketplace(state, { search, category, level, sort }, now);
  const detail = selectedOfferId ? offerDetail(state, selectedOfferId, now) : null;
  const membersById = new Map(state.members.map((m) => [m.id, m]));

  const earliestAvailableDay =
    detail?.days.find((group) => group.slots.some((s) => s.status === 'Available'))?.day ||
    null;

  useEffect(() => {
    if (detail && earliestAvailableDay && earliestDayRef.current) {
      earliestDayRef.current.scrollIntoView({ block: 'nearest' });
    }
  }, [detail?.id, earliestAvailableDay]);

  const mobileSheetFilterCount =
    (category !== 'All' ? 1 : 0) +
    (level !== 'All' ? 1 : 0) +
    (sort !== 'rating' ? 1 : 0);

  const hasActiveFilters =
    search.trim() !== '' || mobileSheetFilterCount > 0;

  function clearFilters() {
    setSearch('');
    setCategory('All');
    setLevel('All');
    setSort('rating');
  }

  function openOffer(offerId) {
    setSelectedOfferId(offerId);
    setSlotError(null);
    setPendingBooking(null);
    setConfirmError(null);
    setReceipt(null);
    setCopiedId(false);
  }

  function closeOfferModal() {
    setSelectedOfferId(null);
    setSlotError(null);
    setPendingBooking(null);
    setConfirmError(null);
    setReceipt(null);
    setCopiedId(false);
    if (offerParam) onNavigate('marketplace');
  }

  function closeConfirmModal() {
    if (confirmPending) return;
    setPendingBooking(null);
    setConfirmError(null);
    setReceipt(null);
    setCopiedId(false);
  }

  function handleSlotClick(slotId) {
    setSlotError(null);
    const actor = store.context();
    const choice = { offerId: selectedOfferId, slotId };
    const quote = previewBooking(store.getSnapshot(), actor.memberId, choice, Date.now());
    if (!quote.ok) {
      setSlotError({ slotId, message: quote.error });
      return;
    }
    setConfirmError(null);
    setReceipt(null);
    setCopiedId(false);
    setPendingBooking({
      actor,
      choice,
      quote: quote.result,
      mentorName: detail?.mentorName || '',
    });
  }

  async function handleConfirmBooking() {
    if (!pendingBooking || confirmPending) return;
    setConfirmPending(true);
    setConfirmError(null);
    try {
      const saved = await store.dispatch(
        'bookSlot',
        pendingBooking.choice,
        pendingBooking.actor
      );
      if (!saved.ok) {
        setConfirmError(saved.error);
        return;
      }
      setReceipt(saved.result);
    } finally {
      setConfirmPending(false);
    }
  }

  async function handleCopyId(id) {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedId(true);
    } catch {
      setCopiedId(false);
    }
  }

  const appliedChips = [];
  if (search.trim()) {
    appliedChips.push({
      key: 'search',
      label: `Search: "${search.trim()}"`,
      ariaLabel: `Remove search filter ${search.trim()}`,
      onRemove: () => setSearch(''),
    });
  }
  if (category !== 'All') {
    appliedChips.push({
      key: 'category',
      label: `Category: ${category}`,
      ariaLabel: `Remove category filter ${category}`,
      onRemove: () => setCategory('All'),
    });
  }
  if (level !== 'All') {
    appliedChips.push({
      key: 'level',
      label: `Level: ${level}`,
      ariaLabel: `Remove level filter ${level}`,
      onRemove: () => setLevel('All'),
    });
  }
  if (sort !== 'rating') {
    appliedChips.push({
      key: 'sort',
      label: `Sort: ${SORT_LABELS[sort]}`,
      ariaLabel: `Reset sort filter ${SORT_LABELS[sort]}`,
      onRemove: () => setSort('rating'),
    });
  }

  return (
    <section className="page-section" aria-labelledby="marketplace-heading">
      <div className="page-header">
        <div>
          <h1 id="marketplace-heading" tabIndex={-1} className="page-title">
            Workshop Directory
          </h1>
          <p className="page-subtitle compact-mobile-hide">
            Student-run peer sessions using time credits. Pick an open slot to book.
          </p>
        </div>
      </div>

      <search className="marketplace-toolbar" aria-label="Filter workshop directory">
        <form className="toolbar-form" onSubmit={(e) => e.preventDefault()}>
          <div className="toolbar-search">
            <label htmlFor="filter-search">Search title or mentor</label>
            <input
              id="filter-search"
              name="search"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Python, Aarav, Figma…"
              autoCorrect="off"
              spellCheck={false}
            />
          </div>

          <div className="toolbar-desktop-select">
            <label htmlFor="filter-category">Category</label>
            <select
              id="filter-category"
              name="category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option value="All">All</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <div className="toolbar-desktop-select">
            <label htmlFor="filter-level">Level</label>
            <select
              id="filter-level"
              name="level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
            >
              <option value="All">All</option>
              {LEVELS.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
          </div>

          <div className="toolbar-desktop-select">
            <label htmlFor="filter-sort">Sort</label>
            <select
              id="filter-sort"
              name="sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
            >
              <option value="rating">Highest rated</option>
              <option value="costAsc">Cost: low to high</option>
              <option value="costDesc">Cost: high to low</option>
            </select>
          </div>

          <button
            type="button"
            className="btn btn-secondary toolbar-mobile-filter-btn"
            onClick={() => setFilterSheetOpen(true)}
          >
            <FilterIcon size={16} />
            <span>
              Filters &amp; sort{mobileSheetFilterCount > 0 ? ` (${mobileSheetFilterCount})` : ''}
            </span>
          </button>

          <button
            type="button"
            className="btn btn-secondary toolbar-desktop-clear"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
          >
            Clear filters
          </button>
        </form>

        {appliedChips.length > 0 ? (
          <div className="active-chips-row" aria-label="Applied filters">
            {appliedChips.map((chip) => (
              <button
                key={chip.key}
                type="button"
                className="filter-chip"
                onClick={chip.onRemove}
                aria-label={chip.ariaLabel}
              >
                <span>{chip.label}</span>
                <span aria-hidden="true">×</span>
              </button>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" onClick={clearFilters}>
              Clear all
            </button>
          </div>
        ) : null}
      </search>

      <div className="results-bar">
        <p className="results-count" aria-live="polite">
          Showing <strong>{offers.length}</strong> of {state.offers.length}{' '}
          {state.offers.length === 1 ? 'workshop' : 'workshops'}
        </p>
      </div>

      {offers.length === 0 ? (
        <div className="empty-state-card">
          <h2>No matching workshops</h2>
          <p>Try clearing your search or resetting the category and level filters.</p>
          <button type="button" className="btn btn-primary" onClick={clearFilters}>
            Clear filters
          </button>
        </div>
      ) : (
        <div className="offer-grid">
          {offers.map((offer, idx) => {
            const mentor = membersById.get(offer.mentorId);
            const cardDetail = offerDetail(state, offer.id, now);
            const nextSlot =
              cardDetail?.days
                .flatMap((d) => d.slots)
                .find((s) => s.status === 'Available') || null;
            const catClass = `badge-cat-${offer.category.toLowerCase()}`;

            return (
              <article
                key={offer.id}
                className="offer-card"
                style={{ '--stagger': idx }}
              >
                <div className="offer-card-head">
                  <div className="offer-title-row">
                    <h2 className="offer-title">{offer.title}</h2>
                    <span className={`badge ${catClass}`}>{offer.category}</span>
                  </div>
                  <div className="offer-mentor-line">
                    <span
                      className="member-dot"
                      style={{ backgroundColor: mentor?.accent || '#0f5c57' }}
                      aria-hidden="true"
                    />
                    <span>{offer.mentorName}</span>
                    {offer.own ? <span className="badge badge-own">Your offer</span> : null}
                  </div>
                </div>

                <div className="offer-primary-row">
                  <span className="offer-next-opening">
                    <ClockIcon size={15} />
                    <span>
                      {nextSlot ? `Next: ${formatShortDayTime(nextSlot.startsAt)}` : 'No open slots'}
                    </span>
                  </span>
                  <span className="offer-cost-duration">
                    <span>{offer.durationMin}m</span>
                    <span aria-hidden="true">·</span>
                    <span>{creditLabel(offer.cost)}</span>
                  </span>
                </div>

                <div className="offer-secondary-row">
                  <span>{offer.level}</span>
                  <span aria-hidden="true">·</span>
                  <span
                    className="offer-rating-inline"
                    aria-label={
                      offer.ratingCount
                        ? `Rated ${offer.ratingLabel} out of 5 from ${offer.ratingCount} reviews`
                        : 'New workshop, no ratings yet'
                    }
                  >
                    <StarIcon size={14} filled={offer.ratingCount > 0} />
                    <span>{offer.ratingLabel}</span>
                    {offer.ratingCount > 0 ? <span>({offer.ratingCount})</span> : null}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    {offer.openCount} {offer.openCount === 1 ? 'opening' : 'openings'}
                  </span>
                </div>

                <div className="offer-card-footer">
                  {offer.fullyBooked ? (
                    <div className="offer-footer-split">
                      <button
                        type="button"
                        className="btn badge-fully-booked"
                        disabled
                      >
                        Fully Booked
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        onClick={() => openOffer(offer.id)}
                      >
                        View schedule
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-primary btn-block"
                      onClick={() => openOffer(offer.id)}
                    >
                      Choose a slot
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ModalDialog
        open={filterSheetOpen}
        onClose={() => setFilterSheetOpen(false)}
        labelledBy="mobile-filters-title"
      >
        <div className="dialog-content">
          <div className="dialog-header">
            <div>
              <h1 id="mobile-filters-title" className="dialog-title">
                Filters &amp; sort
              </h1>
              <p className="dialog-subtitle">Narrow workshops by topic, level, or cost.</p>
            </div>
            <button
              type="button"
              className="btn btn-icon"
              onClick={() => setFilterSheetOpen(false)}
              aria-label="Close filters"
            >
              <CloseIcon size={20} />
            </button>
          </div>

          <div className="offer-form">
            <div className="form-group">
              <label htmlFor="sheet-category">Category</label>
              <select
                id="sheet-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                autoFocus
              >
                <option value="All">All</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="sheet-level">Level</label>
              <select
                id="sheet-level"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option value="All">All</option>
                {LEVELS.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="sheet-sort">Sort by</label>
              <select
                id="sheet-sort"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
              >
                <option value="rating">Highest rated</option>
                <option value="costAsc">Cost: low to high</option>
                <option value="costDesc">Cost: high to low</option>
              </select>
            </div>
          </div>

          <div className="dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={clearFilters}
              disabled={!hasActiveFilters}
            >
              Clear filters
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setFilterSheetOpen(false)}
            >
              Show {offers.length} {offers.length === 1 ? 'result' : 'results'}
            </button>
          </div>
        </div>
      </ModalDialog>

      <ModalDialog
        open={Boolean(detail)}
        onClose={closeOfferModal}
        labelledBy="offer-detail-title"
        className="dialog-wide"
      >
        {detail ? (
          <div className="dialog-content">
            <div className="dialog-header">
              <div>
                <div className="offer-badges">
                  <span className={`badge badge-cat-${detail.category.toLowerCase()}`}>
                    {detail.category}
                  </span>
                  <span className="badge badge-outline">{detail.level}</span>
                  {detail.own ? <span className="badge badge-own">Your offer</span> : null}
                  {detail.fullyBooked ? (
                    <span className="badge badge-fully-booked-pill">Fully Booked</span>
                  ) : null}
                </div>
                <h1 id="offer-detail-title" className="dialog-title">
                  {detail.title}
                </h1>
                <p className="dialog-subtitle">
                  Mentor: <strong>{detail.mentorName}</strong> · {detail.durationMin} min ·{' '}
                  <strong>{creditLabel(detail.cost)}</strong> · Rating: {detail.ratingLabel}
                  {detail.ratingCount > 0 ? ` (${detail.ratingCount})` : ''}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                onClick={closeOfferModal}
                aria-label="Close offer details"
                autoFocus
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <div className="slot-days">
              {detail.days.map((group) => {
                const isEarliestDay = group.day === earliestAvailableDay;
                return (
                  <section
                    key={group.day}
                    ref={isEarliestDay ? earliestDayRef : undefined}
                    className="slot-day-group"
                  >
                    <h2 className="slot-day-heading">
                      <span>{group.day}</span>
                      {isEarliestDay ? (
                        <span className="badge status-available">Earliest opening</span>
                      ) : null}
                    </h2>
                    <ul className="slot-list">
                      {group.slots.map((slot) => {
                        const timeText = formatTimeRange(slot.startsAt, detail.durationMin);
                        const isAvailable = slot.status === 'Available';
                        const hasThisSlotError = slotError?.slotId === slot.id;
                        return (
                          <li
                            key={slot.id}
                            className={`slot-row status-${slot.status.toLowerCase()}`}
                          >
                            <div className="slot-row-main">
                              <div className="slot-info">
                                <span className="slot-time">{timeText}</span>
                                <span className={`status-pill status-${slot.status.toLowerCase()}`}>
                                  {slot.status}
                                </span>
                              </div>
                              {isAvailable ? (
                                <button
                                  type="button"
                                  className="btn btn-primary slot-book-btn"
                                  onClick={() => handleSlotClick(slot.id)}
                                >
                                  Choose slot
                                </button>
                              ) : (
                                <span className="slot-unavailable-note">
                                  {slot.status === 'Taken' ? 'Reserved' : 'Started'}
                                </span>
                              )}
                            </div>

                            {hasThisSlotError ? (
                              <div className="alert alert-error" role="alert">
                                {slotError.message}
                              </div>
                            ) : null}
                          </li>
                        );
                      })}
                    </ul>
                  </section>
                );
              })}
            </div>
          </div>
        ) : null}
      </ModalDialog>

      <ModalDialog
        open={Boolean(pendingBooking)}
        onClose={closeConfirmModal}
        labelledBy="booking-confirm-title"
      >
        {pendingBooking ? (
          <div className="dialog-content">
            {receipt ? (
              <>
                <div className="dialog-header">
                  <div>
                    <span className="badge badge-success">Booking Confirmed</span>
                    <h1 id="booking-confirm-title" className="dialog-title">
                      {receipt.title}
                    </h1>
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon"
                    onClick={() => {
                      closeConfirmModal();
                      closeOfferModal();
                    }}
                    aria-label="Close receipt"
                  >
                    <CloseIcon size={20} />
                  </button>
                </div>

                <dl className="receipt-grid">
                  <div>
                    <dt>Booking ID</dt>
                    <dd className="receipt-id-row">
                      <code className="mono-id">{receipt.bookingId}</code>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleCopyId(receipt.bookingId)}
                        autoFocus
                      >
                        <CopyIcon size={14} />
                        <span>{copiedId ? 'Copied!' : 'Copy'}</span>
                      </button>
                    </dd>
                  </div>
                  <div>
                    <dt>Session time</dt>
                    <dd>{formatDateTimeRange(receipt.startsAt, receipt.endsAt)}</dd>
                  </div>
                  <div>
                    <dt>Cost paid</dt>
                    <dd>{creditLabel(receipt.cost)}</dd>
                  </div>
                  <div>
                    <dt>Wallet balance after</dt>
                    <dd>
                      <strong>{creditLabel(receipt.balanceAfter)}</strong>
                    </dd>
                  </div>
                </dl>

                <div className="dialog-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => {
                      closeConfirmModal();
                      closeOfferModal();
                    }}
                  >
                    Done
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      closeConfirmModal();
                      closeOfferModal();
                      onNavigate('sessions');
                    }}
                  >
                    View my sessions
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="dialog-header">
                  <div>
                    <h1 id="booking-confirm-title" className="dialog-title">
                      Confirm booking
                    </h1>
                    <p className="dialog-subtitle">
                      Review the workshop details and balance change before confirming.
                    </p>
                  </div>
                  <button
                    type="button"
                    className="btn btn-icon"
                    onClick={closeConfirmModal}
                    aria-label="Close confirmation"
                    disabled={confirmPending}
                  >
                    <CloseIcon size={20} />
                  </button>
                </div>

                <dl className="receipt-grid">
                  <div>
                    <dt>Workshop</dt>
                    <dd>
                      <strong>{pendingBooking.quote.title}</strong>
                    </dd>
                  </div>
                  <div>
                    <dt>Mentor</dt>
                    <dd>{pendingBooking.mentorName}</dd>
                  </div>
                  <div>
                    <dt>Selected time</dt>
                    <dd>
                      {formatDateTimeRange(
                        pendingBooking.quote.startsAt,
                        pendingBooking.quote.endsAt
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt>Balance preview</dt>
                    <dd>
                      <span className="balance-preview-pill">
                        {creditLabel(
                          pendingBooking.quote.balanceAfter + pendingBooking.quote.cost
                        )}{' '}
                        → {creditLabel(pendingBooking.quote.balanceAfter)} after booking
                      </span>
                    </dd>
                  </div>
                </dl>

                {confirmError ? (
                  <div className="alert alert-error" role="alert">
                    {confirmError}
                  </div>
                ) : null}

                <div className="dialog-actions">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={closeConfirmModal}
                    disabled={confirmPending}
                    autoFocus
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={handleConfirmBooking}
                    disabled={confirmPending}
                  >
                    {confirmPending ? 'Confirming…' : 'Confirm booking'}
                  </button>
                </div>
              </>
            )}
          </div>
        ) : null}
      </ModalDialog>
    </section>
  );
}
