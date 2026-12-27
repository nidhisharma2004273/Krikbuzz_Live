import React, { useEffect, useState, useRef, useCallback } from 'react';
import { Activity, Bell, BellOff, LayoutDashboard, Menu, MessagesSquare, Search, Sparkles, Target, User as UserIcon, X } from 'lucide-react';
import { apiFetch, createMatchWebSocket, getHighlightlyMatches, getStoredAuth, setStoredAuth } from './api';
import { NAV_ITEMS, isProtected, pathFor, readRoute } from './routes';
import Sidebar from './components/Sidebar';
import Dashboard from './components/Dashboard';
import LoginPage from './components/LoginPage';
import MatchCard from './components/MatchCard';
import ProfileView from './components/ProfileView';
import UserMenu from './components/UserMenu';
import ScoreboardCard from './components/ScoreboardCard';
import CommentaryCard from './components/CommentaryCard';
import GameProgressChart from './components/GameProgressChart';
import FullScorecardModal from './components/FullScorecardModal';
import PredictionsPanel from './components/PredictionsPanel';
import LeaderboardPanel from './components/LeaderboardPanel';
import FanChatPanel from './components/FanChatPanel';
import AskMatchPanel from './components/AskMatchPanel';
import CricketersView from './components/CricketersView';
import HighlightlyMatches from './components/HighlightlyMatches';
import Footer from './components/Footer';

const MOBILE_NAV = [
  { id: 'home', label: 'Home', icon: LayoutDashboard },
  { id: 'match', label: 'Match', icon: Activity },
  { id: 'predictions', label: 'Predict', icon: Target },
  { id: 'chat', label: 'Chat', icon: MessagesSquare },
  { id: 'profile', label: 'Profile', icon: UserIcon },
];

function filterMatches(matches, query) {
  const q = query.trim().toLowerCase();
  return matches.filter((m) =>
    [m.title, m.series, m.venue].some((text) => text.toLowerCase().includes(q))
  );
}

export default function App() {
  const [route, setRoute] = useState(readRoute);
  const [rightTab, setRightTab] = useState('predictions'); // 'predictions' | 'chat' | 'ask' | 'leaderboard'
  const [matches, setMatches] = useState([]);
  const [selectedMatchId, setSelectedMatchId] = useState('demo');
  const [matchState, setMatchState] = useState(null);
  const [balls, setBalls] = useState([]);
  const [wsStatus, setWsStatus] = useState('connecting');
  const [searchQuery, setSearchQuery] = useState('');
  const [auth, setAuth] = useState(() => getStoredAuth());
  const [scorecardOpen, setScorecardOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [incomingChat, setIncomingChat] = useState(null);
  const [providerMatches, setProviderMatches] = useState([]);
  const [leaderboardKey, setLeaderboardKey] = useState(0);
  const [wicketAlerts, setWicketAlerts] = useState(false);
  const [wicketToast, setWicketToast] = useState(null);
  const [liveFilter, setLiveFilter] = useState(''); // series or team picked on the dashboard
  const [loadingMatch, setLoadingMatch] = useState(true);
  const [matchError, setMatchError] = useState(null);

  const lastSeqRef = useRef(0);
  const wsRef = useRef(null);
  const wicketAlertsRef = useRef(wicketAlerts);
  wicketAlertsRef.current = wicketAlerts;

  const signedIn = Boolean(auth?.user);

  const saveAuth = useCallback((next) => {
    setStoredAuth(next);
    setAuth(next);
  }, []);

  // On load, refresh the stored user and drop sessions the server no longer accepts.
  useEffect(() => {
    const stored = getStoredAuth();
    if (!stored?.token) return;
    const isCurrent = () => getStoredAuth()?.token === stored.token;
    apiFetch('/api/auth/me')
      .then(({ user }) => {
        if (isCurrent()) saveAuth({ token: stored.token, user });
      })
      .catch((err) => {
        if ([401, 404].includes(err.status) && isCurrent()) saveAuth(null);
      });
  }, [saveAuth]);

  const navigate = useCallback((page, { next = 'home', replace = false } = {}) => {
    const path = pathFor(page, next);
    if (path !== window.location.pathname + window.location.search) {
      window.history[replace ? 'replaceState' : 'pushState'](null, '', path);
      window.scrollTo(0, 0);
    }
    setRoute({ page, next });
  }, []);

  // Guests can only see the dashboard; anything else goes through the login page.
  const goTo = useCallback(
    (page) => {
      if (!signedIn && isProtected(page)) navigate('login', { next: page });
      else navigate(page);
    },
    [signedIn, navigate]
  );

  useEffect(() => {
    const onPop = () => setRoute(readRoute());
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Covers typed URLs, the back button, and moving on after a successful login.
  useEffect(() => {
    if (!signedIn && isProtected(route.page)) {
      navigate('login', { next: route.page, replace: true });
    } else if (signedIn && route.page === 'login') {
      navigate(route.next, { replace: true });
    }
  }, [signedIn, route, navigate]);
  const loadMatches = useCallback(async () => {
    try {
      const data = await apiFetch('/api/matches');
      setMatches(data.matches || []);
    } catch {
      // ignore offline
    }
  }, []);

  const loadMatchFullState = useCallback(async (matchId) => {
    setLoadingMatch(true);
    setMatchError(null);
    try {
      const state = await apiFetch(`/api/matches/${matchId}`);
      setMatchState(state);
      const ballsRes = await apiFetch(`/api/matches/${matchId}/balls?since=0`);
      const loadedBalls = ballsRes.balls || [];
      setBalls(loadedBalls);
      lastSeqRef.current =
        loadedBalls.length > 0 ? loadedBalls[loadedBalls.length - 1].seq : 0;
    } catch (err) {
      setMatchError(err.message);
    } finally {
      setLoadingMatch(false);
    }
  }, []);

  useEffect(() => {
    loadMatches();
    loadMatchFullState(selectedMatchId);
  }, [selectedMatchId, loadMatches, loadMatchFullState]);

  // Load live Highlightly matches for sidebar & browse column
  useEffect(() => {
    let active = true;
    async function loadProvider() {
      try {
        const now = new Date();
        const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
        const date = local.toISOString().slice(0, 10);
        const res = await getHighlightlyMatches({
          date,
          timezone: 'Asia/Kolkata',
          limit: 50,
          offset: 0,
        });
        if (active && Array.isArray(res.matches)) {
          setProviderMatches(res.matches);
        }
      } catch {
        // Provider feed is optional if quota/network is unavailable
      }
    }
    loadProvider();
    const timer = setInterval(loadProvider, 600000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, []);

  // WebSocket with automatic reconnect & since=<seq> replay
  useEffect(() => {
    let cancelled = false;
    let reconnectTimer = null;

    function connect() {
      if (cancelled) return;
      if (wsRef.current) {
        wsRef.current.close();
      }
      // The server replays earlier balls right after connecting; those are not news.
      let alertsFrom = Infinity;
      const ws = createMatchWebSocket({
        matchId: selectedMatchId,
        sinceSeq: lastSeqRef.current,
        onStatus: (status) => {
          setWsStatus(status);
          if (status === 'connected') alertsFrom = Date.now() + 1000;
        },
        onMessage: (msg) => {
          if (msg.type === 'ball' && msg.ball) {
            setBalls((prev) => {
              if (prev.some((b) => b.seq === msg.seq)) return prev;
              const next = [...prev, msg.ball].sort((a, b) => a.seq - b.seq);
              lastSeqRef.current = next[next.length - 1].seq;
              return next;
            });

            // Refresh full match state for accurate batting/bowling/overHistory
            apiFetch(`/api/matches/${selectedMatchId}`)
              .then((st) => {
                setMatchState(st);
                setMatches((prev) =>
                  prev.map((m) =>
                    m.id === st.match.id ? { ...m, ...st.match, scoreboard: st.scoreboard } : m
                  )
                );
              })
              .catch(() => {});

            if (msg.ball.is_wicket && Date.now() >= alertsFrom) {
              const alertMsg = `WICKET! ${msg.ball.dismissed_batsman || msg.ball.batsman} (${msg.ball.wicket_type}) b ${msg.ball.bowler}`;
              setWicketToast(alertMsg);
              setTimeout(() => setWicketToast(null), 4500);
              if (
                wicketAlertsRef.current &&
                'Notification' in window &&
                Notification.permission === 'granted'
              ) {
                new Notification('Krikbuzz Live — WICKET!', { body: alertMsg });
              }
            }
          } else if (msg.type === 'chat' && msg.message) {
            setIncomingChat(msg.message);
          } else if (msg.type === 'prediction_scored') {
            setLeaderboardKey((k) => k + 1);
          } else if (msg.type === 'innings_summary') {
            apiFetch(`/api/matches/${selectedMatchId}`)
              .then((st) => setMatchState(st))
              .catch(() => {});
          }
        },
      });

      ws.onclose = () => {
        setWsStatus('disconnected');
        if (!cancelled) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };
      wsRef.current = ws;
    }

    connect();

    return () => {
      cancelled = true;
      clearTimeout(reconnectTimer);
      if (wsRef.current) wsRef.current.close();
    };
  }, [selectedMatchId]);

  async function toggleWicketAlerts() {
    if (!('Notification' in window)) return;
    if (!wicketAlerts) {
      const perm = await Notification.requestPermission();
      if (perm === 'granted') setWicketAlerts(true);
    } else {
      setWicketAlerts(false);
    }
  }

  async function handleAdminSim(action) {
    try {
      await apiFetch(`/api/matches/${selectedMatchId}/simulate`, {
        method: 'POST',
        body: JSON.stringify({ action }),
      });
      await loadMatchFullState(selectedMatchId);
    } catch (err) {
      alert(err.message);
    }
  }

  function handleLogout() {
    saveAuth(null);
    navigate('home');
  }

  const page = route.page;

  if (page === 'login' || (!signedIn && isProtected(page))) {
    const target = page === 'login' ? route.next : page;
    return (
      <LoginPage
        destination={
          target === 'home' ? null : NAV_ITEMS.find((item) => item.id === target)?.label
        }
        matchState={matchState}
        onSuccess={saveAuth}
        onBack={() => navigate('home')}
      />
    );
  }

  const providerLiveCount = providerMatches.filter(
    (m) => String(m.state?.description || '').toLowerCase() === 'in play'
  ).length;
  const liveCount = matches.filter((m) => m.status === 'live').length + providerLiveCount;
  const searchResults = searchQuery.trim() ? filterMatches(matches, searchQuery) : [];
  const listedMatches = filterMatches(matches, liveFilter);

  function selectMatch(id) {
    setSelectedMatchId(id);
    setSearchQuery('');
    setWicketToast(null);
    window.scrollTo({ top: 0 });
  }

  return (
    <div className="min-h-screen bg-ink text-slate-100 flex">
      <Sidebar
        page={page}
        liveCount={liveCount}
        signedIn={signedIn}
        providerMatches={providerMatches}
        onNavigate={(id) => {
          setLiveFilter('');
          goTo(id);
        }}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col pb-16 lg:pb-0">
        {/* Match ticker */}
        {(matches.length > 0 || providerMatches.length > 0) && (
          <div
            aria-label="Match ticker"
            className="flex items-center gap-2 px-4 sm:px-6 py-2 bg-panel border-b border-white/[0.06] overflow-x-auto"
          >
            {matches.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => selectMatch(m.id)}
                aria-pressed={m.id === selectedMatchId}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap border transition cursor-pointer ${
                  m.id === selectedMatchId
                    ? 'bg-accent/10 border-accent/40 text-white'
                    : 'border-transparent text-slate-300 hover:bg-white/5'
                }`}
              >
                {m.status === 'live' && <span className="w-1.5 h-1.5 rounded-full bg-rose-500" />}
                <span className="font-semibold">
                  {m.teamA.short} v {m.teamB.short}
                </span>
                {m.status === 'live' && m.scoreboard ? (
                  <span className="text-accent font-semibold tabular-nums">
                    {m.scoreboard.battingShort} {m.scoreboard.runs}/{m.scoreboard.wickets} (
                    {m.scoreboard.overs})
                  </span>
                ) : (
                  <span className="capitalize text-slate-400">{m.status}</span>
                )}
              </button>
            ))}

            {providerMatches
              .filter((pm) => pm.state?.teams?.home?.score || pm.state?.teams?.away?.score)
              .slice(0, 6)
              .map((pm) => {
                const isLive = String(pm.state?.description || '').toLowerCase() === 'in play';
                const homeShort = pm.homeTeam?.abbreviation || pm.homeTeam?.name || 'HOME';
                const awayShort = pm.awayTeam?.abbreviation || pm.awayTeam?.name || 'AWAY';
                const homeScore = pm.state?.teams?.home?.score;
                const awayScore = pm.state?.teams?.away?.score;
                return (
                  <button
                    key={`pm-${pm.id}`}
                    type="button"
                    onClick={() => goTo('live')}
                    className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs whitespace-nowrap border border-transparent text-slate-300 hover:bg-white/5 transition cursor-pointer"
                  >
                    {isLive && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />}
                    <span className="font-semibold">
                      {homeShort} v {awayShort}
                    </span>
                    <span className="text-accent font-semibold tabular-nums">
                      {[homeScore, awayScore].filter(Boolean).join(' / ')}
                    </span>
                    <span className="text-slate-400">{pm.state?.description}</span>
                  </button>
                );
              })}
          </div>
        )}

        <header className="sticky top-0 z-20 flex items-center gap-2.5 px-4 sm:px-6 py-3 bg-ink/95 border-b border-white/[0.06]">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="lg:hidden p-2 rounded-xl bg-panel border border-white/10 text-slate-200 cursor-pointer"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setSearchQuery('');
                if (e.key === 'Enter' && searchResults[0]) selectMatch(searchResults[0].id);
              }}
              placeholder="Search matches, teams, venues"
              aria-label="Search matches"
              className="w-full bg-panel border border-white/10 rounded-xl pl-10 pr-3 py-2.5 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-accent"
            />
            {searchQuery.trim() && (
              <div className="absolute inset-x-0 top-full mt-2 p-1.5 rounded-xl bg-raised border border-white/10 shadow-2xl">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2.5 text-xs text-slate-300">No matches found.</p>
                ) : (
                  searchResults.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => selectMatch(m.id)}
                      className="block w-full px-3 py-2 rounded-lg text-left hover:bg-white/5 cursor-pointer"
                    >
                      <span className="block text-xs font-semibold text-white">{m.title}</span>
                      <span className="block text-[11px] text-slate-400">{m.venue}</span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleWicketAlerts}
              title={wicketAlerts ? 'Wicket alerts are on' : 'Turn on wicket alerts'}
              aria-label="Wicket alerts"
              aria-pressed={wicketAlerts}
              className={`p-2.5 rounded-xl border transition cursor-pointer ${
                wicketAlerts
                  ? 'bg-accent/15 border-accent/40 text-accent'
                  : 'bg-panel border-white/10 text-slate-300 hover:text-white'
              }`}
            >
              {wicketAlerts ? <Bell className="w-4 h-4" /> : <BellOff className="w-4 h-4" />}
            </button>

            {signedIn ? (
              <UserMenu
                user={auth.user}
                onProfile={() => goTo('profile')}
                onLogout={handleLogout}
              />
            ) : (
              <button
                type="button"
                onClick={() => goTo('login')}
                className="px-5 py-2.5 rounded-full bg-accent hover:bg-accent-hi text-ink text-xs font-bold transition cursor-pointer"
              >
                Sign in
              </button>
            )}
          </div>
        </header>

        {wicketToast && (
          <div
            role="status"
            className="fixed z-40 right-4 bottom-20 lg:bottom-6 max-w-sm flex items-center gap-3 bg-rose-700 text-white px-4 py-3 rounded-xl text-xs font-semibold shadow-2xl"
          >
            <span>{wicketToast}</span>
            <button
              type="button"
              onClick={() => setWicketToast(null)}
              aria-label="Dismiss"
              className="cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <main className="flex-1 px-4 sm:px-6 pt-5">
          {loadingMatch && !matchState ? (
            <div className="py-20 text-center text-sm text-slate-400">Loading matches...</div>
          ) : matchError || !matchState ? (
            <div className="bg-rose-500/10 border border-rose-500/30 rounded-2xl p-6 text-center text-sm text-rose-300">
              <p>{matchError || 'Match data is unavailable.'}</p>
              <button
                type="button"
                onClick={() => {
                  loadMatches();
                  loadMatchFullState(selectedMatchId);
                }}
                className="mt-3 px-4 py-2 rounded-full border border-rose-300/50 text-xs font-semibold cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : page === 'home' ? (
            <Dashboard
              matches={matches}
              providerMatches={providerMatches}
              matchState={matchState}
              balls={balls}
              wsStatus={wsStatus}
              auth={auth}
              incomingChat={incomingChat}
              leaderboardKey={leaderboardKey}
              onNavigate={goTo}
              onRequireAuth={() => goTo('login')}
              onBrowse={(filter) => {
                setLiveFilter(filter);
                goTo('live');
              }}
              onSelectMatch={selectMatch}
              onScorecard={() => setScorecardOpen(true)}
            />
          ) : page === 'live' ? (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center gap-3">
                <h1 className="text-lg font-bold text-white">All matches</h1>
                {liveFilter && (
                  <button
                    type="button"
                    onClick={() => setLiveFilter('')}
                    aria-label={`Clear filter ${liveFilter}`}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-accent/15 text-accent text-xs font-semibold cursor-pointer"
                  >
                    {liveFilter} <X className="w-3 h-3" />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                {listedMatches.map((m) => (
                  <MatchCard
                    key={m.id}
                    match={m}
                    selected={m.id === selectedMatchId}
                    actionLabel="Open match"
                    onOpen={() => {
                      setSelectedMatchId(m.id);
                      goTo('match');
                    }}
                  />
                ))}
              </div>

              <div className="pt-4 border-t border-white/[0.06]">
                <HighlightlyMatches />
              </div>
            </div>
          ) : page === 'match' ? (
        /* Signature 3-Column Crickiz-inspired Match Centre */
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          {/* Left + Center (8 cols on xl) */}
          <div className="xl:col-span-8 space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <ScoreboardCard
                matchState={matchState}
                onOpenScorecard={() => setScorecardOpen(true)}
              />
              <CommentaryCard
                balls={balls}
                matchState={matchState}
                wsStatus={wsStatus}
              />
            </div>

            <GameProgressChart
              innings1={matchState?.innings1}
              innings2={matchState?.innings2}
              match={matchState?.match}
            />
          </div>

          {/* Right Column (4 cols on xl): Interactive Fan Hub */}
          <div className="xl:col-span-4 space-y-4">
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-panel border border-white/[0.06]">
              {[
                { id: 'predictions', label: 'Predict' },
                { id: 'chat', label: 'Chat' },
                { id: 'ask', label: 'Ask AI' },
                { id: 'leaderboard', label: 'Ranks' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setRightTab(t.id)}
                  className={`py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    rightTab === t.id
                      ? 'bg-accent text-ink'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {rightTab === 'predictions' && (
              <PredictionsPanel
                matchId={selectedMatchId}
                matchState={matchState}
                auth={auth}
                onRequireAuth={() => goTo('login')}
                onPredictionUpdate={() => setLeaderboardKey((k) => k + 1)}
              />
            )}
            {rightTab === 'chat' && (
              <FanChatPanel
                matchId={selectedMatchId}
                auth={auth}
                incomingChat={incomingChat}
                onRequireAuth={() => goTo('login')}
              />
            )}
            {rightTab === 'ask' && <AskMatchPanel matchId={selectedMatchId} />}
            {rightTab === 'leaderboard' && (
              <LeaderboardPanel
                matchId={selectedMatchId}
                auth={auth}
                refreshKey={leaderboardKey}
              />
            )}

            {/* Quick AI Innings Summary Card if available */}
            {matchState?.inningsSummaries?.length > 0 && (
              <div className="bg-panel border border-accent/25 rounded-2xl p-4 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold text-accent">
                  <Sparkles className="w-4 h-4" />
                  AI Innings Highlights
                </div>
                {matchState.inningsSummaries.map((s) => (
                  <div key={s.innings} className="text-xs text-slate-300 space-y-1">
                    <div className="font-semibold text-white">
                      Innings {s.innings}: {s.summary}
                    </div>
                    <ul className="list-disc list-inside text-[11px] text-slate-400">
                      {s.highlights.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
          ) : page === 'commentary' ? (
            <div className="max-w-3xl mx-auto">
              <CommentaryCard
                balls={balls}
                matchState={matchState}
                wsStatus={wsStatus}
              />
            </div>
          ) : page === 'predictions' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 max-w-5xl mx-auto">
              <PredictionsPanel
                matchId={selectedMatchId}
                matchState={matchState}
                auth={auth}
                onRequireAuth={() => goTo('login')}
                onPredictionUpdate={() => setLeaderboardKey((k) => k + 1)}
              />
              <LeaderboardPanel
                matchId={selectedMatchId}
                auth={auth}
                refreshKey={leaderboardKey}
              />
            </div>
          ) : page === 'leaderboard' ? (
            <div className="max-w-2xl mx-auto">
              <LeaderboardPanel
                matchId={selectedMatchId}
                auth={auth}
                refreshKey={leaderboardKey}
              />
            </div>
          ) : page === 'chat' ? (
            <div className="max-w-2xl mx-auto">
              <FanChatPanel
                matchId={selectedMatchId}
                auth={auth}
                incomingChat={incomingChat}
                onRequireAuth={() => goTo('login')}
              />
            </div>
          ) : page === 'ask' ? (
            <div className="max-w-2xl mx-auto">
              <AskMatchPanel matchId={selectedMatchId} />
            </div>
          ) : page === 'players' ? (
            <CricketersView />
          ) : page === 'profile' ? (
            <ProfileView
              auth={auth}
              onProfileSaved={saveAuth}
              wicketAlerts={wicketAlerts}
              toggleWicketAlerts={toggleWicketAlerts}
              selectedMatchId={selectedMatchId}
              handleAdminSim={handleAdminSim}
              handleLogout={handleLogout}
            />
          ) : null}
        </main>

        <Footer
          onNavigate={(id) => {
            setLiveFilter('');
            goTo(id);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }}
          wsStatus={wsStatus}
          liveCount={liveCount}
          matchState={matchState}
        />
      </div>

      <nav
        aria-label="Mobile"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 grid grid-cols-5 py-1.5 bg-panel border-t border-white/10"
      >
        {MOBILE_NAV.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => goTo(id)}
            aria-current={page === id ? 'page' : undefined}
            className={`flex flex-col items-center gap-1 py-1.5 text-[11px] cursor-pointer ${
              page === id ? 'text-accent font-semibold' : 'text-slate-300'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </nav>

      {scorecardOpen && (
        <FullScorecardModal matchState={matchState} onClose={() => setScorecardOpen(false)} />
      )}
    </div>
  );
}
