import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, LogOut, User } from 'lucide-react';

export function Avatar({ name, src, className = 'w-8 h-8 text-xs' }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  if (src && !imgError) {
    return (
      <img
        src={src}
        alt={name}
        onError={() => setImgError(true)}
        className={`shrink-0 rounded-full object-cover border border-white/15 bg-raised ${className}`}
      />
    );
  }

  const words = (name || 'U').trim().split(/\s+/);
  const initials = [words[0], words.length > 1 ? words[words.length - 1] : '']
    .map((w) => Array.from(w)[0] || '')
    .join('')
    .toUpperCase();
  return (
    <span
      aria-hidden="true"
      className={`shrink-0 grid place-items-center rounded-full bg-accent text-ink font-bold ${className}`}
    >
      {initials}
    </span>
  );
}

export default function UserMenu({ user, onProfile, onLogout }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const onPointer = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === 'Escape') {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const itemClass =
    'w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-left text-xs hover:bg-white/5 cursor-pointer';

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Account menu for ${user.name}`}
        className="flex items-center gap-2.5 bg-panel hover:bg-raised border border-white/10 rounded-xl px-2 py-1.5 cursor-pointer"
      >
        <Avatar name={user.name} src={user.avatar_url} />
        <span className="hidden sm:block max-w-36 truncate text-xs font-semibold text-white">
          {user.name}
        </span>
        <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-2 w-64 p-1.5 rounded-xl bg-raised border border-white/10 shadow-2xl">
          <div className="flex items-center gap-2.5 px-3 py-2.5 mb-1 border-b border-white/10">
            <Avatar name={user.name} src={user.avatar_url} className="w-8 h-8 text-xs" />
            <div className="min-w-0">
              <div className="truncate text-xs font-semibold text-white">{user.name}</div>
              <div className="truncate text-[11px] text-slate-400">{user.email}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setOpen(false);
              onProfile();
            }}
            className={`${itemClass} text-slate-200`}
          >
            <User className="w-4 h-4" /> My profile
          </button>
          <button type="button" onClick={onLogout} className={`${itemClass} text-rose-300`}>
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      )}
    </div>
  );
}
