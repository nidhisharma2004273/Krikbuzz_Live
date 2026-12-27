import React, { useEffect, useState } from 'react';
import {
  Award,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Globe,
  RefreshCw,
  Search,
  ShieldAlert,
  User,
  X,
} from 'lucide-react';
import {
  getHighlightlyGeoRestrictions,
  getHighlightlyPlayerDetails,
  getHighlightlyPlayers,
} from '../api';

function formatDob(timestampMs) {
  if (!timestampMs) return '—';
  const d = new Date(Number(timestampMs));
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatStyle(styles, fallback = '—') {
  if (!Array.isArray(styles) || styles.length === 0) return fallback;
  return styles.join(', ');
}

function StatSummaryBlock({ title, rows }) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      <div className="rounded-xl bg-raised/40 border border-white/[0.06] p-3">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
          {title}
        </div>
        <p className="text-xs text-slate-500">No recorded stats in this format.</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-raised/40 border border-white/[0.06] p-3 space-y-2">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-accent">
        {title}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-white/[0.06] text-[11px] text-slate-400">
              {Object.keys(rows[0]).slice(0, 8).map((key) => (
                <th key={key} className="py-1.5 pr-3 font-medium capitalize">
                  {key}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-white/[0.04]">
            {rows.slice(0, 6).map((row, idx) => (
              <tr key={idx} className="text-slate-200 tabular-nums">
                {Object.keys(rows[0]).slice(0, 8).map((key) => (
                  <td key={key} className="py-1.5 pr-3 whitespace-nowrap">
                    {row[key] ?? '—'}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function CricketersView() {
  const [players, setPlayers] = useState([]);
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [offset, setOffset] = useState(0);
  const limit = 18;

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [remainingRequests, setRemainingRequests] = useState(null);

  const [selectedPlayer, setSelectedPlayer] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState('');

  // Optional Geo-restriction checker for Highlightly highlight IDs
  const [highlightIdInput, setHighlightIdInput] = useState('');
  const [geoResult, setGeoResult] = useState(null);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoError, setGeoError] = useState('');

  async function loadPlayers(nextName = activeQuery, nextOffset = offset) {
    setLoading(true);
    setError('');
    try {
      const res = await getHighlightlyPlayers({
        name: nextName || undefined,
        limit,
        offset: nextOffset,
      });
      setPlayers(Array.isArray(res.players) ? res.players : []);
      if (res.remainingRequests !== undefined && res.remainingRequests !== null) {
        setRemainingRequests(res.remainingRequests);
      }
    } catch (err) {
      setError(err.message || 'Unable to load cricketers from Highlightly.');
      setPlayers([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadPlayers(activeQuery, offset);
  }, [activeQuery, offset]);

  function handleSearchSubmit(e) {
    e.preventDefault();
    setOffset(0);
    setActiveQuery(searchInput.trim());
  }

  async function openPlayerDetail(player) {
    setSelectedPlayer(player);
    setDetailLoading(true);
    setDetailError('');
    try {
      const res = await getHighlightlyPlayerDetails(player.id);
      if (res.player) {
        setSelectedPlayer(res.player);
      }
    } catch (err) {
      setDetailError(err.message || 'Unable to load full career stats.');
    } finally {
      setDetailLoading(false);
    }
  }

  async function handleGeoCheck(e) {
    e.preventDefault();
    const trimmed = highlightIdInput.trim();
    if (!trimmed) return;
    setGeoLoading(true);
    setGeoError('');
    setGeoResult(null);
    try {
      const res = await getHighlightlyGeoRestrictions(trimmed);
      setGeoResult(res.geoRestrictions || res);
    } catch (err) {
      setGeoError(err.message || 'Unable to fetch highlight geo-restrictions.');
    } finally {
      setGeoLoading(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto space-y-6">
      {/* Header & Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-panel border border-white/[0.06] p-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-xl font-bold text-white">
              Live Cricketers Directory
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-accent/15 border border-accent/30 text-[11px] font-semibold text-accent">
              Highlightly Live API
            </span>
          </div>
          <p className="text-xs text-slate-400 mt-1">
            Search international &amp; franchise cricketers, batting/bowling styles, and career
            format breakdowns.
          </p>
        </div>

        <form onSubmit={handleSearchSubmit} className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search player (e.g. Kohli, Rohit)..."
              className="w-64 bg-raised border border-white/10 rounded-xl pl-9 pr-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent"
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-xl bg-accent hover:bg-accent-hi text-ink text-xs font-bold transition disabled:opacity-50 cursor-pointer"
          >
            Search
          </button>
          <button
            type="button"
            onClick={() => loadPlayers(activeQuery, offset)}
            disabled={loading}
            aria-label="Refresh cricketers"
            className="p-2 rounded-xl bg-raised border border-white/10 text-slate-200 hover:text-white transition disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-500/10 border border-rose-500/30 p-4 text-xs text-rose-300">
          {error}
        </div>
      )}

      {/* Players Grid */}
      {loading && players.length === 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="h-36 rounded-2xl bg-panel border border-white/[0.06] animate-pulse"
            />
          ))}
        </div>
      ) : players.length === 0 && !error ? (
        <div className="rounded-2xl bg-panel border border-white/[0.06] p-10 text-center text-sm text-slate-400">
          No cricketers matched {activeQuery ? `"${activeQuery}"` : 'this query'}.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {players.map((p) => {
            const currentTeam =
              (p.teams || []).find((t) => t.isCurrent) || (p.teams || [])[0] || null;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => openPlayerDetail(p)}
                className="text-left rounded-2xl bg-panel hover:bg-raised/80 border border-white/[0.06] hover:border-accent/40 p-4 transition space-y-3 cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-xl bg-raised border border-white/10 flex items-center justify-center shrink-0 overflow-hidden">
                      {currentTeam?.logo ? (
                        <img
                          src={currentTeam.logo}
                          alt={currentTeam.abbreviation || 'Team'}
                          className="w-7 h-7 object-contain"
                        />
                      ) : (
                        <User className="w-5 h-5 text-slate-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-sm font-bold text-white truncate">
                        {p.longName || p.name || 'Cricketer'}
                      </h2>
                      <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                        {currentTeam?.abbreviation && (
                          <span className="px-1.5 py-0.5 rounded bg-white/5 text-slate-200 font-semibold">
                            {currentTeam.abbreviation}
                          </span>
                        )}
                        {p.gender && <span>{p.gender === 'M' ? 'Men' : 'Women'}</span>}
                      </div>
                    </div>
                  </div>
                  <span className="text-[11px] font-semibold text-accent shrink-0">
                    Stats →
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/[0.05] text-[11px]">
                  <div>
                    <span className="text-slate-500 block">Batting</span>
                    <span className="text-slate-200 capitalize">
                      {formatStyle(p.longBattingStyles || p.battingStyles)}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Bowling</span>
                    <span className="text-slate-200 capitalize">
                      {formatStyle(p.longBowlingStyles || p.bowlingStyles)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      <div className="flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
        <div>
          Showing {players.length} cricketers (offset {offset})
          {remainingRequests !== null && (
            <span className="ml-2 text-slate-500">
              · API quota remaining: {remainingRequests}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setOffset((o) => Math.max(0, o - limit))}
            disabled={offset === 0 || loading}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-panel border border-white/10 text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
            Prev
          </button>
          <button
            type="button"
            onClick={() => setOffset((o) => o + limit)}
            disabled={players.length < limit || loading}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-panel border border-white/10 text-slate-200 disabled:opacity-40 cursor-pointer"
          >
            Next
            <ChevronRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Highlight Geo-Restrictions Checker */}
      <div className="rounded-2xl bg-panel border border-white/[0.06] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-accent" />
            <h2 className="text-sm font-bold text-white">
              Highlight Geo-Restrictions Check
            </h2>
          </div>
          <form onSubmit={handleGeoCheck} className="flex items-center gap-2">
            <input
              type="text"
              value={highlightIdInput}
              onChange={(e) => setHighlightIdInput(e.target.value)}
              placeholder="Enter Highlight ID (numeric)"
              className="w-52 bg-raised border border-white/10 rounded-xl px-3 py-1.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent"
            />
            <button
              type="submit"
              disabled={geoLoading}
              className="px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition disabled:opacity-50 cursor-pointer"
            >
              {geoLoading ? 'Checking…' : 'Check'}
            </button>
          </form>
        </div>
        {geoError && (
          <div className="flex items-center gap-2 text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-xl p-3">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{geoError}</span>
          </div>
        )}
        {geoResult && (
          <pre className="text-[11px] bg-raised/80 border border-white/[0.06] rounded-xl p-3 overflow-x-auto text-slate-200">
            {JSON.stringify(geoResult, null, 2)}
          </pre>
        )}
      </div>

      {/* Player Career Modal */}
      {selectedPlayer && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setSelectedPlayer(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-2xl bg-panel border border-white/10 p-5 space-y-5 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-white">
                  {selectedPlayer.longName || selectedPlayer.name}
                </h2>
                <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5" />
                    DOB: {formatDob(selectedPlayer.dateOfBirth)}
                  </span>
                  <span>
                    Batting: {formatStyle(selectedPlayer.longBattingStyles || selectedPlayer.battingStyles)}
                  </span>
                  <span>
                    Bowling: {formatStyle(selectedPlayer.longBowlingStyles || selectedPlayer.bowlingStyles)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPlayer(null)}
                aria-label="Close cricketer details"
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {detailLoading ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                Loading career format summary…
              </p>
            ) : detailError ? (
              <p className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 rounded-xl p-3">
                {detailError}
              </p>
            ) : Array.isArray(selectedPlayer.summary) && selectedPlayer.summary.length > 0 ? (
              <div className="space-y-4">
                {selectedPlayer.summary.map((fmt) => (
                  <div
                    key={fmt.format}
                    className="rounded-xl bg-ink/60 border border-white/[0.06] p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2">
                      <Award className="w-4 h-4 text-accent" />
                      <h3 className="text-sm font-bold text-white">{fmt.format}</h3>
                    </div>
                    <div className="grid grid-cols-1 gap-3">
                      <StatSummaryBlock title="Batting" rows={fmt.batting} />
                      <StatSummaryBlock title="Bowling" rows={fmt.bowling} />
                      <StatSummaryBlock title="Fielding" rows={fmt.fielding} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-xs text-slate-400">
                No format career summary available for this cricketer.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
