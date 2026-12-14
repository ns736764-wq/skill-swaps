import { useEffect, useRef } from 'react';
import { creditAudit, wallet } from '../../src/index.js';
import { ROUTES } from '../hooks.js';
import { generate } from '../motion/ui-generation.js';
import { TiltCard } from '../components/TiltCard.jsx';
import {
  creditLabel,
  formatSignedCredits,
  formatTimestamp,
} from '../format.js';

const TYPE_LABELS = {
  BOOKING: 'Spent (Booking)',
  REFUND: 'Refunded',
  EARNING: 'Earned (Teaching)',
};

export function WalletView({ state }) {
  const titleRef = useRef(null);
  const animatedRef = useRef(false);

  useEffect(() => {
    if (animatedRef.current || !titleRef.current) return;
    animatedRef.current = true;
    generate(titleRef.current, { variant: 'text', duration: 950, fadeStagger: 30 });
  }, []);

  const w = wallet(state);
  const audit = creditAudit(state);
  const currentMemberId = state.meta.currentMemberId;
  const currentMember = state.members.find((m) => m.id === currentMemberId);

  const creditsEarned = w.entries
    .filter((e) => e.type === 'EARNING')
    .reduce((sum, e) => sum + e.amount, 0);

  const creditsSpent = w.entries
    .filter((e) => e.type === 'BOOKING')
    .reduce((sum, e) => sum + Math.abs(e.amount), 0);

  const creditsOnHold = state.bookings
    .filter((b) => b.learnerId === currentMemberId && b.status === 'Booked')
    .reduce((sum, b) => sum + b.costSnapshot, 0);

  const creditsBurned = state.bookings
    .filter((b) => b.learnerId === currentMemberId && b.status === 'Cancelled')
    .reduce((sum, b) => sum + Math.max(0, b.costSnapshot - b.refundAmount), 0);

  const issuedDenom = audit.issued || 1;
  const walletsPct = (audit.wallets / issuedDenom) * 100;
  const escrowPct = (audit.escrow / issuedDenom) * 100;
  const burnedPct = (audit.forfeited / issuedDenom) * 100;

  return (
    <section className="page-section" aria-labelledby="wallet-heading">
      <div className="page-header">
        <div>
          <h1 id="wallet-heading" ref={titleRef} tabIndex={-1} className="page-title">
            Wallet
          </h1>
          <p className="page-subtitle">
            Credit summary and recent activity for <strong>{currentMember?.name}</strong>.
          </p>
        </div>
      </div>

      <TiltCard className="wallet-lead-card" maxTilt={5}>
        <div className="wallet-balance-hero">
          <span className="stat-label">Total credits</span>
          <strong className="wallet-balance-number">{creditLabel(w.balance)}</strong>
          <span className={`stat-badge ${w.reconciled ? 'is-ok' : 'is-bad'}`}>
            {w.reconciled ? 'Balance verified' : 'Balance mismatch'}
          </span>
        </div>

        <div className="wallet-mini-stats">
          <div>
            <span className="stat-label">Credits earned</span>
            <strong className="amount-pos">+{creditsEarned}</strong>
          </div>
          <div>
            <span className="stat-label">Credits spent</span>
            <strong>{creditsSpent}</strong>
          </div>
          <div>
            <span className="stat-label">On hold (booked)</span>
            <strong>{creditsOnHold}</strong>
          </div>
          <div>
            <span className="stat-label">Credits burned</span>
            <strong className={creditsBurned > 0 ? 'amount-neg' : ''}>
              {creditsBurned}
            </strong>
          </div>
        </div>
      </TiltCard>

      <section className="panel" aria-labelledby="ledger-heading">
        <div className="panel-header">
          <h2 id="ledger-heading" className="panel-title">
            Credit Activity
          </h2>
          <span className="panel-meta">
            {w.entries.length} {w.entries.length === 1 ? 'transaction' : 'transactions'} (newest first)
          </span>
        </div>

        {w.entries.length === 0 ? (
          <div className="empty-state-card">
            <h3>No credit activity yet</h3>
            <p>Book a workshop to spend credits or complete a session you teach to earn credits.</p>
            <a href={ROUTES.marketplace} className="btn btn-primary">
              Browse marketplace
            </a>
          </div>
        ) : (
          <>
            <ul className="ledger-mobile-list" aria-label="Credit activity">
              {w.entries.map((entry) => (
                <li key={entry.id} className="ledger-mobile-row">
                  <div className="ledger-mobile-top">
                    <div>
                      <div className="ledger-mobile-title">{entry.titleSnapshot}</div>
                      <div className="ledger-mobile-bottom">
                        <span>{formatTimestamp(entry.createdAt)}</span>
                        <span className={`ledger-type type-${entry.type.toLowerCase()}`}>
                          {TYPE_LABELS[entry.type] || entry.type}
                        </span>
                      </div>
                    </div>
                    <div
                      className={`num-cell ${
                        entry.amount > 0
                          ? 'amount-pos'
                          : entry.amount < 0
                          ? 'amount-neg'
                          : 'amount-zero'
                      }`}
                    >
                      {formatSignedCredits(entry.amount)}
                    </div>
                  </div>
                  <div className="ledger-mobile-bottom">
                    <code className="mono-id">{entry.bookingId}</code>
                    <span>
                      Total after: <strong>{creditLabel(entry.runningBalance)}</strong>
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="ledger-desktop-wrap">
              <table className="data-table">
                <caption className="visually-hidden">
                  Credit activity newest first
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Activity</th>
                    <th scope="col">Credits</th>
                    <th scope="col">Workshop</th>
                    <th scope="col">Booking ID</th>
                    <th scope="col">Balance after</th>
                  </tr>
                </thead>
                <tbody>
                  {w.entries.map((entry) => (
                    <tr key={entry.id}>
                      <td>{formatTimestamp(entry.createdAt)}</td>
                      <td>
                        <span className={`ledger-type type-${entry.type.toLowerCase()}`}>
                          {TYPE_LABELS[entry.type] || entry.type}
                        </span>
                      </td>
                      <td
                        className={`num-cell ${
                          entry.amount > 0
                            ? 'amount-pos'
                            : entry.amount < 0
                            ? 'amount-neg'
                            : 'amount-zero'
                        }`}
                      >
                        {formatSignedCredits(entry.amount)}
                      </td>
                      <td>{entry.titleSnapshot}</td>
                      <td>
                        <code className="mono-id">{entry.bookingId}</code>
                      </td>
                      <td className="num-cell">
                        <strong>{entry.runningBalance}</strong>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>

      <details className="panel audit-disclosure">
        <summary className="audit-summary">
          <span>
            Platform Credit Check · {audit.total} of {audit.issued} total credits accounted for
          </span>
          <span className={`status-pill ${audit.reconciled ? 'status-available' : 'status-error'}`}>
            {audit.reconciled ? 'Verified' : 'Mismatch'}
          </span>
        </summary>

        <div className="audit-body">
          <p className="audit-formula">
            In member wallets (<strong>{audit.wallets}</strong>) + Held in bookings (
            <strong>{audit.escrow}</strong>) + Credits burned (<strong>{audit.forfeited}</strong>) ={' '}
            <strong>{audit.total}</strong> of <strong>{audit.issued}</strong> total credits
          </p>

          <div
            className="audit-bar-track"
            role="img"
            aria-label={`Platform credit breakdown: ${audit.wallets} in member wallets, ${audit.escrow} held in bookings, ${audit.forfeited} burned out of ${audit.issued} total credits`}
          >
            <div className="audit-bar-seg audit-seg-wallets" style={{ width: `${walletsPct}%` }} />
            <div className="audit-bar-seg audit-seg-escrow" style={{ width: `${escrowPct}%` }} />
            <div className="audit-bar-seg audit-seg-forfeited" style={{ width: `${burnedPct}%` }} />
          </div>

          <div className="audit-breakdown">
            <div>
              <span>
                <span className="audit-legend-dot audit-seg-wallets" aria-hidden="true" />
                In member wallets
              </span>
              <strong>{audit.wallets}</strong>
            </div>
            <div>
              <span>
                <span className="audit-legend-dot audit-seg-escrow" aria-hidden="true" />
                Held in bookings
              </span>
              <strong>{audit.escrow}</strong>
            </div>
            <div>
              <span>
                <span className="audit-legend-dot audit-seg-forfeited" aria-hidden="true" />
                Credits burned
              </span>
              <strong>{audit.forfeited}</strong>
            </div>
            <div>
              <span>Total credits issued</span>
              <strong>{audit.issued}</strong>
            </div>
          </div>
        </div>
      </details>
    </section>
  );
}
