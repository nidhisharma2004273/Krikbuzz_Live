import React, { useState } from 'react';
import { ArrowLeft, User } from 'lucide-react';
import { apiFetch } from '../api';
import { Brand } from './Sidebar';
import ProfileFields, { Field, inputClass } from './ProfileFields';

export default function LoginPage({ destination, matchState, onSuccess, onBack }) {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [profile, setProfile] = useState({ phone_number: '', gender: '', date_of_birth: '' });
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const isLogin = mode === 'login';
  const live = matchState?.match.status === 'live' ? matchState : null;

  async function handleSubmit(e) {
    e.preventDefault();
    if (!isLogin && password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const data = await apiFetch(isLogin ? '/api/auth/login' : '/api/auth/signup', {
        method: 'POST',
        body: JSON.stringify(isLogin ? { email, password } : { name, email, password, ...profile }),
      });
      onSuccess(data);
    } catch (err) {
      setError(err.message);
      setLoading(false);
    }
  }

  function fillDemo() {
    setError(null);
    setEmail('fan@krikbuzz.live');
    setPassword('fan123');
  }

  return (
    <div className="min-h-screen bg-ink grid lg:grid-cols-2">
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-[radial-gradient(circle_at_50%_0%,#1d5a38,#0b120e_75%)] p-10">
        <svg
          viewBox="0 0 600 600"
          className="absolute -bottom-48 left-1/2 -translate-x-1/2 w-[130%]"
          aria-hidden="true"
        >
          <g fill="none" stroke="#fff" strokeOpacity="0.1" strokeWidth="2">
            <circle cx="300" cy="300" r="290" />
            <circle cx="300" cy="300" r="165" strokeDasharray="9 9" />
          </g>
        </svg>
        <div className="relative">
          <Brand onClick={onBack} />
        </div>
        <div className="relative">
          <p className="font-display font-extrabold text-4xl xl:text-5xl leading-tight text-white max-w-md">
            Every ball, called by you.
          </p>
          <p className="mt-4 text-sm text-slate-200 max-w-sm">
            Follow live commentary, predict overs and chat with other fans.
          </p>
        </div>
        <div className="relative min-h-16">
          {live && (
            <div className="inline-block rounded-xl bg-ink/80 border border-white/10 px-4 py-3">
              <div className="text-xs text-slate-300">{live.match.title}</div>
              <div className="mt-1 text-lg font-bold tabular-nums text-white">
                {live.scoreboard.battingShort} {live.scoreboard.runs}/{live.scoreboard.wickets}{' '}
                <span className="text-sm font-normal text-slate-300">
                  ({live.scoreboard.overs} ov)
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      <main className="flex flex-col p-5 sm:p-10">
        <button
          type="button"
          onClick={onBack}
          className="self-start inline-flex items-center gap-2 text-xs text-slate-300 hover:text-white cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" /> Back to dashboard
        </button>

        <div className="m-auto w-full max-w-sm py-8">
          <h1 className="font-display font-extrabold text-3xl text-white">
            {isLogin ? 'Sign in' : 'Create your account'}
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            {destination
              ? `You need an account to open ${destination}.`
              : isLogin
                ? 'Use your Krikbuzz fan account.'
                : 'Register to predict overs and chat with fans.'}
          </p>

          <form onSubmit={handleSubmit} className="mt-7 space-y-4">
            {!isLogin && (
              <Field label="Full name">
                <input
                  type="text"
                  required
                  maxLength={60}
                  autoComplete="name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={inputClass}
                />
              </Field>
            )}
            <Field label="Email">
              <input
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={inputClass}
              />
            </Field>
            {!isLogin && (
              <ProfileFields
                values={profile}
                onChange={(key, value) => setProfile((p) => ({ ...p, [key]: value }))}
              />
            )}
            <Field label={isLogin ? 'Password' : 'Password (at least 8 characters)'}>
              <input
                type="password"
                required
                minLength={isLogin ? undefined : 8}
                autoComplete={isLogin ? 'current-password' : 'new-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
              />
            </Field>
            {!isLogin && (
              <Field label="Confirm password">
                <input
                  type="password"
                  required
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className={inputClass}
                />
              </Field>
            )}

            {error && (
              <div
                role="alert"
                className="text-xs bg-rose-500/15 border border-rose-500/30 text-rose-300 px-3 py-2.5 rounded-xl"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-full bg-accent hover:bg-accent-hi disabled:opacity-50 text-ink text-sm font-bold transition cursor-pointer"
            >
              {loading ? 'Please wait...' : isLogin ? 'Sign in' : 'Create account'}
            </button>
          </form>

          <p className="mt-5 text-center text-xs text-slate-300">
            {isLogin ? 'New to Krikbuzz?' : 'Already have an account?'}{' '}
            <button
              type="button"
              onClick={() => {
                setMode(isLogin ? 'signup' : 'login');
                setPassword('');
                setConfirmPassword('');
                setError(null);
              }}
              className="font-semibold text-accent hover:underline cursor-pointer"
            >
              {isLogin ? 'Create an account' : 'Sign in'}
            </button>
          </p>

          {isLogin && (
            <div className="mt-7 pt-5 border-t border-white/10">
              <p className="mb-2.5 text-xs text-slate-400">Or fill in the demo account</p>
              <button
                type="button"
                onClick={fillDemo}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-panel hover:bg-raised border border-white/10 text-xs text-slate-200 cursor-pointer"
              >
                <User className="w-3.5 h-3.5 text-accent" /> Demo fan
              </button>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
