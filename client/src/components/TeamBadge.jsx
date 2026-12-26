import React from 'react';

const TEAM_STYLES = {
  IND: { bg: 'from-blue-600 via-sky-500 to-indigo-700', ring: 'ring-blue-400/40', flag: '🇮🇳' },
  AUS: { bg: 'from-amber-400 via-yellow-500 to-amber-600', ring: 'ring-amber-400/40', flag: '🇦🇺' },
  ENG: { bg: 'from-rose-600 via-red-500 to-blue-700', ring: 'ring-rose-400/40', flag: '🏴󠁧󠁢󠁥󠁮󠁧󠁿' },
  SA: { bg: 'from-emerald-500 via-green-600 to-teal-700', ring: 'ring-emerald-400/40', flag: '🇿🇦' },
};

export default function TeamBadge({ short, color, size = 'md' }) {
  const style = TEAM_STYLES[short] || {
    bg: 'from-slate-600 to-slate-800',
    ring: 'ring-white/20',
  };

  const sizeClass =
    size === 'lg'
      ? 'w-12 h-12 text-xs'
      : size === 'sm'
      ? 'w-7 h-7 text-[10px]'
      : 'w-10 h-10 text-xs';

  return (
    <div
      className={`${sizeClass} rounded-full bg-gradient-to-br ${style.bg} ring-2 ${style.ring} flex items-center justify-center font-extrabold tracking-tight text-white shadow-lg shrink-0 select-none`}
      style={color && !TEAM_STYLES[short] ? { background: color } : undefined}
      aria-label={short}
    >
      {short}
    </div>
  );
}
