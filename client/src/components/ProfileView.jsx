import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw, StepForward } from 'lucide-react';
import { apiFetch } from '../api';
import ProfileFields, { Field, inputClass } from './ProfileFields';
import { Avatar } from './UserMenu';

function toForm(user) {
  return {
    name: user.name,
    phone_number: user.phone_number || '',
    gender: user.gender || '',
    date_of_birth: user.date_of_birth || '',
  };
}

function ProfileForm({ user, onSaved }) {
  const [values, setValues] = useState(() => toForm(user));
  const [status, setStatus] = useState(null); // { ok, text }
  const [saving, setSaving] = useState(false);

  // The stored session may be refreshed from the server after this form opens.
  useEffect(() => setValues(toForm(user)), [user]);

  function change(key, value) {
    setValues((v) => ({ ...v, [key]: value }));
    setStatus(null);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    try {
      const data = await apiFetch('/api/auth/me', {
        method: 'PATCH',
        body: JSON.stringify(values),
      });
      onSaved(data);
      setStatus({ ok: true, text: 'Profile updated.' });
    } catch (err) {
      setStatus({ ok: false, text: err.message });
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="bg-raised/50 p-4 rounded-xl space-y-4">
      <Field label="Full name">
        <input
          type="text"
          required
          maxLength={60}
          autoComplete="name"
          value={values.name}
          onChange={(e) => change('name', e.target.value)}
          className={inputClass}
        />
      </Field>
      <ProfileFields values={values} onChange={change} />
      {status && (
        <p
          role={status.ok ? 'status' : 'alert'}
          className={`text-xs ${status.ok ? 'text-accent' : 'text-rose-300'}`}
        >
          {status.text}
        </p>
      )}
      <button
        type="submit"
        disabled={saving}
        className="px-5 py-2.5 rounded-full bg-accent hover:bg-accent-hi disabled:opacity-50 text-ink text-xs font-bold cursor-pointer"
      >
        {saving ? 'Saving...' : 'Save changes'}
      </button>
    </form>
  );
}

export default function ProfileView({
  auth,
  onProfileSaved,
  wicketAlerts,
  toggleWicketAlerts,
  selectedMatchId,
  handleAdminSim,
  handleLogout,
}) {
  if (!auth?.user) return null;
  return (
    <div className="max-w-xl mx-auto bg-panel border border-white/[0.06] rounded-2xl p-6 shadow-xl">
      <h2 className="text-lg font-bold text-white mb-4">User Profile</h2>
      <div className="space-y-4">
        <div className="flex items-center gap-3 bg-raised p-4 rounded-xl">
          <Avatar name={auth.user.name} className="w-11 h-11 text-sm" />
          <div className="flex-1 min-w-0">
            <div className="truncate font-bold text-white">{auth.user.name}</div>
            <div className="truncate text-xs text-slate-400">{auth.user.email}</div>
          </div>
          <span
            className={`text-xs font-bold uppercase px-2.5 py-1 rounded-full ${
              auth.user.role === 'admin'
                ? 'bg-amber-500/20 text-amber-300'
                : 'bg-accent/20 text-accent'
            }`}
          >
            {auth.user.role}
          </span>
        </div>

        <ProfileForm user={auth.user} onSaved={onProfileSaved} />

        <div className="flex items-center justify-between bg-raised p-4 rounded-xl text-xs">
          <span className="text-slate-300">
            Browser Wicket Push Alerts
          </span>
          <button
            type="button"
            onClick={toggleWicketAlerts}
            className={`px-3 py-1.5 rounded-lg font-semibold cursor-pointer ${
              wicketAlerts
                ? 'bg-emerald-600 text-white'
                : 'bg-raised-2 text-slate-300'
            }`}
          >
            {wicketAlerts ? 'Enabled' : 'Enable'}
          </button>
        </div>

        {auth.user.role === 'admin' && (
          <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl p-4 space-y-3">
            <div className="text-xs font-bold text-amber-300">
              Admin Match Simulator Controls ({selectedMatchId})
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleAdminSim('step')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hi text-ink text-xs font-semibold cursor-pointer"
              >
                <StepForward className="w-3.5 h-3.5" /> Step Ball
              </button>
              <button
                type="button"
                onClick={() => handleAdminSim('pause')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-raised hover:bg-raised-2 text-slate-200 text-xs font-semibold cursor-pointer"
              >
                <Pause className="w-3.5 h-3.5" /> Pause
              </button>
              <button
                type="button"
                onClick={() => handleAdminSim('resume')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold cursor-pointer"
              >
                <Play className="w-3.5 h-3.5" /> Resume
              </button>
              <button
                type="button"
                onClick={() => handleAdminSim('reset')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Reset Match
              </button>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={handleLogout}
          className="w-full py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/30 text-rose-300 text-xs font-semibold cursor-pointer"
        >
          Sign Out
        </button>
      </div>
    </div>
  );
}
