import { ROUTES } from '../hooks.js';
import { CalendarIcon, MarketplaceIcon, MentorIcon, WalletIcon } from './Icons.jsx';

const MOBILE_ITEMS = [
  { key: 'marketplace', label: 'Market', fullLabel: 'Marketplace', href: ROUTES.marketplace, Icon: MarketplaceIcon },
  { key: 'wallet', label: 'Wallet', fullLabel: 'Wallet', href: ROUTES.wallet, Icon: WalletIcon },
  { key: 'sessions', label: 'Sessions', fullLabel: 'My Sessions', href: ROUTES.sessions, Icon: CalendarIcon },
  { key: 'mentor', label: 'Mentor', fullLabel: 'Mentor Desk', href: ROUTES.mentor, Icon: MentorIcon },
];

export function MobileNav({ route }) {
  return (
    <nav className="mobile-bottom-nav" aria-label="Mobile navigation">
      <ul className="mobile-nav-list">
        {MOBILE_ITEMS.map(({ key, label, fullLabel, href, Icon }) => {
          const active = route === key;
          return (
            <li key={key} className="mobile-nav-item">
              <a
                href={href}
                className={`mobile-nav-link${active ? ' is-active' : ''}`}
                aria-current={active ? 'page' : undefined}
                aria-label={fullLabel}
              >
                <Icon size={20} />
                <span>{label}</span>
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
