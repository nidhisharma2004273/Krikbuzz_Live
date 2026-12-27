
import { useEffect, useState } from 'react';
import {
  getHighlightlyMatches,
  getHighlightlyMatchDetails,
} from '../api';

function getTeamName(team) {
  if (typeof team === 'string') return team;
  return team?.name || team?.shortName || 'Team';
}

function getTeamScore(teamState) {
  if (teamState === null || teamState === undefined) return '—';
  if (typeof teamState === 'string' || typeof teamState === 'number') {
    return teamState;
  }

  return teamState.score ?? '—';
}

function getTeamInfo(teamState) {
  if (!teamState || typeof teamState !== 'object') return '';
  return teamState.info || '';
}

function getMatchStatus(match) {
  return (
    match?.state?.description ||
    match?.status ||
    match?.state ||
    'Match information'
  );
}

function statusPriority(match) {
  const desc = String(getMatchStatus(match)).toLowerCase();
  if (desc === 'in play' || desc === 'live') return 0;
  if (desc === 'stumps' || desc === 'lunch' || desc === 'tea' || desc === 'innings break') return 1;
  if (desc === 'finished' || desc === 'completed') return 2;
  if (desc === 'scheduled') return 3;
  return 4;
}

function getInnings(match) {
  return Array.isArray(match?.statistics)
    ? match.statistics
    : [];
}

export default function HighlightlyMatches() {
  const [matches, setMatches] = useState([]);
  const [selectedMatch, setSelectedMatch] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState('');

  const [date, setDate] = useState(() => {
    const now = new Date();
    const local = new Date(
      now.getTime() - now.getTimezoneOffset() * 60000
    );
    return local.toISOString().slice(0, 10);
  });

  async function loadMatches() {
    setLoading(true);
    setError('');

    try {
      const response = await getHighlightlyMatches({
        date,
        timezone: 'Asia/Kolkata',
        limit: 50,
        offset: 0,
      });

      const list = Array.isArray(response.matches) ? [...response.matches] : [];
      list.sort((a, b) => statusPriority(a) - statusPriority(b));
      setMatches(list);
    } catch (err) {
      setError(err.message || 'Unable to load matches');
    } finally {
      setLoading(false);
    }
  }

  async function showMatchDetails(matchId) {
    setDetailsLoading(true);
    setSelectedMatch(null);
    setError('');

    try {
      const response = await getHighlightlyMatchDetails(matchId);
      setSelectedMatch(response.match || null);

      if (!response.match) {
        setError('Match details were not returned by the provider.');
      }
    } catch (err) {
      setError(err.message || 'Unable to load scorecard');
    } finally {
      setDetailsLoading(false);
    }
  }

  useEffect(() => {
    loadMatches();
  }, [date]);

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-white">
            Live International &amp; League Matches
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Real-time fixtures and scorecards
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="date"
            value={date}
            onChange={(event) => setDate(event.target.value)}
            className="rounded-xl bg-panel border border-white/10 px-3 py-2 text-xs text-white focus:outline-none focus:ring-2 focus:ring-accent"
          />

          <button
            type="button"
            onClick={loadMatches}
            disabled={loading}
            className="rounded-xl bg-accent hover:bg-accent-hi px-4 py-2 text-xs font-bold text-ink transition disabled:opacity-50 cursor-pointer"
          >
            {loading ? 'Loading...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
          {error}
        </div>
      )}

      {loading && (
        <p className="text-xs text-slate-400">Loading live cricket matches...</p>
      )}

      {!loading && matches.length === 0 && !error && (
        <div className="rounded-2xl bg-panel border border-white/[0.06] p-5 text-center text-xs text-slate-400">
          No matches found for this date.
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {matches.map((match) => {
          const home = match.homeTeam;
          const away = match.awayTeam;
          const status = getMatchStatus(match);
          const isLive = String(status).toLowerCase() === 'in play' || String(status).toLowerCase() === 'live';
          const homeInfo = getTeamInfo(match.state?.teams?.home);
          const awayInfo = getTeamInfo(match.state?.teams?.away);
          const report = match.state?.report;

          return (
            <article
              key={match.id}
              className={`rounded-2xl border bg-panel p-4 shadow-lg ${
                isLive ? 'border-accent/40' : 'border-white/[0.06]'
              }`}
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-300 truncate">
                  {match.league?.name || 'Cricket'}
                </span>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold shrink-0 ${
                    isLive
                      ? 'bg-rose-500/20 border border-rose-500/40 text-rose-300'
                      : 'bg-raised border border-white/10 text-slate-200'
                  }`}
                >
                  {isLive && <span className="w-1.5 h-1.5 rounded-full bg-rose-400 animate-pulse" />}
                  {status}
                </span>
              </div>

              <div className="space-y-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {home?.logo && (
                      <img
                        src={home.logo}
                        alt=""
                        className="h-8 w-8 object-contain shrink-0"
                      />
                    )}
                    <span className="text-sm font-semibold text-white truncate">
                      {getTeamName(home)}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <strong className="text-sm text-accent tabular-nums">
                      {getTeamScore(match.state?.teams?.home)}
                    </strong>
                    {homeInfo && (
                      <span className="ml-1.5 text-[11px] text-slate-400 tabular-nums">
                        ({homeInfo})
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {away?.logo && (
                      <img
                        src={away.logo}
                        alt=""
                        className="h-8 w-8 object-contain shrink-0"
                      />
                    )}
                    <span className="text-sm font-semibold text-white truncate">
                      {getTeamName(away)}
                    </span>
                  </div>

                  <div className="text-right shrink-0">
                    <strong className="text-sm text-accent tabular-nums">
                      {getTeamScore(match.state?.teams?.away)}
                    </strong>
                    {awayInfo && (
                      <span className="ml-1.5 text-[11px] text-slate-400 tabular-nums">
                        ({awayInfo})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {report && (
                <p className="mt-3 text-xs font-medium text-emerald-300/90 truncate">
                  {report}
                </p>
              )}

              <p className="mt-1.5 text-[11px] text-slate-400 truncate">
                {match.venue?.name || 'Venue not available'}
                {match.format ? ` • ${match.format}` : ''}
              </p>

              <button
                type="button"
                onClick={() => showMatchDetails(match.id)}
                className="mt-4 w-full rounded-xl bg-raised hover:bg-raised-2 border border-white/10 px-4 py-2 text-xs font-semibold text-white transition cursor-pointer"
              >
                View Scorecard
              </button>
            </article>
          );
        })}
      </div>

      {detailsLoading && (
        <p className="text-xs text-slate-400">Loading scorecard...</p>
      )}

      {selectedMatch && (
        <div className="rounded-2xl border border-white/10 bg-panel p-5 shadow-xl space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">
                {getTeamName(selectedMatch.homeTeam)}
                {' vs '}
                {getTeamName(selectedMatch.awayTeam)}
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                {getMatchStatus(selectedMatch)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSelectedMatch(null)}
              className="rounded-xl bg-raised border border-white/10 px-3 py-1.5 text-xs text-slate-200 hover:text-white cursor-pointer"
            >
              Close
            </button>
          </div>

          {getInnings(selectedMatch).length === 0 && (
            <p className="text-xs text-slate-400">
              Detailed innings statistics are not available.
            </p>
          )}

          {getInnings(selectedMatch).map((inning, index) => (
            <div
              key={inning.inningNumber ?? index}
              className="rounded-xl bg-raised/60 border border-white/[0.06] p-4 space-y-2"
            >
              <h4 className="text-sm font-bold text-white">
                Innings {inning.inningNumber ?? index + 1}
                {' — '}
                {getTeamName(inning.team)}
              </h4>

              <p className="text-base font-bold text-accent tabular-nums">
                {inning.team?.runs ?? '—'}/
                {inning.team?.wickets ?? '—'}
              </p>

              <p className="text-xs text-slate-400">
                Overs: {inning.team?.overs ?? '—'}
                {' | '}Fours: {inning.team?.fours ?? '—'}
                {' | '}Sixes: {inning.team?.sixes ?? '—'}
              </p>

              <h5 className="pt-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                Batting
              </h5>

              {(inning.team?.inningBatsmen || []).map((batter, i) => (
                <div
                  key={batter.player?.id ?? i}
                  className="flex justify-between border-b border-white/[0.05] py-1.5 text-xs text-slate-200"
                >
                  <span>{batter.player?.name || 'Batter'}</span>
                  <span className="tabular-nums text-slate-300">
                    {batter.runs ?? '—'} ({batter.balls ?? '—'})
                  </span>
                </div>
              ))}

              <h5 className="pt-2 text-xs font-semibold uppercase tracking-wider text-slate-300">
                Bowling
              </h5>

              {(inning.team?.inningBowlers || []).map((bowler, i) => (
                <div
                  key={bowler.player?.id ?? i}
                  className="flex justify-between border-b border-white/[0.05] py-1.5 text-xs text-slate-200"
                >
                  <span>{bowler.player?.name || 'Bowler'}</span>
                  <span className="tabular-nums text-slate-300">
                    {bowler.overs ?? '—'} ov, {bowler.wickets ?? '—'} wkts
                  </span>
                </div>
              ))}
            </div>
          ))}

          <p className="text-[11px] text-slate-500">
            Statistics shown are those returned by Highlightly.
          </p>
        </div>
      )}
    </section>
  );
}
