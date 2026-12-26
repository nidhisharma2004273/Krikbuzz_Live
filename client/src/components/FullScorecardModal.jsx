import React, { useState } from 'react';
import { X, Sparkles } from 'lucide-react';

export default function FullScorecardModal({ matchState, onClose }) {
  const [tab, setTab] = useState(matchState?.match?.currentInnings || 1);
  if (!matchState) return null;

  const inn = tab === 2 ? matchState.innings2 : matchState.innings1;
  const summary = matchState.inningsSummaries?.find((s) => s.innings === tab);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Full Match Scorecard"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-panel border border-white/10 rounded-2xl w-full max-w-3xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div>
            <h2 className="text-base font-bold text-white">
              {matchState.match.title} — Full Scorecard
            </h2>
            <p className="text-xs text-slate-400">{matchState.match.venue}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close scorecard"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Innings Tabs */}
        <div className="flex gap-2 px-5 pt-3 border-b border-white/10">
          {[1, 2].map((num) => {
            const data = num === 1 ? matchState.innings1 : matchState.innings2;
            return (
              <button
                key={num}
                type="button"
                onClick={() => setTab(num)}
                className={`px-4 py-2 text-xs font-semibold border-b-2 transition cursor-pointer ${
                  tab === num
                    ? 'border-accent text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                {data.battingTeam} ({data.runs}/{data.wickets}, {data.overs} ov)
              </button>
            );
          })}
        </div>

        <div className="p-5 overflow-y-auto space-y-5">
          {/* AI Innings Summary (G2) */}
          {summary && (
            <div className="bg-accent/10 border border-accent/25 rounded-xl p-4">
              <div className="flex items-center gap-2 text-xs font-bold text-accent mb-1.5">
                <Sparkles className="w-4 h-4" />
                AI Innings Summary & 3 Highlights
              </div>
              <p className="text-xs text-slate-200 mb-2">{summary.summary}</p>
              <ul className="space-y-1 text-xs text-slate-300 list-disc list-inside">
                {summary.highlights.map((h, i) => (
                  <li key={i}>{h}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Batting Table */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Batting
            </h3>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-xs text-left">
                <thead className="bg-raised text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3">Batter</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3 text-right">R</th>
                    <th className="py-2.5 px-3 text-right">B</th>
                    <th className="py-2.5 px-3 text-right">4s</th>
                    <th className="py-2.5 px-3 text-right">6s</th>
                    <th className="py-2.5 px-3 text-right">SR</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {inn.batsmen.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-4 text-center text-slate-500">
                        Innings not started yet
                      </td>
                    </tr>
                  ) : (
                    inn.batsmen.map((b) => (
                      <tr key={b.name} className="hover:bg-white/[0.02]">
                        <td className="py-2 px-3 font-semibold text-white">
                          {b.name}
                        </td>
                        <td className="py-2 px-3 text-slate-400">{b.dismissal}</td>
                        <td className="py-2 px-3 text-right font-bold text-white">
                          {b.runs}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {b.balls}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {b.fours}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {b.sixes}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {b.strikeRate}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <div className="mt-2 flex flex-wrap justify-between text-xs text-slate-400 px-1">
              <span>
                Extras: {inn.extras.total} (wd {inn.extras.wide}, nb{' '}
                {inn.extras.noball}, b {inn.extras.bye}, lb {inn.extras.legbye})
              </span>
              <span className="font-semibold text-white">
                Total: {inn.runs}/{inn.wickets} ({inn.overs} ov, CRR {inn.runRate})
              </span>
            </div>
          </div>

          {/* Bowling Table */}
          <div>
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
              Bowling
            </h3>
            <div className="overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full text-xs text-left">
                <thead className="bg-raised text-slate-400">
                  <tr>
                    <th className="py-2.5 px-3">Bowler</th>
                    <th className="py-2.5 px-3 text-right">O</th>
                    <th className="py-2.5 px-3 text-right">M</th>
                    <th className="py-2.5 px-3 text-right">R</th>
                    <th className="py-2.5 px-3 text-right">W</th>
                    <th className="py-2.5 px-3 text-right">Econ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/[0.06]">
                  {inn.bowlers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-4 text-center text-slate-500">
                        No overs bowled yet
                      </td>
                    </tr>
                  ) : (
                    inn.bowlers.map((bw) => (
                      <tr key={bw.name} className="hover:bg-white/[0.02]">
                        <td className="py-2 px-3 font-semibold text-white">
                          {bw.name}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {bw.overs}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {bw.maidens}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {bw.runs}
                        </td>
                        <td className="py-2 px-3 text-right font-bold text-amber-400">
                          {bw.wickets}
                        </td>
                        <td className="py-2 px-3 text-right text-slate-300">
                          {bw.economy}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
