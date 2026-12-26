import React from 'react';
import BallChip from './BallChip';

export default function CommentaryCard({ balls, matchState, wsStatus }) {
  const recentBalls = balls.slice(-10);
  const feedBalls = [...balls].reverse().slice(0, 30);

  return (
    <section
      aria-label="Ball by Ball Commentary"
      className="bg-panel border border-white/[0.06] rounded-2xl p-5 shadow-xl flex flex-col h-full max-h-[520px]"
    >
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-semibold text-slate-200">Commentary</h3>
        <span
          className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2 py-0.5 rounded-full ${
            wsStatus === 'connected'
              ? 'bg-emerald-500/15 text-emerald-400'
              : 'bg-amber-500/15 text-amber-400'
          }`}
        >
          <span
            className={`w-1.5 h-1.5 rounded-full ${
              wsStatus === 'connected' ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'
            }`}
          />
          {wsStatus === 'connected' ? 'Live WS' : 'Reconnecting'}
        </span>
      </div>

      {/* Colored Ball Chips Strip */}
      <div className="flex shrink-0 items-center gap-1.5 overflow-x-auto pb-3 mb-3 border-b border-white/[0.07]">
        {recentBalls.length === 0 ? (
          <span className="text-xs text-slate-500">No deliveries yet</span>
        ) : (
          recentBalls.map((b) => <BallChip key={b.seq} ball={b} />)
        )}
      </div>

      {/* Commentary Feed */}
      <div className="flex-1 overflow-y-auto space-y-3 pr-1">
        {feedBalls.length === 0 ? (
          <div className="text-center text-xs text-slate-500 py-10">
            Waiting for the first delivery...
          </div>
        ) : (
          feedBalls.map((b) => {
            const isOverEnd = b.is_legal && b.ball_in_over === 6;
            const inn =
              b.innings === 2 ? matchState?.innings2 : matchState?.innings1;
            const ovSummary = inn?.overHistory?.find(
              (o) => o.over === b.over_num
            );

            return (
              <div key={b.seq} className="space-y-2">
                {isOverEnd && ovSummary && (
                  <div className="bg-raised border border-white/[0.07] rounded-xl p-2.5 text-center">
                    <div className="text-[11px] font-semibold text-slate-300">
                      End of {b.over_num} over{b.over_num > 1 ? 's' : ''} ({ovSummary.runs} runs)
                    </div>
                    <div className="mt-1 flex items-center justify-center gap-4 text-xs font-bold text-white">
                      <span>
                        {inn?.battingShort} {ovSummary.cumulativeRuns}
                      </span>
                      <span className="text-slate-400 font-normal">
                        CRR: {inn?.runRate}
                      </span>
                    </div>
                  </div>
                )}

                <div className="flex items-start gap-3 text-xs leading-relaxed">
                  <span
                    className={`font-bold tabular-nums shrink-0 mt-0.5 ${
                      b.is_wicket
                        ? 'text-rose-400'
                        : b.runs_batsman === 6
                        ? 'text-emerald-400'
                        : b.runs_batsman === 4
                        ? 'text-blue-400'
                        : 'text-slate-400'
                    }`}
                  >
                    {b.display_over}
                  </span>
                  <p className="text-slate-300">
                    <span className="font-semibold text-white">
                      {b.bowler} to {b.batsman},{' '}
                      {b.is_wicket
                        ? 'OUT!'
                        : b.extra_type
                        ? b.extra_type.toUpperCase()
                        : b.runs_batsman === 0
                        ? 'Dot'
                        : b.runs_batsman === 4
                        ? 'Four'
                        : b.runs_batsman === 6
                        ? 'Six'
                        : `${b.runs_batsman} run${b.runs_batsman > 1 ? 's' : ''}`}
                    </span>{' '}
                    <span className="text-slate-400 block mt-0.5">
                      {b.commentary.replace(/^\d+\.\d+\s+[^,]+,\s*/, '')}
                    </span>
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </section>
  );
}
