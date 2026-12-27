
const express = require('express');

const router = express.Router();

const BASE_URL = (
  process.env.HIGHLIGHTLY_BASE_URL || 'https://cricket.highlightly.net'
).replace(/\/+$/, '');

const API_KEY = process.env.HIGHLIGHTLY_API_KEY;

const CACHE_TTL = Number(process.env.HIGHLIGHTLY_CACHE_MS || 300000);
const cache = new Map();

function getCached(key, { allowStale = false } = {}) {
  const item = cache.get(key);
  if (!item) return null;

  if (Date.now() - item.createdAt > CACHE_TTL) {
    if (allowStale) return item.data;
    return null;
  }

  return item.data;
}

function setCached(key, data) {
  cache.set(key, {
    data,
    createdAt: Date.now(),
  });
}

async function highlightlyRequest(path, params = {}) {
  if (!API_KEY) {
    const error = new Error('HIGHLIGHTLY_API_KEY is not configured');
    error.status = 503;
    throw error;
  }

  const url = new URL(`${BASE_URL}${path}`);

  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') {
      url.searchParams.set(key, String(value));
    }
  });

  const response = await fetch(url, {
    method: 'GET',
    headers: {
      'x-rapidapi-key': API_KEY,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(12000),
  });

  const remaining = response.headers.get(
    'x-ratelimit-requests-remaining'
  );

  const rawText = await response.text();

  let data;

  try {
    data = rawText ? JSON.parse(rawText) : {};
  } catch {
    data = { message: rawText };
  }

  if (!response.ok) {
    const error = new Error(
      data.message ||
      data.error ||
      `Highlightly API returned HTTP ${response.status}`
    );

    error.status = response.status;
    error.remainingRequests = remaining;
    throw error;
  }

  return {
    data,
    remainingRequests: remaining,
  };
}

// GET /api/provider/health
router.get('/health', (req, res) => {
  res.json({
    provider: 'Highlightly',
    configured: Boolean(API_KEY),
    baseUrl: BASE_URL,
  });
});

// GET /api/provider/matches?date=2026-12-27
// GET /api/provider/matches?leagueName=Indian Premier League
router.get('/matches', async (req, res) => {
  try {
    const {
      date,
      leagueName,
      leagueId,
      homeTeamName,
      awayTeamName,
      countryCode,
      timezone,
      limit = 50,
      offset = 0,
    } = req.query;

    // Highlightly requires at least one primary filter.
    if (
      !date &&
      !leagueName &&
      !leagueId &&
      !homeTeamName &&
      !awayTeamName &&
      !countryCode
    ) {
      return res.status(400).json({
        error: 'Provide date, leagueName, leagueId, homeTeamName, awayTeamName or countryCode',
      });
    }

    if (date && !/^\d{4}-\d{2}-\d{2}$/.test(String(date))) {
      return res.status(400).json({
        error: 'date must use YYYY-MM-DD format',
      });
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 50, 1), 100);
    const safeOffset = Math.max(Number(offset) || 0, 0);

    const params = {
      date,
      leagueName,
      leagueId,
      homeTeamName,
      awayTeamName,
      countryCode,
      timezone,
      limit: safeLimit,
      offset: safeOffset,
    };

    const cacheKey = `matches:${JSON.stringify(params)}`;
    const cached = getCached(cacheKey);

    if (cached) {
      return res.json({
        ...cached,
        cached: true,
      });
    }

    const result = await highlightlyRequest('/matches', params);

    const payload = {
      provider: 'Highlightly',
      matches: result.data.data || [],
      pagination: result.data.pagination || null,
      plan: result.data.plan || null,
      remainingRequests: result.remainingRequests,
      fetchedAt: new Date().toISOString(),
      cached: false,
    };

    setCached(cacheKey, payload);

    // Persist latest snapshot in MongoDB so live data survives restarts and rate-limit windows
    const ProviderCache = req.app?.locals?.db?.models?.ProviderCache;
    if (ProviderCache) {
      ProviderCache.updateOne(
        { key: cacheKey },
        { $set: { payload, updated_at: new Date().toISOString() } },
        { upsert: true }
      ).catch(() => {});
    }

    return res.json(payload);
  } catch (error) {
    console.error('Highlightly matches error:', error.message);

    const cacheKey = `matches:${JSON.stringify({
      date: req.query.date,
      leagueName: req.query.leagueName,
      leagueId: req.query.leagueId,
      homeTeamName: req.query.homeTeamName,
      awayTeamName: req.query.awayTeamName,
      countryCode: req.query.countryCode,
      timezone: req.query.timezone,
      limit: Math.min(Math.max(Number(req.query.limit) || 50, 1), 100),
      offset: Math.max(Number(req.query.offset) || 0, 0),
    })}`;

    // Serve last good in-memory or MongoDB cached response if provider rate-limits (429) or fails
    const stale = getCached(cacheKey, { allowStale: true });
    if (stale) {
      return res.json({ ...stale, cached: true, stale: true });
    }

    const ProviderCache = req.app?.locals?.db?.models?.ProviderCache;
    if (ProviderCache) {
      try {
        const saved =
          (await ProviderCache.findOne({ key: cacheKey }).lean()) ||
          (await ProviderCache.findOne({ key: /^matches:/ }).sort({ updated_at: -1 }).lean());
        if (saved?.payload) {
          setCached(cacheKey, saved.payload);
          return res.json({ ...saved.payload, cached: true, stale: true });
        }
      } catch {
        // ignore fallback read error
      }
    }

    return res.status(
      error.status === 429 ? 429 :
      error.status === 503 ? 503 : 502
    ).json({
      error: 'Unable to fetch cricket matches',
      details: error.message,
      remainingRequests: error.remainingRequests ?? null,
    });
  }
});

// GET /api/provider/matches/:matchId
router.get('/matches/:matchId', async (req, res) => {
  try {
    const matchId = String(req.params.matchId);

    if (!/^\d+$/.test(matchId)) {
      return res.status(400).json({
        error: 'Invalid Highlightly match ID',
      });
    }

    const cacheKey = `match:${matchId}`;
    const cached = getCached(cacheKey);

    if (cached) {
      return res.json({
        ...cached,
        cached: true,
      });
    }

    const result = await highlightlyRequest(
      `/matches/${encodeURIComponent(matchId)}`
    );

    // Documentation shows the detail response as a match object.
    // Handle an array wrapper too, if returned by the provider.
    const match = Array.isArray(result.data)
      ? result.data[0]
      : result.data;

    if (!match || !match.id) {
      return res.status(404).json({
        error: 'Match details not found',
      });
    }

    const payload = {
      provider: 'Highlightly',
      match,
      remainingRequests: result.remainingRequests,
      fetchedAt: new Date().toISOString(),
      cached: false,
    };

    setCached(cacheKey, payload);

    return res.json(payload);
  } catch (error) {
    console.error('Highlightly match detail error:', error.message);

    return res.status(
      error.status === 429 ? 429 :
      error.status === 503 ? 503 : 502
    ).json({
      error: 'Unable to fetch match details',
      details: error.message,
      remainingRequests: error.remainingRequests ?? null,
    });
  }
});

// GET /api/provider/players?name=Kohli&limit=24&offset=0
router.get('/players', async (req, res) => {
  try {
    const {
      name,
      teamId,
      limit = 24,
      offset = 0,
    } = req.query;

    const safeLimit = Math.min(Math.max(Number(limit) || 24, 1), 100);
    const safeOffset = Math.max(Number(offset) || 0, 0);

    const params = {
      name: name ? String(name).trim() : undefined,
      teamId: teamId ? String(teamId).trim() : undefined,
      limit: safeLimit,
      offset: safeOffset,
    };

    const cacheKey = `players:${JSON.stringify(params)}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    const result = await highlightlyRequest('/players', params);

    const payload = {
      provider: 'Highlightly',
      players: result.data.data || [],
      pagination: result.data.pagination || null,
      remainingRequests: result.remainingRequests,
      fetchedAt: new Date().toISOString(),
      cached: false,
    };

    setCached(cacheKey, payload);
    return res.json(payload);
  } catch (error) {
    console.error('Highlightly players error:', error.message);
    return res.status(
      error.status === 429 ? 429 :
      error.status === 503 ? 503 : 502
    ).json({
      error: 'Unable to fetch cricketers',
      details: error.message,
      remainingRequests: error.remainingRequests ?? null,
    });
  }
});

// GET /api/provider/players/:playerId
router.get('/players/:playerId', async (req, res) => {
  try {
    const playerId = String(req.params.playerId || '').trim();
    if (!playerId || !/^[a-zA-Z0-9_-]+$/.test(playerId)) {
      return res.status(400).json({ error: 'Invalid Highlightly player ID' });
    }

    const cacheKey = `player:${playerId}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    const result = await highlightlyRequest(
      `/players/${encodeURIComponent(playerId)}`
    );

    const player = Array.isArray(result.data) ? result.data[0] : result.data;
    if (!player || !player.id) {
      return res.status(404).json({ error: 'Cricketer details not found' });
    }

    const payload = {
      provider: 'Highlightly',
      player,
      remainingRequests: result.remainingRequests,
      fetchedAt: new Date().toISOString(),
      cached: false,
    };

    setCached(cacheKey, payload);
    return res.json(payload);
  } catch (error) {
    console.error('Highlightly player detail error:', error.message);
    return res.status(
      error.status === 429 ? 429 :
      error.status === 503 ? 503 : 502
    ).json({
      error: 'Unable to fetch cricketer details',
      details: error.message,
      remainingRequests: error.remainingRequests ?? null,
    });
  }
});

// GET /api/provider/highlights?matchId=... OR ?date=YYYY-MM-DD
router.get('/highlights', async (req, res) => {
  try {
    const {
      matchId,
      date,
      leagueName,
      leagueId,
      countryCode,
      limit = 20,
      offset = 0,
    } = req.query;

    if (!matchId && !date && !leagueName && !leagueId && !countryCode) {
      return res.status(400).json({
        error: 'Provide matchId, date, leagueName, leagueId, or countryCode',
      });
    }

    const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
    const safeOffset = Math.max(Number(offset) || 0, 0);
    const params = {
      matchId,
      date,
      leagueName,
      leagueId,
      countryCode,
      limit: safeLimit,
      offset: safeOffset,
    };

    const cacheKey = `highlights:${JSON.stringify(params)}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    const result = await highlightlyRequest('/highlights', params);
    const payload = {
      provider: 'Highlightly',
      highlights: result.data.data || [],
      pagination: result.data.pagination || null,
      remainingRequests: result.remainingRequests,
      fetchedAt: new Date().toISOString(),
      cached: false,
    };

    setCached(cacheKey, payload);
    return res.json(payload);
  } catch (error) {
    console.error('Highlightly highlights error:', error.message);
    return res.status(
      error.status === 429 ? 429 :
      error.status === 503 ? 503 : 502
    ).json({
      error: 'Unable to fetch highlights',
      details: error.message,
      remainingRequests: error.remainingRequests ?? null,
    });
  }
});

// GET /api/provider/highlights/geo-restrictions/:highlightId
router.get('/highlights/geo-restrictions/:highlightId', async (req, res) => {
  try {
    const highlightId = String(req.params.highlightId || '').trim();
    if (!/^\d+$/.test(highlightId)) {
      return res.status(400).json({ error: 'Invalid Highlightly highlight ID' });
    }

    const cacheKey = `geo:${highlightId}`;
    const cached = getCached(cacheKey);
    if (cached) {
      return res.json({ ...cached, cached: true });
    }

    const result = await highlightlyRequest(
      `/highlights/geo-restrictions/${encodeURIComponent(highlightId)}`
    );

    const payload = {
      provider: 'Highlightly',
      highlightId,
      geoRestrictions: result.data,
      remainingRequests: result.remainingRequests,
      fetchedAt: new Date().toISOString(),
      cached: false,
    };

    setCached(cacheKey, payload);
    return res.json(payload);
  } catch (error) {
    console.error('Highlightly geo-restrictions error:', error.message);
    return res.status(
      error.status === 403 ? 403 :
      error.status === 404 ? 404 :
      error.status === 429 ? 429 :
      error.status === 503 ? 503 : 502
    ).json({
      error: 'Unable to fetch highlight geo-restrictions',
      details: error.message,
      remainingRequests: error.remainingRequests ?? null,
    });
  }
});

module.exports = router;
