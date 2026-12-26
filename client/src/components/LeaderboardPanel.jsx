import React, { useEffect, useState, useCallback } from 'react';
import { Trophy } from 'lucide-react';
import { apiFetch } from '../api';

export default function LeaderboardPanel({ matchId, auth, refreshKey }) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadLeaderboard = useCallback(async () => {
    try {
      const data = await apiFetch(`/api/matches/${matchId}/leaderboard`);
      setRows(data.leaderboard || []);
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, [matchId]);

  useEffect(() => {
    loadLeaderboard();
  }, [loadLeaderboard, refreshKey]);

  return (
    <div className="bg-panel border border-white/[0.06] rounded-2xl p-4 sm:p-5 shadow-xl">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Trophy className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">Live Leaderboard</h3>
        </div>
        <span className="text-[11px] text-slate-400">{rows.length} fans</span>
      </div>

      {loading ? (
        <div className="py-6 text-center text-xs text-slate-500">Loading rankings...</div>
      ) : rows.length === 0 ? (
        <div className="px-4 py-6 text-center text-xs text-slate-400 bg-raised rounded-xl border border-white/5">
          No predictions scored yet. Be the first fan on the board!
        </div>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {rows.map((row, idx) => {
            const isMe = auth?.user?.id === row.userId;
            return (
              <div
                key={row.userId}
                className={`flex items-center justify-between px-3 py-2 rounded-xl border text-xs ${
                  isMe
                    ? 'bg-accent/15 border-accent/40'
                    : 'bg-raised border-white/[0.05]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                      idx === 0
                        ? 'bg-amber-500 text-slate-950'
                        : idx === 1
                        ? 'bg-slate-300 text-slate-950'
                        : idx === 2
                        ? 'bg-amber-700 text-white'
                        : 'bg-raised-2 text-slate-300'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <div className="truncate">
                    <div className="font-semibold text-white truncate">
                      {row.name} {isMe && <span className="text-accent">(You)</span>}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {row.predictionsCount} picks · {row.exactHits} exact
                    </div>
                  </div>
                </div>
                <div className="font-extrabold text-amber-400 shrink-0">
                  {row.points} pts
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
