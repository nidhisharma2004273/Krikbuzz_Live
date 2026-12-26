import React from 'react';
import TeamBadge from './TeamBadge';

export default function MatchCard({ match: m, selected, actionLabel, onOpen }) {
  const sb = m.scoreboard;
  const score = (innings) =>
    m.status === 'live' && sb?.innings === innings
      ? `${sb.runs}/${sb.wickets} (${sb.overs})`
      : '';

  return (
    <article
      className={`bg-panel border rounded-2xl p-4 flex flex-col ${
        selected ? 'border-accent/60' : 'border-white/[0.08]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400 truncate">{m.series}</span>
        <span
          className={`text-[10px] font-semibold capitalize px-2 py-0.5 rounded-full ${
            m.status === 'live'
              ? 'bg-rose-600 text-white'
              : m.status === 'upcoming'
              ? 'bg-amber-500/20 text-amber-300'
              : 'bg-white/10 text-slate-300'
          }`}
        >
          {m.status}
        </span>
      </div>

      {[m.teamA, m.teamB].map((team, i) => (
        <div key={team.short} className="mt-3 flex items-center gap-2.5">
          <TeamBadge short={team.short} color={team.color} size="sm" />
          <span className="flex-1 truncate text-sm font-semibold text-white">{team.name}</span>
          <span className="text-sm font-bold tabular-nums text-white">{score(i + 1)}</span>
        </div>
      ))}

      <p className="mt-3 text-[11px] text-slate-400">
        {m.status === 'live' ? sb?.statusText : m.tossInfo}
      </p>
      <div className="mt-auto pt-3 flex items-center justify-between gap-2">
        <span className="text-[11px] text-slate-400 truncate">{m.venue}</span>
        <button
          type="button"
          onClick={onOpen}
          aria-label={`${actionLabel}: ${m.title}`}
          className="shrink-0 px-3.5 py-1.5 rounded-full border border-accent/50 text-accent hover:bg-accent hover:text-ink text-xs font-semibold transition cursor-pointer"
        >
          {actionLabel}
        </button>
      </div>
    </article>
  );
}
