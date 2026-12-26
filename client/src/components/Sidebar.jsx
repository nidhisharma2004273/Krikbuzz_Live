import React from 'react';
import { Lock, X } from 'lucide-react';
import { NAV_GROUPS, isProtected } from '../routes';

export function Brand({ onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center gap-2.5 font-display font-extrabold text-lg text-white cursor-pointer"
    >
      <svg viewBox="0 0 32 32" className="w-8 h-8" aria-hidden="true">
        <circle cx="16" cy="16" r="16" fill="var(--color-accent)" />
        <g fill="none" stroke="var(--color-ink)" strokeWidth="2">
          <path d="M11 2.5c4 8 4 19 0 27M21 2.5c-4 8-4 19 0 27" />
          <path d="M16 6v20" strokeDasharray="2 2.5" />
        </g>
      </svg>
      Krikbuzz
    </button>
  );
}

function NavList({ page, liveCount, signedIn, onNavigate }) {
  return (
    <nav aria-label="Primary" className="flex-1 overflow-y-auto px-3 pb-4 space-y-5">
      {NAV_GROUPS.map((group) => (
        <div key={group.title}>
          <div className="px-3 mb-1.5 text-[11px] text-slate-400">{group.title}</div>
          <div className="space-y-0.5">
            {group.items.map(({ id, label, icon: Icon }) => {
              const active = page === id;
              const locked = !signedIn && isProtected(id);
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onNavigate(id)}
                  aria-current={active ? 'page' : undefined}
                  title={locked ? 'Sign in to open' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] text-left transition cursor-pointer ${
                    active
                      ? 'bg-accent/15 text-accent font-semibold'
                      : 'text-slate-300 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1 truncate">{label}</span>
                  {id === 'live' && liveCount > 0 && (
                    <span className="px-1.5 rounded bg-rose-600 text-[10px] font-bold text-white">
                      {liveCount}
                    </span>
                  )}
                  {locked && <Lock className="w-3 h-3 text-slate-500" />}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

export default function Sidebar({ mobileOpen, onCloseMobile, ...nav }) {
  const go = (id) => {
    onCloseMobile();
    nav.onNavigate(id);
  };
  return (
    <>
      <aside className="hidden lg:flex w-56 shrink-0 flex-col sticky top-0 h-screen bg-panel border-r border-white/[0.06]">
        <div className="px-5 py-5">
          <Brand onClick={() => go('home')} />
        </div>
        <NavList {...nav} onNavigate={go} />
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden bg-black/70 flex">
          <div className="w-64 h-full bg-panel border-r border-white/10 flex flex-col">
            <div className="flex items-center justify-between px-5 py-5">
              <Brand onClick={() => go('home')} />
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close menu"
                className="p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <NavList {...nav} onNavigate={go} />
          </div>
          <div className="flex-1" onClick={onCloseMobile} />
        </div>
      )}
    </>
  );
}
