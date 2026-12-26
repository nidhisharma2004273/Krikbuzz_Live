import React from 'react';

export default function BallChip({ ball }) {
  if (!ball) return null;

  let label = String(ball.runs_batsman);
  let cls = 'bg-raised text-slate-300 border-white/10';

  if (ball.is_wicket) {
    label = 'W';
    cls = 'bg-rose-600 text-white border-rose-400/40 shadow-rose-600/30 shadow-sm';
  } else if (ball.extra_type === 'wide') {
    label = ball.total_runs > 1 ? `${ball.total_runs}Wd` : 'Wd';
    cls = 'bg-purple-600/90 text-white border-purple-400/40';
  } else if (ball.extra_type === 'noball') {
    label = ball.total_runs > 1 ? `${ball.total_runs}Nb` : 'Nb';
    cls = 'bg-purple-600/90 text-white border-purple-400/40';
  } else if (ball.runs_batsman === 6) {
    label = '6';
    cls = 'bg-emerald-600 text-white border-emerald-400/40 shadow-emerald-600/30 shadow-sm';
  } else if (ball.runs_batsman === 4) {
    label = '4';
    cls = 'bg-blue-600 text-white border-blue-400/40 shadow-blue-600/30 shadow-sm';
  } else if (ball.runs_batsman === 0) {
    label = '•';
    cls = 'bg-raised text-slate-400 border-white/10';
  } else {
    cls = 'bg-amber-600/85 text-white border-amber-400/30';
  }

  return (
    <span
      title={`${ball.display_over}: ${ball.commentary}`}
      className={`inline-flex items-center justify-center w-7 h-7 rounded-full text-[11px] font-bold border shrink-0 transition-transform hover:scale-110 ${cls}`}
    >
      {label}
    </span>
  );
}
