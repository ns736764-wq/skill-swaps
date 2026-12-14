import { useCallback, useEffect, useRef, useState } from 'react';
import { wallet } from '../src/index.js';
import { useHashRoute, useNow, useSkillSwapState } from './hooks.js';
import { scan } from './motion/ui-generation.js';
import { Header } from './components/Header.jsx';
import { MobileNav } from './components/MobileNav.jsx';
import { ModalDialog } from './components/ModalDialog.jsx';
import { CloseIcon } from './components/Icons.jsx';
import { LandingView } from './views/LandingView.jsx';
import { MarketplaceView } from './views/MarketplaceView.jsx';
import { WalletView } from './views/WalletView.jsx';
import { SessionsView } from './views/SessionsView.jsx';
import { MentorDeskView } from './views/MentorDeskView.jsx';

const ROUTE_ORDER = ['home', 'marketplace', 'wallet', 'sessions', 'mentor'];

export function App({ store, initialTheme = 'light', themeKey = 'skillswap.theme' }) {
  const state = useSkillSwapState(store);
  const now = useNow(15_000);
  const { route, offerParam, navigate } = useHashRoute();

  const [theme, setTheme] = useState(initialTheme);
  const [resetDialog, setResetDialog] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const prevRouteRef = useRef(route);
  const [routeDirection, setRouteDirection] = useState('initial');
  const stageRef = useRef(null);

  useEffect(() => {
    if (prevRouteRef.current === route) return;
    const prevIdx = ROUTE_ORDER.indexOf(prevRouteRef.current);
    const nextIdx = ROUTE_ORDER.indexOf(route);
    prevRouteRef.current = route;
    setRouteDirection(nextIdx >= prevIdx ? 'forward' : 'backward');
  }, [route]);

  useEffect(() => {
    if (routeDirection === 'initial' || !stageRef.current) return;
    const run = scan(stageRef.current, {
      loop: false,
      sweeps: 1,
      duration: 900,
      wire: 0.42,
      shimmerDots: 0.12,
      tags: false,
      brackets: 0.6,
    });
    return () => {
      run?.cancel?.();
    };
  }, [route, routeDirection]);

  const identityRef = useRef({
    memberId: state.meta.currentMemberId,
    generation: state.meta.generation,
  });

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(themeKey, theme);
    } catch {
      // Ignore storage errors for theme preference
    }
  }, [theme, themeKey]);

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
      setResetDialog(null);
    }
  }, [state.meta.currentMemberId, state.meta.generation]);

  const handleFeedback = useCallback((next) => {
    setFeedback(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const currentWallet = wallet(state);
  const currentMember = state.members.find((m) => m.id === state.meta.currentMemberId);

  function openResetDialog() {
    setResetDialog({
      actor: store.context(),
      error: null,
      pending: false,
    });
  }

  function closeResetDialog() {
    if (resetDialog?.pending) return;
    setResetDialog(null);
  }

  async function handleConfirmReset() {
    if (!resetDialog || resetDialog.pending) return;
    setResetDialog((prev) => (prev ? { ...prev, pending: true, error: null } : null));
    const res = await store.dispatch('resetDemo', {}, resetDialog.actor);
    if (!res.ok) {
      setResetDialog((prev) =>
        prev ? { ...prev, pending: false, error: res.error } : null
      );
      return;
    }
    setResetDialog(null);
    setFeedback({ type: 'info', text: 'Demo reset to fresh initial data.' });
  }

  return (
    <div
      className="app-shell"
      style={{ '--member-accent': currentMember?.accent || '#f5484e' }}
    >
      <div className="tb-aura" aria-hidden="true">
        <div className="tb-aura-a" />
        <div className="tb-aura-b" />
        <div className="tb-aura-wash" />
      </div>
      <Header
        route={route}
        members={state.members}
        currentMemberId={state.meta.currentMemberId}
        balance={currentWallet.balance}
        store={store}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenReset={openResetDialog}
        onFeedback={handleFeedback}
      />

      <main id="main-content" tabIndex={-1} className="app-main">
        {store.warning ? (
          <div className="banner banner-warning" role="status">
            <strong>Local mode:</strong> {store.warning}
          </div>
        ) : null}

        {feedback ? (
          <div
            className={`banner banner-${feedback.type || 'info'}`}
            role={feedback.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
          >
            <span>{feedback.text}</span>
            <button
              type="button"
              className="btn btn-icon banner-close"
              onClick={() => setFeedback(null)}
              aria-label="Dismiss notification"
            >
              <CloseIcon size={16} />
            </button>
          </div>
        ) : null}

        <div key={route} ref={stageRef} className="route-stage" data-dir={routeDirection}>
          {route === 'home' ? (
            <LandingView state={state} now={now} onNavigate={navigate} />
          ) : null}
          {route === 'marketplace' ? (
            <MarketplaceView
              state={state}
              store={store}
              now={now}
              offerParam={offerParam}
              onNavigate={navigate}
            />
          ) : null}
          {route === 'wallet' ? <WalletView state={state} /> : null}
          {route === 'sessions' ? (
            <SessionsView
              state={state}
              store={store}
              now={now}
              onFeedback={handleFeedback}
            />
          ) : null}
          {route === 'mentor' ? (
            <MentorDeskView
              key={`${state.meta.generation}:${state.meta.currentMemberId}`}
              state={state}
              store={store}
              now={now}
              onFeedback={handleFeedback}
            />
          ) : null}
        </div>
      </main>

      <MobileNav route={route} />

      <ModalDialog
        open={Boolean(resetDialog)}
        onClose={closeResetDialog}
        labelledBy="reset-dialog-title"
      >
        {resetDialog ? (
          <div className="dialog-content">
            <div className="dialog-header">
              <div>
                <h1 id="reset-dialog-title" className="dialog-title">
                  Reset demo?
                </h1>
                <p className="dialog-subtitle">
                  This restores all {state.members.length} members, {state.offers.length} offers, bookings, and credit ledgers to the initial sample state.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-icon"
                onClick={closeResetDialog}
                aria-label="Close reset confirmation"
                disabled={resetDialog.pending}
              >
                <CloseIcon size={20} />
              </button>
            </div>

            {resetDialog.error ? (
              <div className="alert alert-error" role="alert">
                {resetDialog.error}
              </div>
            ) : null}

            <div className="dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={closeResetDialog}
                disabled={resetDialog.pending}
                autoFocus
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleConfirmReset}
                disabled={resetDialog.pending}
              >
                {resetDialog.pending ? 'Resetting…' : 'Confirm reset'}
              </button>
            </div>
          </div>
        ) : null}
      </ModalDialog>
    </div>
  );
}
