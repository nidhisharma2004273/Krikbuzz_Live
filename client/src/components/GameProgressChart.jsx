import React, { useState } from 'react';
import { TrendingUp } from 'lucide-react';

export default function GameProgressChart({ innings1, innings2, match }) {
  const [mode, setMode] = useState('cumulative'); // 'cumulative' | 'perOver'

  const inn1Overs = innings1?.overHistory || [];
  const inn2Overs = innings2?.overHistory || [];
  const maxOvers = Math.max(match?.oversLimit || 20, inn1Overs.length, inn2Overs.length, 6);

  const allValues =
    mode === 'cumulative'
      ? [
          ...inn1Overs.map((o) => o.cumulativeRuns),
          ...inn2Overs.map((o) => o.cumulativeRuns),
          20,
        ]
      : [...inn1Overs.map((o) => o.runs), ...inn2Overs.map((o) => o.runs), 12];

  const maxY = Math.max(...allValues, 10);
  const width = 620;
  const height = 185;
  const padL = 36;
  const padR = 18;
  const padT = 16;
  const padB = 26;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (over) => padL + (over / maxOvers) * plotW;
  const toY = (val) => padT + plotH - (val / maxY) * plotH;

  const buildPath = (overs) => {
    if (!overs.length) return '';
    const pts = [{ over: 0, val: 0 }].concat(
      overs.map((o) => ({
        over: o.over,
        val: mode === 'cumulative' ? o.cumulativeRuns : o.runs,
      }))
    );
    return pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.over).toFixed(1)} ${toY(p.val).toFixed(1)}`)
      .join(' ');
  };

  const inn1Path = buildPath(inn1Overs);
  const inn2Path = buildPath(inn2Overs);
  const latestInn1 = inn1Overs[inn1Overs.length - 1];
  const latestInn2 = inn2Overs[inn2Overs.length - 1];

  return (
    <section
      aria-label="Game Progress Chart"
      className="bg-panel border border-white/[0.06] rounded-2xl p-4 sm:p-5 shadow-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="w-4 h-4 text-blue-400" />
          <h3 className="text-sm font-semibold text-slate-200">Game Progress</h3>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-3 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" />
              {match?.teamA?.short || 'Team A'}
            </span>
            {inn2Overs.length > 0 && (
              <span className="flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
                {match?.teamB?.short || 'Team B'}
              </span>
            )}
          </div>

          <select
            aria-label="Chart mode"
            value={mode}
            onChange={(e) => setMode(e.target.value)}
            className="bg-raised text-slate-200 text-xs rounded-lg px-2.5 py-1.5 border border-white/10 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <option value="cumulative">runs comparison</option>
            <option value="perOver">runs per over</option>
          </select>
        </div>
      </div>

      <div className="relative w-full overflow-hidden">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-44 sm:h-48">
          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
            const y = padT + plotH * (1 - frac);
            const labelVal = Math.round(maxY * frac);
            return (
              <g key={frac}>
                <line
                  x1={padL}
                  y1={y}
                  x2={width - padR}
                  y2={y}
                  stroke="rgba(255,255,255,0.06)"
                  strokeDasharray="3 3"
                />
                <text
                  x={padL - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-slate-500 text-[10px]"
                >
                  {labelVal}
                </text>
              </g>
            );
          })}

          {/* Vertical over ticks */}
          {[0, 5, 10, 15, 20].map((ov) => {
            if (ov > maxOvers) return null;
            const x = toX(ov);
            return (
              <g key={ov}>
                <line
                  x1={x}
                  y1={padT}
                  x2={x}
                  y2={height - padB}
                  stroke="rgba(255,255,255,0.04)"
                />
                <text
                  x={x}
                  y={height - 6}
                  textAnchor="middle"
                  className="fill-slate-500 text-[10px]"
                >
                  {ov} ov
                </text>
              </g>
            );
          })}

          {/* Innings 1 line */}
          {inn1Path && (
            <path
              d={inn1Path}
              fill="none"
              stroke="#3b82f6"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Innings 2 line */}
          {inn2Path && (
            <path
              d={inn2Path}
              fill="none"
              stroke="#f59e0b"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Latest points */}
          {latestInn1 && (
            <circle
              cx={toX(latestInn1.over)}
              cy={toY(
                mode === 'cumulative' ? latestInn1.cumulativeRuns : latestInn1.runs
              )}
              r="4.5"
              fill="#3b82f6"
              stroke="#070b09"
              strokeWidth="2"
            />
          )}
          {latestInn2 && (
            <circle
              cx={toX(latestInn2.over)}
              cy={toY(
                mode === 'cumulative' ? latestInn2.cumulativeRuns : latestInn2.runs
              )}
              r="4.5"
              fill="#f59e0b"
              stroke="#070b09"
              strokeWidth="2"
            />
          )}
        </svg>

        {/* Floating summary badge */}
        {(latestInn1 || latestInn2) && (
          <div className="mt-1 flex flex-wrap items-center justify-center gap-3 text-xs bg-raised border border-white/10 rounded-xl px-3 py-2 text-slate-300">
            {latestInn1 && (
              <span>
                <strong className="text-blue-400">{match?.teamA?.short}</strong>:{' '}
                {innings1.runs}/{innings1.wickets} ({innings1.overs} ov, CRR {innings1.runRate})
              </span>
            )}
            {latestInn2 && (
              <span>
                <strong className="text-amber-400">{match?.teamB?.short}</strong>:{' '}
                {innings2.runs}/{innings2.wickets} ({innings2.overs} ov, CRR {innings2.runRate})
              </span>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
