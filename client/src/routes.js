import {
  Activity,
  LayoutDashboard,
  MessagesSquare,
  Radio,
  ScrollText,
  Sparkles,
  Target,
  Trophy,
  User,
  Users,
} from 'lucide-react';

// Every page except the dashboard needs a signed-in user.
export const NAV_GROUPS = [
  {
    title: 'Matches',
    items: [
      { id: 'home', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'live', label: 'Live Matches', icon: Radio },
      { id: 'match', label: 'Match Centre', icon: Activity },
      { id: 'commentary', label: 'Commentary', icon: ScrollText },
      { id: 'players', label: 'Cricketers', icon: Users },
    ],
  },
  {
    title: 'Fan zone',
    items: [
      { id: 'predictions', label: 'Predictions', icon: Target },
      { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
      { id: 'chat', label: 'Fan Chat', icon: MessagesSquare },
      { id: 'ask', label: 'Ask the Match AI', icon: Sparkles },
    ],
  },
  { title: 'Account', items: [{ id: 'profile', label: 'Profile', icon: User }] },
];

export const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function isProtected(page) {
  return page !== 'home' && page !== 'login' && page !== 'players';
}

export function pathFor(page, next) {
  if (page === 'home') return '/';
  if (page === 'login' && next && next !== 'home') return `/login?next=${next}`;
  return `/${page}`;
}

// Only known page ids are accepted, so ?next= can never leave the app.
export function readRoute() {
  const known = (id) => NAV_ITEMS.some((i) => i.id === id);
  const id = window.location.pathname.replace(/^\/|\/$/g, '');
  if (id === 'login') {
    const next = new URLSearchParams(window.location.search).get('next');
    return { page: 'login', next: known(next) ? next : 'home' };
  }
  return { page: known(id) ? id : 'home', next: 'home' };
}
