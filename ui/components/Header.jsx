import { useEffect, useRef, useState } from 'react';
import { ROLL_NUMBER } from '../../src/index.js';
import { ROUTES } from '../hooks.js';
import { creditLabel } from '../format.js';
import { CustomSelect } from './CustomSelect.jsx';
import { SlidingTabs } from './SlidingTabs.jsx';
import {
  CalendarIcon,
  MarketplaceIcon,
  MentorIcon,
  MoonIcon,
  MoreIcon,
  ResetIcon,
  SkillSwapLogo,
  SunIcon,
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
  const [menuClosing, setMenuClosing] = useState(false);
  const menuWrapRef = useRef(null);
  const menuBtnRef = useRef(null);
  const closeTimerRef = useRef(null);

  function openMobileMenu() {
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setMenuClosing(false);
    setMenuOpen(true);
  }

  function closeMobileMenu(returnFocus = false) {
    if (!menuOpen) return;
    setMenuOpen(false);
    setMenuClosing(true);
    const closeMs =
      parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue('--dropdown-close-dur')
      ) || 150;
    if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    closeTimerRef.current = window.setTimeout(() => {
      setMenuClosing(false);
      closeTimerRef.current = null;
    }, closeMs);
    if (returnFocus) menuBtnRef.current?.focus();
  }

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!menuOpen) return;
    const onPointerDown = (e) => {
      if (menuWrapRef.current && !menuWrapRef.current.contains(e.target)) {
        closeMobileMenu(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        closeMobileMenu(true);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  });

  async function handleMemberChange(id) {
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
  const memberOptions = members.map((m) => ({
    value: m.id,
    label: m.name,
    accent: m.accent,
  }));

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
          <a href={ROUTES.home} className="brand-link" aria-label="SkillSwap Home">
            <span className="brand-mark" aria-hidden="true">
              <SkillSwapLogo size={30} />
            </span>
            <span className="brand-name">SkillSwap</span>
          </a>
          <span className="roll-badge" aria-label={`Roll number ${ROLL_NUMBER}`}>
            {ROLL_NUMBER}
          </span>
        </div>

        <nav className="desktop-nav" aria-label="Primary">
          <SlidingTabs
            items={NAV_ITEMS}
            activeKey={route}
            asLinks
            ariaLabel="Primary navigation"
          />
        </nav>

        <div className="header-switcher-group">
          <div className="member-switcher">
            <label htmlFor="acting-as-select" className="member-label">
              Acting as
            </label>
            <CustomSelect
              id="acting-as-select"
              value={currentMemberId}
              options={memberOptions}
              onChange={handleMemberChange}
              disabled={switching}
              variant="pill"
              origin="top-right"
              className="member-custom-select"
            />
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
              <span className="t-icon-swap" data-state={theme === 'dark' ? 'a' : 'b'}>
                <span className="t-icon" data-icon="a">
                  <SunIcon size={17} />
                </span>
                <span className="t-icon" data-icon="b">
                  <MoonIcon size={17} />
                </span>
              </span>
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
              onClick={() => (menuOpen ? closeMobileMenu(false) : openMobileMenu())}
            >
              <MoreIcon size={18} />
            </button>

            <div
              id="header-more-menu"
              className={`mobile-menu-popover t-dropdown${menuOpen ? ' is-open' : ''}${
                menuClosing ? ' is-closing' : ''
              }`}
              data-origin="top-right"
              role="menu"
              aria-hidden={!menuOpen}
            >
              <button
                type="button"
                role="menuitem"
                className="btn btn-ghost mobile-menu-item"
                tabIndex={menuOpen ? 0 : -1}
                onClick={() => {
                  onToggleTheme();
                  closeMobileMenu(false);
                }}
              >
                {theme === 'dark' ? <SunIcon size={16} /> : <MoonIcon size={16} />}
                <span>{themeActionLabel}</span>
              </button>
              <button
                type="button"
                role="menuitem"
                className="btn btn-ghost mobile-menu-item"
                tabIndex={menuOpen ? 0 : -1}
                onClick={() => {
                  closeMobileMenu(false);
                  onOpenReset();
                }}
              >
                <ResetIcon size={16} />
                <span>Reset demo</span>
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="scroll-progress-bar" aria-hidden="true" />
    </header>
  );
}
