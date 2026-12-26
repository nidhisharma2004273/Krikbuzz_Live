import React from 'react';
import { MapPin, Play } from 'lucide-react';

function Jersey({ team, className }) {
  const id = `jersey-${team.short}`;
  return (
    <svg viewBox="0 0 240 270" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.22" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.55" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <path d="M84 14 L36 34 L4 104 L46 126 L58 104 L54 270 H186 L182 104 L194 126 L236 104 L204 34 L156 14 Q120 46 84 14Z" />
        </clipPath>
      </defs>
      <g clipPath={`url(#${id}-clip)`}>
        <rect width="240" height="270" fill={team.color} />
        <path d="M54 150 L186 96 V126 L54 180Z" fill="#fff" opacity="0.16" />
        <path d="M54 188 L186 134 V144 L54 198Z" fill="#fff" opacity="0.16" />
        <path d="M0 96 L50 122 L46 134 L-6 108ZM240 96 L190 122 L194 134 L246 108Z" fill="#fff" opacity="0.75" />
        <path d="M58 104 Q66 66 62 26M182 104 Q174 66 178 26" stroke="#000" strokeOpacity="0.3" strokeWidth="2" fill="none" />
        <rect width="240" height="270" fill={`url(#${id})`} />
      </g>
      <path d="M84 14 Q120 46 156 14" fill="none" stroke="#fff" strokeOpacity="0.85" strokeWidth="6" />
      <text x="120" y="98" textAnchor="middle" fill="#fff" fontSize="34" fontWeight="800" className="font-display">
        {team.short}
      </text>
    </svg>
  );
}

export default function HeroMatch({ matchState, onWatch, onScorecard }) {
  const { match, scoreboard: sb } = matchState;
  const live = match.status === 'live';
  const hasScore = sb.legalBalls > 0 || sb.runs > 0;
  const tiles = [
    ['Runs', sb.runs],
    ['Wickets', sb.wickets],
    ['Overs', sb.overs],
    ['Run rate', sb.runRate],
  ];

  return (
    <section
      aria-label="Featured match"
      className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-panel min-h-[390px] flex items-center justify-center"
    >
      {/* Floodlit ground */}
      <svg
        viewBox="0 0 800 400"
        preserveAspectRatio="xMidYMid slice"
        className="absolute inset-0 w-full h-full"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="hero-light" cx="0.5" cy="0" r="0.9">
            <stop offset="0" stopColor="#1d5a38" />
            <stop offset="1" stopColor="#0b120e" />
          </radialGradient>
        </defs>
        <rect width="800" height="400" fill="url(#hero-light)" />
        <path d="M120 0 L330 400 H60Z M680 0 L470 400 H740Z" fill="#fff" opacity="0.035" />
        <g fill="none" stroke="#fff" strokeOpacity="0.09" strokeWidth="2">
          <ellipse cx="400" cy="420" rx="430" ry="190" />
          <ellipse cx="400" cy="420" rx="240" ry="105" strokeDasharray="8 8" />
        </g>
        <path d="M372 330 H428 L446 400 H354Z" fill="#c9b27a" opacity="0.18" />
      </svg>

      <Jersey team={match.teamA} className="absolute bottom-0 -left-14 sm:-left-6 w-40 sm:w-52 opacity-30 sm:opacity-100" />
      <Jersey team={match.teamB} className="absolute bottom-0 -right-14 sm:-right-6 w-40 sm:w-52 opacity-30 sm:opacity-100" />

      <div className="relative w-full px-4 py-7 text-center">
        <div className="flex items-center justify-center gap-2 text-xs text-slate-200">
          <span
            className={`px-2 py-0.5 rounded-full font-semibold capitalize ${
              live ? 'bg-rose-600 text-white' : 'bg-white/15 text-white'
            }`}
          >
            {match.status}
          </span>
          {match.series}
        </div>

        <h1 className="mt-4 grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-5 font-display font-extrabold text-2xl sm:text-3xl leading-tight text-white">
          <span className="text-right">{match.teamA.name}</span>
          <span className="w-11 h-11 rounded-full bg-accent text-ink text-sm flex items-center justify-center">
            VS
          </span>
          <span className="text-left">{match.teamB.name}</span>
        </h1>

        <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-slate-300">
          <MapPin className="w-3.5 h-3.5 text-accent shrink-0" />
          {match.venue}
        </div>

        {hasScore && (
          <>
            <div className="mt-5 text-xs text-slate-200">
              {sb.battingTeam} {live ? 'batting' : 'innings'}
            </div>
            <dl className="mt-2 mx-auto grid grid-cols-4 gap-2 w-full max-w-[272px]">
              {tiles.map(([label, value]) => (
                <div
                  key={label}
                  className="flex flex-col-reverse rounded-lg bg-ink/80 border border-white/10 py-2"
                >
                  <dt className="text-[10px] text-slate-400">{label}</dt>
                  <dd className="text-lg font-bold tabular-nums text-white">{value}</dd>
                </div>
              ))}
            </dl>
          </>
        )}

        <p className="mt-4 mx-auto max-w-[272px] text-xs text-slate-200">
          {hasScore ? sb.statusText : match.tossInfo}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onWatch}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-accent hover:bg-accent-hi text-ink text-xs font-bold transition cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            {live ? 'Follow live' : 'Match centre'}
          </button>
          {hasScore && (
            <button
              type="button"
              onClick={onScorecard}
              className="px-5 py-2.5 rounded-full bg-ink/80 hover:bg-raised-2 border border-white/20 text-white text-xs font-semibold transition cursor-pointer"
            >
              Scorecard
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
