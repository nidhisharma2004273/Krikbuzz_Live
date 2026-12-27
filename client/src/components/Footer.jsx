import React from 'react';
import {
  Activity,
  ArrowUp,
  MessagesSquare,
  Radio,
  Sparkles,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { Brand } from './Sidebar';

const MATCH_LINKS = [
  { id: 'home', label: 'Dashboard' },
  { id: 'live', label: 'Live Matches' },
  { id: 'match', label: 'Match Centre' },
  { id: 'commentary', label: 'Ball-by-Ball Commentary' },
  { id: 'players', label: 'Live Cricketers' },
];

const FAN_LINKS = [
  { id: 'predictions', label: 'Over Predictions', icon: Target },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'chat', label: 'Fan Chat', icon: MessagesSquare },
  { id: 'ask', label: 'Ask the Match AI', icon: Sparkles },
];

const STATUS_META = {
  connected: {
    label: 'Live WebSocket Connected',
    dot: 'bg-accent',
    text: 'text-accent',
    pulse: true,
  },
  connecting: {
    label: 'Connecting to Live Feed…',
    dot: 'bg-amber-400',
    text: 'text-amber-300',
    pulse: false,
  },
  disconnected: {
    label: 'Reconnecting on Next Ball…',
    dot: 'bg-slate-400',
    text: 'text-slate-400',
    pulse: false,
  },
  error: {
    label: 'Feed Interrupted',
    dot: 'bg-rose-500',
    text: 'text-rose-400',
    pulse: false,
  },
};

export default function Footer({
  onNavigate,
  wsStatus = 'disconnected',
  liveCount = 0,
  matchState,
}) {
  const status = STATUS_META[wsStatus] || STATUS_META.disconnected;
  const activeMatch = matchState?.match;

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <footer className="mt-10 border-t border-white/[0.06] bg-panel/90 text-slate-300">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-6 space-y-8">
        {/* Top live-status banner */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-raised/70 border border-white/[0.06] px-4 py-3">
          <div className="flex flex-wrap items-center gap-3 text-xs">
            <span className="inline-flex items-center gap-2 font-medium">
              <span className="relative flex h-2.5 w-2.5">
                {status.pulse && (
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-accent opacity-75" />
                )}
                <span className={`relative inline-flex rounded-full h-2.5 w-2.5 ${status.dot}`} />
              </span>
              <span className={status.text}>{status.label}</span>
            </span>

            {liveCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-500/15 border border-rose-500/30 text-rose-300 font-semibold">
                <Radio className="w-3 h-3" />
                {liveCount} Live {liveCount === 1 ? 'Match' : 'Matches'}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('ask')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-accent/15 hover:bg-accent/25 border border-accent/30 text-accent text-xs font-semibold transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ask Match AI
            </button>
            <button
              type="button"
              onClick={scrollToTop}
              aria-label="Back to top"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 text-xs font-medium transition cursor-pointer"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              Top
            </button>
          </div>
        </div>

        {/* Main 4-column footer grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {/* Brand & highlights */}
          <div className="space-y-3">
            <Brand onClick={() => onNavigate('home')} />
            <p className="text-xs leading-relaxed text-slate-400">
              Sub-second live cricket match centre with missed-ball replay sync, over-by-over
              predictions, AI-moderated fan chat, and grounded match Q&amp;A.
            </p>
            <div className="flex flex-wrap gap-1.5 pt-1">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 border border-white/[0.06] text-[11px] text-slate-300">
                <Zap className="w-3 h-3 text-accent" />
                Sub-sec WS
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 border border-white/[0.06] text-[11px] text-slate-300">
                <Sparkles className="w-3 h-3 text-accent" />
                Grounded AI
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/5 border border-white/[0.06] text-[11px] text-slate-300">
                <Activity className="w-3 h-3 text-accent" />
                Replay Sync
              </span>
            </div>
          </div>

          {/* Match Centre links */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-3">
              Match Centre
            </h3>
            <ul className="space-y-2">
              {MATCH_LINKS.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(item.id)}
                    className="text-xs text-slate-400 hover:text-accent transition cursor-pointer"
                  >
                    {item.label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Fan Zone links */}
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200 mb-3">
              Fan Zone
            </h3>
            <ul className="space-y-2">
              {FAN_LINKS.map(({ id, label, icon: Icon }) => (
                <li key={id}>
                  <button
                    type="button"
                    onClick={() => onNavigate(id)}
                    className="inline-flex items-center gap-2 text-xs text-slate-400 hover:text-accent transition cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5 text-slate-500" />
                    {label}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Active Match & Prediction Scoring */}
          <div className="space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-200">
              Now Tracking
            </h3>
            <div className="rounded-xl bg-raised/60 border border-white/[0.06] p-3.5 space-y-2">
              {activeMatch ? (
                <>
                  <p className="text-xs font-semibold text-white truncate">
                    {activeMatch.title}
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">{activeMatch.venue}</p>
                  <button
                    type="button"
                    onClick={() => onNavigate('match')}
                    className="text-[11px] font-semibold text-accent hover:text-accent-hi transition cursor-pointer"
                  >
                    Open Match Centre →
                  </button>
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  Select any match from the ticker above to stream live balls and predictions.
                </p>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              Prediction scoring: <span className="text-slate-300 font-medium">10 pts</span> exact
              bucket · <span className="text-slate-300 font-medium">3 pts</span> adjacent
            </p>
          </div>
        </div>

        {/* Bottom copyright bar */}
        <div className="pt-5 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
          <p>© {new Date().getFullYear()} Krikbuzz Live. All rights reserved.</p>
          <p>Real-time cricket scores, AI commentary &amp; fan predictions.</p>
        </div>
      </div>
    </footer>
  );
}
