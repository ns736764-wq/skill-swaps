import { creditAudit, wallet } from '../../src/index.js';
import { ROUTES } from '../hooks.js';
import {
  creditLabel,
  formatSignedCredits,
  formatTimestamp,
} from '../format.js';

const TYPE_LABELS = {
  BOOKING: 'Booking',
  REFUND: 'Refund',
  EARNING: 'Earning',
};

export function WalletView({ state }) {
  const w = wallet(state);
  const audit = creditAudit(state);
  const currentMember = state.members.find((m) => m.id === state.meta.currentMemberId);
  const issuedDenom = audit.issued || 1;
  const walletsPct = (audit.wallets / issuedDenom) * 100;
  const escrowPct = (audit.escrow / issuedDenom) * 100;
  const forfeitedPct = (audit.forfeited / issuedDenom) * 100;

  return (
    <section className="page-section" aria-labelledby="wallet-heading">
      <div className="page-header">
        <div>
          <h1 id="wallet-heading" tabIndex={-1} className="page-title">
            Wallet
          </h1>
          <p className="page-subtitle">
            Time-credit balance and recent transactions for <strong>{currentMember?.name}</strong>.
          </p>
        </div>
      </div>

      <div className="wallet-lead-card">
        <div className="wallet-balance-hero">
          <span className="stat-label">Available balance</span>
          <strong className="wallet-balance-number">{creditLabel(w.balance)}</strong>
        </div>

        <div className="wallet-mini-stats">
          <div>
            <span className="stat-label">Starting credits</span>
            <strong>{w.startingCredits}</strong>
          </div>
          <div>
            <span className="stat-label">Ledger sum</span>
            <strong>{formatSignedCredits(w.ledgerSum)}</strong>
          </div>
          <div>
            <span className="stat-label">Reconciliation</span>
            <strong className={`stat-badge ${w.reconciled ? 'is-ok' : 'is-bad'}`}>
              {w.reconciled ? 'Reconciled' : 'Mismatch'} ({w.startingCredits}{' '}
              {w.ledgerSum >= 0 ? `+ ${w.ledgerSum}` : `− ${Math.abs(w.ledgerSum)}`} ={' '}
              {w.balance})
            </strong>
          </div>
        </div>
      </div>

      <section className="panel" aria-labelledby="ledger-heading">
        <div className="panel-header">
          <h2 id="ledger-heading" className="panel-title">
            Recent Transactions
          </h2>
          <span className="panel-meta">{w.entries.length} entries (newest first)</span>
        </div>

        {w.entries.length === 0 ? (
          <div className="empty-state-card">
            <h3>No transactions yet</h3>
            <p>Book a workshop in the directory or complete a mentoring session to see entries.</p>
            <a href={ROUTES.marketplace} className="btn btn-primary">
              Browse marketplace
            </a>
          </div>
        ) : (
          <>
            <ul className="ledger-mobile-list" aria-label="Recent transactions">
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
                      Balance: <strong>{creditLabel(entry.runningBalance)}</strong>
                    </span>
                  </div>
                </li>
              ))}
            </ul>

            <div className="ledger-desktop-wrap">
              <table className="data-table">
                <caption className="visually-hidden">
                  Credit ledger entries newest first
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Timestamp</th>
                    <th scope="col">Type</th>
                    <th scope="col">Amount</th>
                    <th scope="col">Workshop</th>
                    <th scope="col">Booking ID</th>
                    <th scope="col">Running balance</th>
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
            System Credit Audit · Wallets + Escrow + Forfeited = {audit.total} /{' '}
            {audit.issued}
          </span>
          <span className={`status-pill ${audit.reconciled ? 'status-available' : 'status-error'}`}>
            {audit.reconciled ? 'Reconciled' : 'Mismatch'}
          </span>
        </summary>

        <div className="audit-body">
          <p className="audit-formula">
            Wallets (<strong>{audit.wallets}</strong>) + Escrow (<strong>{audit.escrow}</strong>) +
            Forfeited (<strong>{audit.forfeited}</strong>) ={' '}
            <strong>{audit.total}</strong> / Issued (<strong>{audit.issued}</strong>)
          </p>

          <div
            className="audit-bar-track"
            role="img"
            aria-label={`Credit distribution: ${audit.wallets} in wallets, ${audit.escrow} in escrow, ${audit.forfeited} forfeited out of ${audit.issued} issued`}
          >
            <div className="audit-bar-seg audit-seg-wallets" style={{ width: `${walletsPct}%` }} />
            <div className="audit-bar-seg audit-seg-escrow" style={{ width: `${escrowPct}%` }} />
            <div className="audit-bar-seg audit-seg-forfeited" style={{ width: `${forfeitedPct}%` }} />
          </div>

          <div className="audit-breakdown">
            <div>
              <span>
                <span className="audit-legend-dot audit-seg-wallets" aria-hidden="true" />
                Member wallets
              </span>
              <strong>{audit.wallets}</strong>
            </div>
            <div>
              <span>
                <span className="audit-legend-dot audit-seg-escrow" aria-hidden="true" />
                In escrow (Booked)
              </span>
              <strong>{audit.escrow}</strong>
            </div>
            <div>
              <span>
                <span className="audit-legend-dot audit-seg-forfeited" aria-hidden="true" />
                Forfeited (Late cancels)
              </span>
              <strong>{audit.forfeited}</strong>
            </div>
            <div>
              <span>Total issued</span>
              <strong>{audit.issued}</strong>
            </div>
          </div>
        </div>
      </details>
    </section>
  );
}
