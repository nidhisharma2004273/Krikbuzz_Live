const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');

export function getStoredAuth() {
  try {
    const raw = localStorage.getItem('krikbuzz_auth');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setStoredAuth(auth) {
  if (!auth) {
    localStorage.removeItem('krikbuzz_auth');
  } else {
    localStorage.setItem('krikbuzz_auth', JSON.stringify(auth));
  }
}

export async function apiFetch(path, options = {}) {
  const auth = getStoredAuth();
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };
  if (auth?.token) {
    headers.Authorization = `Bearer ${auth.token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data.details
      ? `${data.error || 'Request failed'}: ${data.details}`
      : data.error || `Request failed (${res.status})`;
    const err = new Error(msg);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function createMatchWebSocket({ matchId, sinceSeq, onMessage, onStatus }) {
  const seqParam = sinceSeq !== null && sinceSeq !== undefined ? `&since=${sinceSeq}` : '';
  const wsBase = API_BASE
    ? API_BASE.replace(/^http/, 'ws')
    : `${window.location.protocol === 'https:' ? 'wss:' : 'ws:'}//${window.location.host}`;
  const url = `${wsBase}/ws?matchId=${encodeURIComponent(matchId)}${seqParam}`;

  const ws = new WebSocket(url);
  if (onStatus) onStatus('connecting');

  ws.onopen = () => {
    if (onStatus) onStatus('connected');
  };

  ws.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data);
      if (onMessage) onMessage(data);
    } catch {
      // ignore malformed frames
    }
  };

  ws.onclose = () => {
    if (onStatus) onStatus('disconnected');
  };

  ws.onerror = () => {
    if (onStatus) onStatus('error');
  };

  return ws;
}

// Highlightly provider APIs (proxied through our own backend)
export async function getHighlightlyMatches(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  });

  return apiFetch(`/api/provider/matches?${params.toString()}`);
}

export async function getHighlightlyMatchDetails(matchId) {
  if (!matchId) {
    throw new Error('Match ID is required');
  }

  return apiFetch(
    `/api/provider/matches/${encodeURIComponent(matchId)}`
  );
}

export async function getHighlightlyPlayers(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  });

  return apiFetch(`/api/provider/players?${params.toString()}`);
}

export async function getHighlightlyPlayerDetails(playerId) {
  if (!playerId) {
    throw new Error('Player ID is required');
  }

  return apiFetch(
    `/api/provider/players/${encodeURIComponent(playerId)}`
  );
}

export async function getHighlightlyHighlights(filters = {}) {
  const params = new URLSearchParams();

  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      params.set(key, String(value));
    }
  });

  return apiFetch(`/api/provider/highlights?${params.toString()}`);
}

export async function getHighlightlyGeoRestrictions(highlightId) {
  if (!highlightId) {
    throw new Error('Highlight ID is required');
  }

  return apiFetch(
    `/api/provider/highlights/geo-restrictions/${encodeURIComponent(highlightId)}`
  );
}
