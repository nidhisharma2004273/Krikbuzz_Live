import React, { useEffect, useState, useCallback } from 'react';
import { Target, Lock, CheckCircle2, Clock } from 'lucide-react';
import { apiFetch } from '../api';

const BUCKETS = [
  { id: '0-5', label: '0–5 Runs', desc: 'Tight over' },
  { id: '6-10', label: '6–10 Runs', desc: 'Balanced' },
  { id: '11+', label: '11+ Runs', desc: 'Big over!' },
];

export default function PredictionsPanel({ matchId, matchState, auth, onRequireAuth, onPredictionUpdate }) {
  const [predictions, setPredictions] = useState([]);
  const [selectedBucket, setSelectedBucket] = useState('6-10');
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const currentInnings = matchState?.scoreboard?.innings || 1;
  const currentOver = matchState?.scoreboard?.currentOver || 1;
  const ballsInOver = matchState?.scoreboard?.ballsInCurrentOver || 0;
  const oversLimit = matchState?.match?.oversLimit || 20;

  // Next open over: if currentOver hasn't started (0 balls bowled), it's open; otherwise next over!
  const targetOver =
    ballsInOver === 0 ? currentOver : Math.min(oversLimit, currentOver + 1);
  const isOverAlreadyStarted = ballsInOver > 0 && targetOver === currentOver;

  const loadPredictions = useCallback(async () => {
    if (!auth?.token) {
      setPredictions([]);
      return;
    }
    try {
      const data = await apiFetch(`/api/matches/${matchId}/predictions`);
      setPredictions(data.predictions || []);
    } catch {
      // ignore
    }
  }, [matchId, auth?.token]);

  useEffect(() => {
    loadPredictions();
  }, [loadPredictions, currentOver, ballsInOver]);

  const existingForTarget = predictions.find(
    (p) => p.innings === currentInnings && p.over_num === targetOver
  );

  async function handlePredict(e) {
    e.preventDefault();
    if (!auth?.token) {
      onRequireAuth();
      return;
    }
    setLoading(true);
    setFeedback(null);
    try {
      await apiFetch(`/api/matches/${matchId}/predictions`, {
        method: 'POST',
        body: JSON.stringify({
          innings: currentInnings,
          over: targetOver,
          bucket: selectedBucket,
        }),
      });
      setFeedback({
        type: 'success',
        text: `Locked in "${selectedBucket}" for Innings ${currentInnings}, Over ${targetOver}!`,
      });
      await loadPredictions();
      if (onPredictionUpdate) onPredictionUpdate();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="bg-panel border border-white/[0.06] rounded-2xl p-4 sm:p-5 shadow-xl space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-amber-400" />
          <h3 className="text-sm font-semibold text-white">Over Predictor</h3>
        </div>
        <span className="text-[11px] px-2.5 py-0.5 rounded-full bg-amber-500/15 text-amber-300 font-medium">
          10 pts exact · 3 pts adjacent
        </span>
      </div>

      <div className="bg-raised rounded-xl p-3 border border-white/[0.06] flex items-center justify-between text-xs">
        <div>
          <span className="text-slate-400">Predicting for </span>
          <strong className="text-white">
            Innings {currentInnings} · Over {targetOver}
          </strong>
        </div>
        {isOverAlreadyStarted ? (
          <span className="inline-flex items-center gap-1 text-rose-400 font-medium">
            <Lock className="w-3.5 h-3.5" /> Locked
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-emerald-400 font-medium">
            <Clock className="w-3.5 h-3.5" /> Open
          </span>
        )}
      </div>

      {existingForTarget ? (
        <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-xl p-3 text-xs text-emerald-300 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>
            Your pick for Over {targetOver}:{' '}
            <strong className="text-white">{existingForTarget.bucket}</strong> (
            {existingForTarget.status === 'scored'
              ? `${existingForTarget.points} pts earned`
              : 'Waiting for over to finish'}
            )
          </span>
        </div>
      ) : (
        <form onSubmit={handlePredict} className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {BUCKETS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => setSelectedBucket(b.id)}
                className={`p-2.5 rounded-xl border text-center transition cursor-pointer ${
                  selectedBucket === b.id
                    ? 'bg-accent/20 border-accent text-white shadow-sm'
                    : 'bg-raised border-white/10 text-slate-300 hover:border-white/25'
                }`}
              >
                <div className="text-xs font-bold">{b.label}</div>
                <div className="text-[10px] text-slate-400 mt-0.5">{b.desc}</div>
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={loading || isOverAlreadyStarted}
            className="w-full py-2 rounded-xl bg-accent hover:bg-accent-hi disabled:opacity-50 text-ink text-xs font-semibold transition cursor-pointer"
          >
            {auth?.token
              ? loading
                ? 'Submitting...'
                : `Lock Prediction for Over ${targetOver}`
              : 'Sign in to Predict'}
          </button>
        </form>
      )}

      {feedback && (
        <div
          role="alert"
          className={`text-xs rounded-xl px-3 py-2 border ${
            feedback.type === 'success'
              ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
              : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Prediction History */}
      {predictions.length > 0 && (
        <div className="pt-2 border-t border-white/[0.06]">
          <div className="text-[11px] font-semibold text-slate-400 mb-2">
            Your Recent Predictions
          </div>
          <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
            {predictions.slice(0, 6).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between text-xs bg-raised px-3 py-1.5 rounded-lg"
              >
                <span className="text-slate-300">
                  Inn {p.innings} · Ov {p.over_num} →{' '}
                  <strong className="text-white">{p.bucket}</strong>
                </span>
                <span
                  className={`font-bold ${
                    p.status === 'pending'
                      ? 'text-slate-400'
                      : p.points === 10
                      ? 'text-emerald-400'
                      : p.points === 3
                      ? 'text-amber-400'
                      : 'text-rose-400'
                  }`}
                >
                  {p.status === 'pending' ? 'Pending' : `+${p.points} pts`}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
