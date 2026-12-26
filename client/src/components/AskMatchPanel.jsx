import React, { useState } from 'react';
import { Sparkles, Send, Mic, MicOff, Volume2 } from 'lucide-react';
import { apiFetch } from '../api';

const QUICK_QUESTIONS = [
  'Who is the top scorer?',
  'Who is the best bowler?',
  'What is the current score and run rate?',
  'How many sixes and fours have been hit?',
  'What was the last wicket?',
];

export default function AskMatchPanel({ matchId }) {
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([
    {
      role: 'ai',
      text: 'Ask me anything about this match! I only answer from live recorded match data.',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);

  async function askQuestion(qText) {
    const trimmed = (qText || '').trim();
    if (!trimmed) return;
    setHistory((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    setLoading(true);
    try {
      const data = await apiFetch(`/api/matches/${matchId}/ask`, {
        method: 'POST',
        body: JSON.stringify({ question: trimmed }),
      });
      const answer = data.answer || 'No answer available.';
      setHistory((prev) => [...prev, { role: 'ai', text: answer }]);

      if (voiceEnabled && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(new SpeechSynthesisUtterance(answer));
      }
    } catch (err) {
      setHistory((prev) => [
        ...prev,
        { role: 'ai', text: `Error: ${err.message}` },
      ]);
    } finally {
      setLoading(false);
    }
  }

  function handleVoiceInput() {
    const SpeechRecognition =
      window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setHistory((prev) => [
        ...prev,
        {
          role: 'ai',
          text: 'Voice recognition is not supported in this browser. Please type your question.',
        },
      ]);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = 'en-IN';
    recognition.interimResults = false;
    setListening(true);

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript;
      if (transcript) {
        askQuestion(transcript);
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognition.start();
  }

  return (
    <div className="bg-panel border border-white/[0.06] rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col h-[380px]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-accent" />
          <h3 className="text-sm font-semibold text-white">Ask the Match AI</h3>
        </div>
        <button
          type="button"
          onClick={() => setVoiceEnabled((v) => !v)}
          title="Toggle spoken AI answers"
          className={`inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg border transition cursor-pointer ${
            voiceEnabled
              ? 'bg-accent/20 border-accent/40 text-accent'
              : 'bg-raised border-white/10 text-slate-400'
          }`}
        >
          <Volume2 className="w-3.5 h-3.5" />
          {voiceEnabled ? 'Voice On' : 'Voice Off'}
        </button>
      </div>

      {/* Quick question chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-2 mb-2 shrink-0">
        {QUICK_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => askQuestion(q)}
            className="text-[11px] whitespace-nowrap px-2.5 py-1 rounded-full bg-raised hover:bg-raised-2 border border-white/10 text-slate-300 transition cursor-pointer"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Conversation */}
      <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 mb-3">
        {history.map((item, i) => (
          <div
            key={i}
            className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
              item.role === 'user'
                ? 'bg-accent/20 border border-accent/30 text-white ml-8'
                : 'bg-raised border border-white/[0.06] text-slate-200 mr-4'
            }`}
          >
            {item.text}
          </div>
        ))}
        {loading && (
          <div className="text-xs text-slate-400 italic px-2">
            Checking match database...
          </div>
        )}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          askQuestion(question);
        }}
        className="flex items-center gap-2"
      >
        <button
          type="button"
          onClick={handleVoiceInput}
          aria-label="Voice Ask"
          title="Ask with voice"
          className={`p-2 rounded-xl border transition cursor-pointer ${
            listening
              ? 'bg-rose-600 text-white border-rose-400 animate-pulse'
              : 'bg-raised border-white/10 text-slate-300 hover:text-white'
          }`}
        >
          {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        </button>
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about top scorer, run rate, wickets..."
          aria-label="Ask the match question"
          className="flex-1 bg-raised border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent"
        />
        <button
          type="submit"
          disabled={loading}
          aria-label="Submit question"
          className="p-2 rounded-xl bg-accent hover:bg-accent-hi disabled:opacity-50 text-ink transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
