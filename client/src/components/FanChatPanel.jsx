import React, { useEffect, useState, useRef } from 'react';
import { MessageSquare, Send, ShieldAlert } from 'lucide-react';
import { apiFetch } from '../api';

export default function FanChatPanel({ matchId, auth, incomingChat, onRequireAuth }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const bottomRef = useRef(null);

  useEffect(() => {
    apiFetch(`/api/matches/${matchId}/chat`)
      .then((data) => setMessages(data.messages || []))
      .catch(() => {});
  }, [matchId]);

  useEffect(() => {
    if (!incomingChat) return;
    setMessages((prev) => {
      if (prev.some((m) => m.id === incomingChat.id)) return prev;
      return [...prev, incomingChat].slice(-60);
    });
  }, [incomingChat]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleSend(e) {
    e.preventDefault();
    if (!auth?.token) {
      onRequireAuth();
      return;
    }
    if (!text.trim()) return;
    setSending(true);
    setError(null);
    try {
      const data = await apiFetch(`/api/matches/${matchId}/chat`, {
        method: 'POST',
        body: JSON.stringify({ text }),
      });
      setMessages((prev) => {
        if (prev.some((m) => m.id === data.message.id)) return prev;
        return [...prev, data.message].slice(-60);
      });
      setText('');
    } catch (err) {
      setError(err.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="bg-panel border border-white/[0.06] rounded-2xl p-4 sm:p-5 shadow-xl flex flex-col h-[360px]">
      <div className="flex items-center justify-between mb-3">
        <div className="flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-white">Fan Chat</h3>
        </div>
        <span className="text-[10px] text-slate-400">AI Moderated · 5 msg/10s</span>
      </div>

      <div className="flex-1 overflow-y-auto space-y-2 pr-1 mb-3">
        {messages.length === 0 ? (
          <div className="text-center text-xs text-slate-500 py-10">
            No messages yet. Cheer for your team!
          </div>
        ) : (
          messages.map((m) => {
            const isMe = auth?.user?.id === m.user_id;
            return (
              <div
                key={m.id}
                className={`rounded-xl px-3 py-2 text-xs ${
                  isMe
                    ? 'bg-accent/20 border border-accent/30 ml-6'
                    : 'bg-raised border border-white/[0.05] mr-4'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className="font-semibold text-slate-200">
                    {m.user_name}
                    {m.user_role === 'admin' && (
                      <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                        ADMIN
                      </span>
                    )}
                  </span>
                  <span className="text-[10px] text-slate-500">
                    {new Date(m.created_at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
                <p className="text-slate-300 break-words">{m.text}</p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div
          role="alert"
          className="mb-2 flex items-center gap-1.5 text-[11px] bg-rose-500/15 border border-rose-500/30 text-rose-300 px-2.5 py-1.5 rounded-lg"
        >
          <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSend} className="flex items-center gap-2">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={auth?.token ? 'Say something to fans...' : 'Sign in to join chat'}
          aria-label="Chat message"
          className="flex-1 bg-raised border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-accent"
        />
        <button
          type="submit"
          disabled={sending}
          aria-label="Send message"
          className="p-2 rounded-xl bg-accent hover:bg-accent-hi disabled:opacity-50 text-ink transition cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
