import { useEffect, useRef, useState } from 'react';
import { ROLL_NUMBER } from '../../src/index.js';
import { ROUTES } from '../hooks.js';
import { creditLabel } from '../format.js';
import {
  CalendarIcon,
  MarketplaceIcon,
  MentorIcon,
  MoonIcon,
  MoreIcon,
  ResetIcon,
  SunIcon,
  SwapIcon,
  WalletIcon,
} from './Icons.jsx';

const NAV_ITEMS = [
  { key: 'marketplace', label: 'Marketplace', href: ROUTES.marketplace, Icon: MarketplaceIcon },
  { key: 'wallet', label: 'Wallet', href: ROUTES.wallet, Icon: WalletIcon },
  { key: 'sessions', label: 'My Sessions', href: ROUTES.sessions, Icon: CalendarIcon },
  { key: 'mentor', label: 'Mentor Desk', href: ROUTES.mentor, Icon: MentorIcon },
];

export function Header({
  route,
  members,
  currentMemberId,
  balance,
  store,
  theme,
  onToggleTheme,
  onOpenReset,
  onFeedback,
}) {
  const [switching, setSwitching] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuWrapRef = useRef(null);
  const menuBtnRef = useRef(null);
  const currentMember = members.find((m) => m.id === currentMemberId);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) {
        setMenuOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMenuOpen(false);
        menuBtnRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [menuOpen]);

  async function handleMemberChange(e) {
    const id = e.target.value;
    const actor = store.context();
    setSwitching(true);
    try {
      const res = await store.dispatch('switchMember', { id }, actor);
      if (!res.ok) {
        onFeedback({ type: 'error', text: res.error });
      } else {
        const nextMember = members.find((m) => m.id === id);
        onFeedback({ type: 'info', text: `Acting as ${nextMember?.name || id}.` });
      }
    } finally {
      setSwitching(false);
    }
  }

  function handleSkipToMain(e) {
    e.preventDefault();
    const main = document.getElementById('main-content');
    if (main) {
      main.focus();
      main.scrollIntoView({ behavior: 'smooth' });
    }
  }

  const themeActionLabel = theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme';

  return (
    <header className="site-header">
      <a
        href="#main-content"
        className="skip-link visually-hidden"
        onClick={handleSkipToMain}
      >
        Skip to content
      </a>

      <div className="header-inner">
        <div className="header-brand-row">
          <a href={ROUTES.marketplace} className="brand-link">
            <span className="brand-mark" aria-hidden="true">
              <SwapIcon size={17} />
            </span>
            <span className="brand-name">SkillSwap</span>
          </a>
          <span className="roll-badge" aria-label={`Roll number ${ROLL_NUMBER}`}>
            {ROLL_NUMBER}
          </span>
        </div>

        <nav className="desktop-nav" aria-label="Primary">
          <ul className="nav-list">
            {NAV_ITEMS.map(({ key, label, href, Icon }) => {
              const active = route === key;
              return (
                <li key={key}>
                  <a
                    href={href}
                    className={`nav-link${active ? ' is-active' : ''}`}
                    aria-current={active ? 'page' : undefined}
                  >
                    <Icon size={17} />
                    <span>{label}</span>
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="header-switcher-group">
          <div className="member-switcher">
            <label htmlFor="acting-as-select" className="member-label">
              Acting as
            </label>
            <div className="member-select-wrap">
              <span
                className="member-dot"
                style={{ backgroundColor: currentMember?.accent || '#0f5c57' }}
                aria-hidden="true"
              />
              <select
                id="acting-as-select"
                name="memberId"
                className="member-select"
                value={currentMemberId}
                disabled={switching}
                onChange={handleMemberChange}
              >
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <a
            href={ROUTES.wallet}
            className="wallet-chip"
            aria-label={`Wallet balance: ${creditLabel(balance)}`}
          >
            <WalletIcon size={16} />
            <span className="wallet-chip-value">{balance}</span>
            <span className="wallet-chip-unit">cr</span>
          </a>
        </div>

        <div className="header-quick-actions">
          <div className="desktop-only-actions">
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={onToggleTheme}
              aria-label={themeActionLabel}
            >
              {theme === 'dark' ? <SunIcon size={17} /> : <MoonIcon size={17} />}
            </button>

            <button
              type="button"
              className="btn btn-secondary reset-btn"
              onClick={onOpenReset}
            >
              <ResetIcon size={15} />
              <span>Reset demo</span>
            </button>
          </div>

          <div className="mobile-menu-wrap" ref={menuWrapRef}>
            <button
              ref={menuBtnRef}
              type="button"
              className="btn btn-secondary btn-icon"
              aria-label="More options"
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls="header-more-menu"
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <MoreIcon size={18} />
            </button>

            {menuOpen ? (
              <div id="header-more-menu" className="mobile-menu-popover" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-ghost mobile-menu-item"
                  onClick={() => {
                    onToggleTheme();
                    setMenuOpen(false);
                  }}
                >
                  {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
                  <span>{themeActionLabel}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  className="btn btn-ghost mobile-menu-item"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenReset();
                  }}
                >
                  <ResetIcon size={16} />
                  <span>Reset demo</span>
                </button>
              </div>
            ) : null}
          </div>
        </div>
      </div>
      <div className="scroll-progress-bar" aria-hidden="true" />
    </header>
  );
}
