import React from 'react';
import TeamBadge from './TeamBadge';

export default function ScoreboardCard({ matchState, onOpenScorecard }) {
  if (!matchState) return null;
  const { match, scoreboard, innings1, innings2 } = matchState;

  const teamAScore =
    innings1.legalBalls > 0 || innings1.runs > 0
      ? `${innings1.runs}/${innings1.wickets}`
      : '0/0';
  const teamAOvers = innings1.overs || '0.0';

  const teamBScore =
    match.currentInnings === 2 || innings2.legalBalls > 0
      ? `${innings2.runs}/${innings2.wickets}`
      : 'Yet to bat';
  const teamBOvers =
    match.currentInnings === 2 || innings2.legalBalls > 0 ? innings2.overs : '-';

  const activeInn = match.currentInnings === 2 ? innings2 : innings1;
  const activeBatsmen = activeInn.batsmen
    .filter((b) => !b.out)
    .slice(-2);
  const activeBowlers = activeInn.bowlers.slice(-2).reverse();

  const teamAProb = scoreboard.resultOdds?.teamA ?? 50;
  const teamBProb = scoreboard.resultOdds?.teamB ?? 50;

  return (
    <section
      aria-label="Live Scoreboard"
      className="bg-panel border border-white/[0.06] rounded-2xl p-5 shadow-xl flex flex-col justify-between"
    >
      {/* Top Teams & Scores */}
      <div className="flex items-center justify-between gap-2">
        {/* Team A */}
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-center gap-1.5">
            <TeamBadge short={match.teamA.short} color={match.teamA.color} size="lg" />
            <span className="text-xs font-bold tracking-wider text-slate-300">
              {match.teamA.short}
            </span>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
              {teamAScore}
            </div>
            <div className="text-xs text-slate-400 font-medium">{teamAOvers} ov</div>
          </div>
        </div>

        {/* Team B */}
        <div className="flex items-center gap-3 text-right">
          <div>
            <div
              className={`font-extrabold tracking-tight ${
                teamBScore === 'Yet to bat'
                  ? 'text-sm text-slate-400'
                  : 'text-xl sm:text-2xl text-white'
              }`}
            >
              {teamBScore}
            </div>
            <div className="text-xs text-slate-400 font-medium">
              {teamBOvers === '-' ? '1st Inn' : `${teamBOvers} ov`}
            </div>
          </div>
          <div className="flex flex-col items-center gap-1.5">
            <TeamBadge short={match.teamB.short} color={match.teamB.color} size="lg" />
            <span className="text-xs font-bold tracking-wider text-slate-300">
              {match.teamB.short}
            </span>
          </div>
        </div>
      </div>

      {/* Match Status & Run Rates */}
      <div className="mt-4 text-center">
        <p className="text-xs sm:text-sm font-medium text-slate-200">
          {scoreboard.statusText || `${scoreboard.battingTeam} batting`}
        </p>
        <div className="mt-1 flex items-center justify-center gap-4 text-xs text-slate-400">
          <span>
            CRR: <strong className="text-slate-200">{scoreboard.runRate}</strong>
          </span>
          {scoreboard.requiredRunRate !== null && (
            <span>
              RRR:{' '}
              <strong className="text-amber-400">{scoreboard.requiredRunRate}</strong>
            </span>
          )}
        </div>
      </div>

      {/* Result Odds Bar */}
      <div className="mt-4">
        <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1.5">
          <span>{match.teamA.short} {teamAProb}%</span>
          <span className="text-slate-300 font-medium">Result Odds</span>
          <span>{teamBProb}% {match.teamB.short}</span>
        </div>
        <div className="w-full h-2 rounded-full bg-raised overflow-hidden flex">
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${teamAProb}%`, background: match.teamA.color }}
          />
          <div
            className="h-full transition-all duration-500"
            style={{ width: `${teamBProb}%`, background: match.teamB.color }}
          />
        </div>
      </div>

      <div className="my-4 border-t border-white/[0.07]" />

      {/* Active Batsmen */}
      <div className="space-y-2 text-xs">
        {activeBatsmen.length === 0 ? (
          <div className="text-slate-500 text-center py-1">Waiting for batters...</div>
        ) : (
          activeBatsmen.map((bat) => {
            const isStriker = bat.name === activeInn.strikerName;
            return (
              <div
                key={bat.name}
                className="grid grid-cols-12 items-center gap-1 text-slate-200"
              >
                <div className="col-span-5 flex items-center gap-2 truncate">
                  <span
                    className={`w-0.5 h-3.5 rounded-full ${
                      isStriker ? 'bg-orange-400' : 'bg-slate-600'
                    }`}
                  />
                  <span className={`truncate ${isStriker ? 'font-semibold text-white' : 'text-slate-300'}`}>
                    {bat.name}
                    {isStriker ? '*' : ''}
                  </span>
                </div>
                <div className="col-span-2 text-right font-bold text-white">
                  {bat.runs}{' '}
                  <span className="text-slate-400 font-normal">({bat.balls})</span>
                </div>
                <div className="col-span-3 text-right text-slate-400">
                  {bat.fours}x4 {bat.sixes}x6
                </div>
                <div className="col-span-2 text-right text-slate-300">
                  {bat.strikeRate}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Active Bowlers */}
      <div className="mt-3 pt-3 border-t border-white/[0.05] space-y-2 text-xs">
        {activeBowlers.map((bowl, idx) => (
          <div
            key={bowl.name}
            className="grid grid-cols-12 items-center gap-1 text-slate-300"
          >
            <div className="col-span-5 flex items-center gap-2 truncate">
              <span
                className={`w-0.5 h-3.5 rounded-full ${
                  idx === 0 ? 'bg-accent' : 'bg-slate-600'
                }`}
              />
              <span className={`truncate ${idx === 0 ? 'font-semibold text-white' : ''}`}>
                {bowl.name}
              </span>
            </div>
            <div className="col-span-5 text-right font-medium text-slate-200">
              {bowl.overs}-{bowl.maidens}-{bowl.runs}-{bowl.wickets}
            </div>
            <div className="col-span-2 text-right text-slate-400">
              {bowl.economy}
            </div>
          </div>
        ))}
      </div>

      {/* CTA Button */}
      <div className="mt-5 flex justify-center">
        <button
          type="button"
          onClick={onOpenScorecard}
          className="px-5 py-2 rounded-full bg-accent hover:bg-accent-hi active:scale-[0.98] text-ink text-xs font-semibold shadow-lg shadow-accent/25 transition cursor-pointer"
        >
          See Full Scorecard
        </button>
      </div>
    </section>
  );
}
