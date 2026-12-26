import React from 'react';
import { Sparkles } from 'lucide-react';
import TeamBadge from './TeamBadge';

const ARC = Math.PI * 50;

export default function WinPredictionCard({ matchState, onOpenInsights }) {
  const { match, scoreboard } = matchState;
  const a = scoreboard.resultOdds?.teamA ?? 50;
  const b = 100 - a;
  const live = match.status === 'live';
  const leader = a >= b ? match.teamA : match.teamB;

  return (
    <section
      aria-label="Match prediction"
      className="bg-panel border border-white/[0.08] rounded-2xl p-5"
    >
      <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
        <Sparkles className="w-4 h-4 text-accent" />
        Match Prediction
      </h2>

      {live ? (
        <>
          <div className="mt-5 grid grid-cols-[1fr_112px_1fr] items-center text-center">
            {[match.teamA, null, match.teamB].map((team, i) =>
              team ? (
                <div key={team.short} className="flex flex-col items-center gap-1.5">
                  <TeamBadge short={team.short} color={team.color} />
                  <span className="text-xs text-slate-300">{team.name}</span>
                  <span className="text-xl font-bold tabular-nums text-white">
                    {i === 0 ? a : b}%
                  </span>
                </div>
              ) : (
                <div key="gauge" className="relative">
                  <svg viewBox="0 0 120 68" className="w-full" aria-hidden="true">
                    <path
                      d="M10 62 A50 50 0 0 1 110 62"
                      fill="none"
                      stroke="var(--color-raised-2)"
                      strokeWidth="9"
                    />
                    <path
                      d="M10 62 A50 50 0 0 1 110 62"
                      fill="none"
                      stroke="var(--color-accent)"
                      strokeWidth="9"
                      strokeDasharray={`${(Math.max(a, b) / 100) * ARC} ${ARC}`}
                      className="transition-all duration-500"
                    />
                  </svg>
                  <div className="absolute inset-x-0 bottom-0 text-lg font-bold text-white">
                    {a === b ? 'Even' : leader.short}
                  </div>
                </div>
              )
            )}
          </div>
          <div className="mt-4 flex gap-0.5 h-1.5 rounded-full overflow-hidden">
            <div style={{ width: `${a}%`, background: match.teamA.color }} />
            <div style={{ width: `${b}%`, background: match.teamB.color }} />
          </div>
          <p className="mt-2 text-center text-[11px] text-slate-400">
            Win chance, updated every ball
          </p>
        </>
      ) : (
        <p className="mt-4 text-xs text-slate-300">
          {match.status === 'completed'
            ? 'This match has finished.'
            : 'Win chances appear once play starts.'}
        </p>
      )}

      <button
        type="button"
        onClick={onOpenInsights}
        className="mt-4 w-full py-2.5 rounded-full bg-accent hover:bg-accent-hi text-ink text-xs font-bold transition cursor-pointer"
      >
        Ask the Match AI
      </button>
    </section>
  );
}
