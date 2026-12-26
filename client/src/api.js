const API_BASE = '';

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
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    err.data = data;
    throw err;
  }
  return data;
}

export function createMatchWebSocket({ matchId, sinceSeq, onMessage, onStatus }) {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  const host = window.location.host;
  const seqParam = sinceSeq !== null && sinceSeq !== undefined ? `&since=${sinceSeq}` : '';
  const url = `${proto}//${host}/ws?matchId=${encodeURIComponent(matchId)}${seqParam}`;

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
