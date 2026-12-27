import React from 'react';
import { ArrowRight } from 'lucide-react';
import HeroMatch from './HeroMatch';
import WinPredictionCard from './WinPredictionCard';
import LeaderboardPanel from './LeaderboardPanel';
import CommentaryCard from './CommentaryCard';
import GameProgressChart from './GameProgressChart';
import MatchCard from './MatchCard';
import TeamBadge from './TeamBadge';
import HighlightlyMatches from './HighlightlyMatches';
import FanChatPanel from './FanChatPanel';

function BrowseColumn({ matches, onBrowse }) {
  const series = [...new Set(matches.map((m) => m.series))];
  const teams = [
    ...new Map(matches.flatMap((m) => [m.teamA, m.teamB]).map((t) => [t.short, t])).values(),
  ];
  const row =
    'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left text-xs text-slate-300 hover:bg-white/5 hover:text-white transition cursor-pointer';

  return (
    <aside
      aria-label="Browse series and teams"
      className="hidden min-[1400px]:block w-48 shrink-0 self-start bg-panel border border-white/[0.08] rounded-2xl p-2.5"
    >
      <h2 className="px-2.5 py-1.5 text-[11px] text-slate-400">Series</h2>
      {series.map((s) => (
        <button key={s} type="button" onClick={() => onBrowse(s)} className={row}>
          {s}
        </button>
      ))}
      <h2 className="px-2.5 pt-4 pb-1.5 text-[11px] text-slate-400">Teams</h2>
      {teams.map((t) => (
        <button key={t.short} type="button" onClick={() => onBrowse(t.name)} className={row}>
          <TeamBadge short={t.short} color={t.color} size="sm" />
          {t.name}
        </button>
      ))}
    </aside>
  );
}

export default function Dashboard({
  matches,
  matchState,
  balls,
  wsStatus,
  auth,
  incomingChat,
  leaderboardKey,
  onNavigate,
  onRequireAuth,
  onBrowse,
  onSelectMatch,
  onScorecard,
}) {
  const matchId = matchState.match.id;
  return (
    <div className="flex gap-5">
      <BrowseColumn matches={matches} onBrowse={onBrowse} />

      <div className="flex-1 min-w-0 grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_300px] gap-5 items-start">
        <div className="min-w-0 space-y-5">
          <HeroMatch
            matchState={matchState}
            onWatch={() => onNavigate('match')}
            onScorecard={onScorecard}
          />

          <section className="relative overflow-hidden rounded-2xl bg-accent text-ink px-6 py-6">
            <svg
              viewBox="0 0 200 200"
              className="absolute -right-8 -top-10 w-56 opacity-20"
              aria-hidden="true"
            >
              <circle cx="100" cy="100" r="98" fill="currentColor" />
              <g fill="none" stroke="var(--color-accent)" strokeWidth="5">
                <path d="M72 6c22 60 22 128 0 188M128 6c-22 60-22 128 0 188" />
                <path d="M100 14v172" strokeDasharray="9 9" />
              </g>
            </svg>
            <div className="relative">
              <h2 className="font-display font-extrabold text-2xl sm:text-3xl leading-tight">
                Call the next over
              </h2>
              <p className="mt-1.5 text-sm font-medium max-w-sm">
                Predict the runs, score 10 points for an exact hit and climb the fan leaderboard.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('predictions')}
                className="mt-4 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-ink hover:bg-raised text-white text-xs font-bold transition cursor-pointer"
              >
                Make a prediction <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </section>

          <section>
            <h2 className="mb-3 text-base font-bold text-white">Matches</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {matches.map((m) => (
                <MatchCard
                  key={m.id}
                  match={m}
                  selected={m.id === matchId}
                  actionLabel={m.id === matchId ? 'Showing' : 'Show'}
                  onOpen={() => onSelectMatch(m.id)}
                />
              ))}
            </div>
          </section>

          <GameProgressChart
            innings1={matchState.innings1}
            innings2={matchState.innings2}
            match={matchState.match}
          />

          <HighlightlyMatches />
        </div>

        <div className="min-w-0 space-y-5">
          <WinPredictionCard
            matchState={matchState}
            onOpenInsights={() => onNavigate('ask')}
          />
          <FanChatPanel
            matchId={matchId}
            auth={auth}
            incomingChat={incomingChat}
            onRequireAuth={onRequireAuth}
          />
          <LeaderboardPanel matchId={matchId} auth={auth} refreshKey={leaderboardKey} />
          <CommentaryCard balls={balls} matchState={matchState} wsStatus={wsStatus} />
        </div>
      </div>
    </div>
  );
}
