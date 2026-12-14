import { useEffect, useState, useSyncExternalStore } from 'react';

export const ROUTES = {
  home: '#/home',
  marketplace: '#/marketplace',
  wallet: '#/wallet',
  sessions: '#/sessions',
  mentor: '#/mentor',
};

const ROUTE_TITLES = {
  home: 'SkillSwap — Student-Run Workshop Directory',
  marketplace: 'Marketplace | SkillSwap',
  wallet: 'Wallet & Audit | SkillSwap',
  sessions: 'My Sessions | SkillSwap',
  mentor: 'Mentor Desk | SkillSwap',
};

function parseHash(hash) {
  const raw = (hash || '').replace(/^#\/?/, '');
  const [pathPart, queryPart = ''] = raw.split('?');
  const cleaned = pathPart.toLowerCase();
  let route = 'home';
  if (cleaned === 'marketplace') route = 'marketplace';
  else if (cleaned === 'wallet') route = 'wallet';
  else if (cleaned === 'sessions') route = 'sessions';
  else if (cleaned === 'mentor') route = 'mentor';
  const params = new URLSearchParams(queryPart);
  return { route, offerId: params.get('offer') || null };
}

export function useSkillSwapState(store) {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

export function useNow(intervalMs = 15_000) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const onVisibility = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', onVisibility);
    const id = window.setInterval(refresh, intervalMs);
    return () => {
      window.removeEventListener('focus', refresh);
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearInterval(id);
    };
  }, [intervalMs]);

  return now;
}

export function useHashRoute() {
  const [parsed, setParsed] = useState(() => parseHash(window.location.hash));

  useEffect(() => {
    const sync = () => {
      const next = parseHash(window.location.hash);
      setParsed(next);
      if (!window.location.hash || window.location.hash === '#' || window.location.hash === '#/') {
        window.history.replaceState(null, '', ROUTES[next.route]);
      }
    };
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  useEffect(() => {
    document.title = ROUTE_TITLES[parsed.route] || 'SkillSwap';
  }, [parsed.route]);

  const navigate = (nextRoute, params = null) => {
    const base = ROUTES[nextRoute] || ROUTES.marketplace;
    const qs = params ? `?${new URLSearchParams(params).toString()}` : '';
    const target = `${base}${qs}`;
    if (window.location.hash !== target) {
      window.location.hash = target;
    } else {
      setParsed(parseHash(target));
    }
  };

  return { route: parsed.route, offerParam: parsed.offerId, navigate };
}
