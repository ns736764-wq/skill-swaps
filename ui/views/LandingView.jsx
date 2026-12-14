import { useEffect, useMemo, useRef } from 'react';
import { CATEGORIES, ROLL_NUMBER, marketplace, offerDetail, wallet } from '../../src/index.js';
import { ROUTES } from '../hooks.js';
import { creditLabel, formatShortDayTime } from '../format.js';
import { generate, scan } from '../motion/ui-generation.js';
import { TiltCard } from '../components/TiltCard.jsx';
import {
  CalendarIcon,
  ClockIcon,
  LearnChevron,
  MarketplaceIcon,
  MentorIcon,
  SkillSwapLogo,
  StarIcon,
  WalletIcon,
} from '../components/Icons.jsx';

export function LandingView({ state, now, onNavigate }) {
  const heroTitleRef = useRef(null);
  const previewCardRef = useRef(null);
  const animatedRef = useRef(false);

  useEffect(() => {
    if (animatedRef.current) return;
    animatedRef.current = true;
    if (heroTitleRef.current) {
      generate(heroTitleRef.current, {
        variant: 'text',
        duration: 1350,
        fadeStagger: 35,
      });
    }
    if (previewCardRef.current) {
      scan(previewCardRef.current, {
        loop: false,
        sweeps: 1,
        duration: 1300,
        wire: 0.5,
        shimmerDots: 0.14,
        tags: false,
        brackets: 0.65,
      });
    }
  }, []);

  const allOffers = useMemo(
    () => marketplace(state, { sort: 'soonest' }, now),
    [state, now]
  );

  const membersById = useMemo(() => {
    const map = new Map();
    state.members.forEach((m) => map.set(m.id, m));
    return map;
  }, [state.members]);

  const featuredOffers = useMemo(() => {
    return allOffers
      .filter((o) => !o.fullyBooked && o.openCount > 0)
      .slice(0, 3)
      .map((offer) => {
        const detail = offerDetail(state, offer.id, now);
        const nextSlot =
          detail?.days.flatMap((d) => d.slots).find((s) => s.status === 'Available') || null;
        return { offer, nextSlot, mentor: membersById.get(offer.mentorId) };
      });
  }, [allOffers, state, now, membersById]);

  const categoryCounts = useMemo(() => {
    const counts = new Map();
    CATEGORIES.forEach((cat) => counts.set(cat, 0));
    allOffers.forEach((offer) => {
      counts.set(offer.category, (counts.get(offer.category) || 0) + 1);
    });
    return CATEGORIES.map((cat) => ({
      name: cat,
      count: counts.get(cat) || 0,
    })).filter((c) => c.count > 0);
  }, [allOffers]);

  const totalOpenSlots = useMemo(
    () => allOffers.reduce((sum, o) => sum + o.openCount, 0),
    [allOffers]
  );

  const currentWallet = wallet(state);
  const currentMember = membersById.get(state.meta.currentMemberId);

  return (
    <div className="landing-page">
      {/* Hero Section */}
      <section className="landing-hero" aria-labelledby="landing-hero-title">
        <div className="landing-hero-copy">
          <div className="landing-eyebrow-row">
            <span className="landing-eyebrow">
              <SkillSwapLogo size={18} />
              <span>Student-Run Workshop Directory</span>
            </span>
            <span className="landing-roll-pill">Roll {ROLL_NUMBER}</span>
          </div>

          <h1 id="landing-hero-title" ref={heroTitleRef} className="landing-title">
            Teach what you know. Learn what you love.
          </h1>

          <p className="landing-subtitle">
            SkillSwap is a peer-to-peer campus time-bank. Every credit equals 15 minutes of live mentoring—book hands-on workshops, host your own sessions, and track every credit in a transparent ledger.
          </p>

          <div className="landing-cta-row">
            <button
              type="button"
              className="btn btn-primary landing-cta-primary t-learn"
              onClick={() => onNavigate('marketplace')}
            >
              <MarketplaceIcon size={17} />
              <span>Explore {allOffers.length} workshops</span>
              <LearnChevron size={16} />
            </button>
            <button
              type="button"
              className="btn btn-secondary landing-cta-secondary t-learn"
              onClick={() => onNavigate('mentor')}
            >
              <MentorIcon size={17} />
              <span>Host a workshop</span>
              <LearnChevron size={16} />
            </button>
          </div>

          <div className="landing-trust-strip" aria-label="Live platform metrics">
            <div className="landing-stat" style={{ '--stagger': 0 }}>
              <span className="landing-stat-value">{allOffers.length}</span>
              <span className="landing-stat-label">Active workshops</span>
            </div>
            <div className="landing-stat" style={{ '--stagger': 1 }}>
              <span className="landing-stat-value">{totalOpenSlots}</span>
              <span className="landing-stat-label">Open time slots</span>
            </div>
            <div className="landing-stat" style={{ '--stagger': 2 }}>
              <span className="landing-stat-value">{state.members.length}</span>
              <span className="landing-stat-label">Campus mentors</span>
            </div>
            <div className="landing-stat" style={{ '--stagger': 3 }}>
              <span className="landing-stat-value">1 cr = 15m</span>
              <span className="landing-stat-label">Fair time-bank rate</span>
            </div>
          </div>
        </div>

        <aside ref={previewCardRef} aria-label="Live workshop preview">
          <TiltCard className="landing-preview-card" maxTilt={6}>
          <div className="landing-preview-head">
            <div className="landing-preview-brand">
              <SkillSwapLogo size={30} />
              <div>
                <div className="landing-preview-title">
                  <span>Live Campus Feed</span>
                  <span className="landing-live-dot" aria-hidden="true" />
                </div>
                <div className="landing-preview-sub">
                  Signed in as <strong>{currentMember?.name}</strong> ·{' '}
                  {creditLabel(currentWallet.balance)} available
                </div>
              </div>
            </div>
            <a href={ROUTES.wallet} className="landing-preview-link">
              Wallet
            </a>
          </div>

          <div className="landing-preview-list">
            {featuredOffers.map(({ offer, nextSlot, mentor }, idx) => (
              <a
                key={offer.id}
                href={`${ROUTES.marketplace}?offer=${encodeURIComponent(offer.id)}`}
                className="landing-preview-item t-learn"
                style={{ '--stagger': idx }}
              >
                <div className="landing-preview-item-top">
                  <div className="landing-preview-item-title-wrap">
                    <span className="landing-preview-item-title">{offer.title}</span>
                    <span className={`badge badge-cat-${offer.category.toLowerCase()}`}>
                      {offer.category}
                    </span>
                  </div>
                  <span className="landing-preview-cost-wrap">
                    <span className="landing-preview-cost">{creditLabel(offer.cost)}</span>
                    <LearnChevron size={14} />
                  </span>
                </div>
                <div className="landing-preview-item-meta">
                  <span className="landing-preview-mentor">
                    <span
                      className="member-dot"
                      style={{ backgroundColor: mentor?.accent || '#0f5c57' }}
                      aria-hidden="true"
                    />
                    <span>{offer.mentorName}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="landing-preview-time">
                    <ClockIcon size={13} />
                    <span>{nextSlot ? formatShortDayTime(nextSlot.startsAt) : 'Schedule'}</span>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{offer.durationMin}m</span>
                </div>
              </a>
            ))}
          </div>

          <div className="landing-preview-foot">
            <a href={ROUTES.marketplace} className="btn btn-primary btn-block t-learn">
              <span>Browse full directory</span>
              <LearnChevron size={15} />
            </a>
          </div>
          </TiltCard>
        </aside>
      </section>

      {/* How It Works */}
      <section className="landing-section" aria-labelledby="how-it-works-heading">
        <div className="landing-section-head">
          <span className="landing-kicker">How it works</span>
          <h2 id="how-it-works-heading" className="landing-section-title">
            Built for fair, transparent peer learning
          </h2>
        </div>

        <div className="landing-steps-grid">
          <article className="landing-step-card" style={{ '--stagger': 0 }}>
            <span className="landing-step-num">01</span>
            <h3 className="landing-step-title">Pick a workshop & slot</h3>
            <p className="landing-step-desc">
              Filter {allOffers.length} student-led sessions by topic, level, or earliest opening. See your exact credit balance preview before confirming.
            </p>
          </article>

          <article className="landing-step-card" style={{ '--stagger': 1 }}>
            <span className="landing-step-num">02</span>
            <h3 className="landing-step-title">Protected by fair refunds</h3>
            <p className="landing-step-desc">
              Plans change? Cancel at least 2 hours before start for a 100% credit refund, or within 2 hours for an automatic 50% refund.
            </p>
          </article>

          <article className="landing-step-card" style={{ '--stagger': 2 }}>
            <span className="landing-step-num">03</span>
            <h3 className="landing-step-title">Teach & earn credits</h3>
            <p className="landing-step-desc">
              Publish your own 30–60 minute workshop from Mentor Desk, confirm attendance, and receive credits directly in your Wallet.
            </p>
          </article>
        </div>
      </section>

      {/* Explore Categories */}
      <section className="landing-section" aria-labelledby="categories-heading">
        <div className="landing-section-head">
          <span className="landing-kicker">Browse by subject</span>
          <h2 id="categories-heading" className="landing-section-title">
            Workshops across {categoryCounts.length} campus disciplines
          </h2>
        </div>

        <div className="landing-cat-grid">
          {categoryCounts.map((cat, idx) => (
            <a
              key={cat.name}
              href={ROUTES.marketplace}
              className="landing-cat-card"
              style={{ '--stagger': idx }}
            >
              <span className={`badge badge-cat-${cat.name.toLowerCase()}`}>{cat.name}</span>
              <span className="landing-cat-count">
                {cat.count} {cat.count === 1 ? 'workshop' : 'workshops'}
              </span>
            </a>
          ))}
        </div>
      </section>

      {/* Featured Workshops */}
      <section className="landing-section" aria-labelledby="featured-heading">
        <div className="landing-section-head landing-section-head-split">
          <div>
            <span className="landing-kicker">Open right now</span>
            <h2 id="featured-heading" className="landing-section-title">
              Upcoming sessions with open seats
            </h2>
          </div>
          <a href={ROUTES.marketplace} className="btn btn-secondary t-learn">
            <span>View all {allOffers.length}</span>
            <LearnChevron size={15} />
          </a>
        </div>

        <div className="landing-featured-grid">
          {featuredOffers.map(({ offer, nextSlot, mentor }, idx) => (
            <article
              key={offer.id}
              className="landing-featured-card"
              style={{ '--stagger': idx }}
            >
              <div className="offer-title-row">
                <h3 className="offer-title">{offer.title}</h3>
                <span className={`badge badge-cat-${offer.category.toLowerCase()}`}>
                  {offer.category}
                </span>
              </div>
              <div className="offer-mentor-line">
                <span
                  className="member-dot"
                  style={{ backgroundColor: mentor?.accent || '#0f5c57' }}
                  aria-hidden="true"
                />
                <span>{offer.mentorName}</span>
              </div>
              <div className="offer-primary-row">
                <span className="offer-next-opening">
                  <ClockIcon size={15} />
                  <span>
                    {nextSlot ? `Next: ${formatShortDayTime(nextSlot.startsAt)}` : 'Open slots'}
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
                <span className="offer-rating-inline">
                  <StarIcon size={14} filled={offer.ratingCount > 0} />
                  <span>{offer.ratingLabel}</span>
                </span>
                <span aria-hidden="true">·</span>
                <span>{offer.openCount} openings</span>
              </div>
              <div className="offer-card-footer">
                {offer.own ? (
                  <button type="button" className="btn btn-secondary btn-block" disabled>
                    Your workshop
                  </button>
                ) : (
                  <a
                    href={`${ROUTES.marketplace}?offer=${encodeURIComponent(offer.id)}`}
                    className="btn btn-primary btn-block t-learn"
                  >
                    <span>Book this session</span>
                    <LearnChevron size={15} />
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* Bottom CTA Banner */}
      <section className="landing-cta-banner" aria-label="Get started">
        <div className="landing-cta-banner-copy">
          <div className="landing-cta-banner-brand">
            <SkillSwapLogo size={36} />
            <div>
              <h2 className="landing-cta-banner-title">Ready to swap a skill?</h2>
              <p className="landing-cta-banner-sub">
                Jump into the directory, check your credit balance, or manage your upcoming sessions.
              </p>
            </div>
          </div>
          <div className="landing-cta-banner-actions">
            <a href={ROUTES.marketplace} className="btn btn-primary t-learn">
              <MarketplaceIcon size={16} />
              <span>Open Marketplace</span>
              <LearnChevron size={15} />
            </a>
            <a href={ROUTES.wallet} className="btn btn-secondary">
              <WalletIcon size={16} />
              <span>Wallet</span>
            </a>
            <a href={ROUTES.sessions} className="btn btn-secondary">
              <CalendarIcon size={16} />
              <span>My Sessions</span>
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
