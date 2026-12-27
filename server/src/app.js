

const express = require('express');
const cors = require('cors');
const path = require('node:path');
const fs = require('node:fs');
const bcrypt = require('bcryptjs');

const { generateId } = require('./db');
const {
  signToken,
  requireAuth,
  requireAdmin,
  sanitizeUser,
} = require('./auth');
const { validateEmail, validatePassword, validateProfile } = require('./profile');
const { BUCKETS, computeMatchState } = require('./cricketEngine');
const { moderateChatMessage, answerMatchQuestion } = require('./ai');
const highlightlyRoutes = require('./highlightly');

function createApp(db, wsHub, simulator) {
  const app = express();
  app.use(cors());
  app.use(express.json());
  app.use('/api/provider', highlightlyRoutes);

  // Sliding-window rate limiter for fan chat: 5 messages per 10s per user
  const chatRateBuckets = new Map(); // userId -> number[] (timestamps)

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  function isPhoneTaken(phoneNumber, exceptUserId = '') {
    if (!phoneNumber) return false;
    return Boolean(
      db
        .prepare('SELECT id FROM users WHERE phone_number = ? AND id != ?')
        .get(phoneNumber, exceptUserId)
    );
  }

  // Auth: Signup (always assigns 'fan' role on server)
  app.post('/api/auth/signup', (req, res) => {
    const { email, password, name } = req.body || {};
    if (!email || !password || !name) {
      return res
        .status(400)
        .json({ error: 'email, password, and name are required' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const { profile, error: profileError } = validateProfile(req.body);
    const error =
      validateEmail(normalizedEmail) || validatePassword(password) || profileError;
    if (error) {
      return res.status(400).json({ error });
    }
    const existing = db
      .prepare('SELECT id FROM users WHERE email = ?')
      .get(normalizedEmail);
    if (existing) {
      return res.status(409).json({ error: 'Email already registered' });
    }
    if (isPhoneTaken(profile.phone_number)) {
      return res.status(409).json({ error: 'Phone number already registered' });
    }

    const user = {
      id: generateId('user'),
      email: normalizedEmail,
      ...profile,
      password_hash: bcrypt.hashSync(String(password), 10),
      role: 'fan',
      created_at: new Date().toISOString(),
    };

    db.prepare(
      `INSERT INTO users (id, email, name, password_hash, role, phone_number, gender, date_of_birth, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      user.id,
      user.email,
      user.name,
      user.password_hash,
      user.role,
      user.phone_number,
      user.gender,
      user.date_of_birth,
      user.created_at
    );

    const safeUser = sanitizeUser(user);
    const token = signToken(safeUser);
    return res.status(201).json({ token, user: safeUser });
  });

  // Auth: Login
  app.post('/api/auth/login', (req, res) => {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'email and password are required' });
    }
    const normalizedEmail = String(email).trim().toLowerCase();
    const user = db
      .prepare('SELECT * FROM users WHERE email = ?')
      .get(normalizedEmail);

    if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const safeUser = sanitizeUser(user);
    const token = signToken(safeUser);
    return res.json({ token, user: safeUser });
  });

  // Auth: Current user profile
  app.get('/api/auth/me', requireAuth, (req, res) => {
    const user = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const stats = db
      .prepare(
        `SELECT COUNT(*) as totalPredictions,
                COALESCE(SUM(points), 0) as totalPoints,
                SUM(CASE WHEN points = 10 THEN 1 ELSE 0 END) as exactHits
         FROM predictions WHERE user_id = ?`
      )
      .get(req.user.id);

    return res.json({ user: sanitizeUser(user), stats });
  });

  // Auth: Update own profile. Email and role cannot be changed here.
  app.patch('/api/auth/me', requireAuth, (req, res) => {
    const user = db
      .prepare('SELECT * FROM users WHERE id = ?')
      .get(req.user.id);
    if (!user) return res.status(404).json({ error: 'User not found' });

    const { profile, error } = validateProfile({ ...user, ...req.body });
    if (error) return res.status(400).json({ error });
    if (isPhoneTaken(profile.phone_number, user.id)) {
      return res.status(409).json({ error: 'Phone number already registered' });
    }

    db.prepare(
      'UPDATE users SET name = ?, phone_number = ?, gender = ?, date_of_birth = ? WHERE id = ?'
    ).run(
      profile.name,
      profile.phone_number,
      profile.gender,
      profile.date_of_birth,
      user.id
    );

    // The token carries the display name used in chat, so issue a fresh one.
    const safeUser = sanitizeUser({ ...user, ...profile });
    return res.json({ token: signToken(safeUser), user: safeUser });
  });

  // Matches list
  app.get('/api/matches', (req, res) => {
    const matches = db.prepare('SELECT * FROM matches').all();
    const enriched = matches.map((m) => {
      const balls = db
        .prepare('SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC')
        .all(m.id);
      const state = computeMatchState(m, balls);
      return {
        ...state.match,
        scoreboard: state.scoreboard,
        lastSeq: state.lastSeq,
      };
    });
    res.json({ matches: enriched });
  });

  // Single match full state
  app.get('/api/matches/:id', (req, res) => {
    const match = db
      .prepare('SELECT * FROM matches WHERE id = ?')
      .get(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    const balls = db
      .prepare('SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC')
      .all(match.id);
    const state = computeMatchState(match, balls);
    const summaries = db
      .prepare(
        'SELECT innings, summary, highlights, created_at FROM innings_summaries WHERE match_id = ? ORDER BY innings ASC'
      )
      .all(match.id)
      .map((s) => ({
        ...s,
        highlights: JSON.parse(s.highlights),
      }));

    return res.json({
      ...state,
      inningsSummaries: summaries,
      simulatorPaused: simulator ? simulator.isPaused(match.id) : false,
    });
  });

  // Balls replay endpoint: GET /api/matches/:id/balls?since=<seq>
  app.get('/api/matches/:id/balls', (req, res) => {
    const match = db
      .prepare('SELECT id FROM matches WHERE id = ?')
      .get(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    const since = Number(req.query.since ?? 0);
    const safeSince = Number.isFinite(since) ? since : 0;
    const balls = db
      .prepare(
        'SELECT * FROM balls WHERE match_id = ? AND seq > ? ORDER BY seq ASC'
      )
      .all(match.id, safeSince);

    return res.json({ balls });
  });

  // Predictions: POST /api/matches/:id/predictions
  app.post('/api/matches/:id/predictions', requireAuth, (req, res) => {
    const match = db
      .prepare('SELECT * FROM matches WHERE id = ?')
      .get(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const { innings, over, bucket } = req.body || {};
    const innNum = Number(innings);
    const overNum = Number(over);

    if (![1, 2].includes(innNum)) {
      return res.status(400).json({ error: 'innings must be 1 or 2' });
    }
    if (
      !Number.isInteger(overNum) ||
      overNum < 1 ||
      overNum > match.overs_limit
    ) {
      return res.status(400).json({
        error: `over must be an integer between 1 and ${match.overs_limit}`,
      });
    }
    if (!BUCKETS.includes(bucket)) {
      return res
        .status(400)
        .json({ error: 'bucket must be one of 0-5, 6-10, 11+' });
    }

    if (match.status === 'completed') {
      return res.status(400).json({ error: 'Match is already completed' });
    }

    // Lock check: an over is locked once it has started (any ball bowled in it or past it)
    if (innNum < match.current_innings) {
      return res
        .status(400)
        .json({ error: 'Predictions for past innings are locked' });
    }
    if (innNum === match.current_innings) {
      const startedOrCompleted = db
        .prepare(
          'SELECT COUNT(*) as c FROM balls WHERE match_id = ? AND innings = ? AND over_num >= ?'
        )
        .get(match.id, innNum, overNum).c;

      if (startedOrCompleted > 0) {
        return res.status(400).json({
          error: `Predictions for over ${overNum} are locked because the over has already started`,
        });
      }
    }

    // One prediction per fan per over
    const existing = db
      .prepare(
        'SELECT id FROM predictions WHERE match_id = ? AND user_id = ? AND innings = ? AND over_num = ?'
      )
      .get(match.id, req.user.id, innNum, overNum);
    if (existing) {
      return res.status(409).json({
        error: 'You have already placed a prediction for this over',
      });
    }

    const pred = {
      id: generateId('pred'),
      match_id: match.id,
      user_id: req.user.id,
      innings: innNum,
      over_num: overNum,
      bucket,
      points: null,
      status: 'pending',
      created_at: new Date().toISOString(),
    };

    db.prepare(
      `INSERT INTO predictions (id, match_id, user_id, innings, over_num, bucket, points, status, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      pred.id,
      pred.match_id,
      pred.user_id,
      pred.innings,
      pred.over_num,
      pred.bucket,
      pred.points,
      pred.status,
      pred.created_at
    );

    return res.status(201).json({ prediction: pred });
  });

  // User's own predictions for a match
  app.get('/api/matches/:id/predictions', requireAuth, (req, res) => {
    const rows = db
      .prepare(
        'SELECT * FROM predictions WHERE match_id = ? AND user_id = ? ORDER BY innings DESC, over_num DESC'
      )
      .all(req.params.id, req.user.id);
    return res.json({ predictions: rows });
  });

  // Leaderboard: GET /api/matches/:id/leaderboard
  app.get('/api/matches/:id/leaderboard', (req, res) => {
    const match = db
      .prepare('SELECT id FROM matches WHERE id = ?')
      .get(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    const rows = db
      .prepare(
        `SELECT u.id as userId,
                u.name as name,
                u.role as role,
                COUNT(p.id) as predictionsCount,
                COALESCE(SUM(p.points), 0) as points,
                SUM(CASE WHEN p.points = 10 THEN 1 ELSE 0 END) as exactHits
         FROM predictions p
         JOIN users u ON u.id = p.user_id
         WHERE p.match_id = ?
         GROUP BY u.id
         ORDER BY points DESC, exactHits DESC, predictionsCount ASC`
      )
      .all(match.id);

    return res.json({ leaderboard: rows });
  });

  // Fan chat: GET /api/matches/:id/chat
  app.get('/api/matches/:id/chat', (req, res) => {
    const messages = db
      .prepare(
        'SELECT * FROM chat_messages WHERE match_id = ? ORDER BY created_at DESC LIMIT 60'
      )
      .all(req.params.id)
      .reverse();
    return res.json({ messages });
  });

  // Fan chat: POST /api/matches/:id/chat
  app.post('/api/matches/:id/chat', requireAuth, (req, res) => {
    const match = db
      .prepare('SELECT id FROM matches WHERE id = ?')
      .get(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }

    // Rate limit: 5 messages per 10 seconds
    const now = Date.now();
    const userId = req.user.id;
    const timestamps = (chatRateBuckets.get(userId) || []).filter(
      (ts) => now - ts < 10000
    );
    if (timestamps.length >= 5) {
      chatRateBuckets.set(userId, timestamps);
      return res.status(429).json({
        error: 'Rate limit exceeded: maximum 5 messages per 10 seconds',
      });
    }

    const { text } = req.body || {};
    const moderation = moderateChatMessage(text);
    if (!moderation.allowed) {
      return res.status(422).json({ error: moderation.reason });
    }

    timestamps.push(now);
    chatRateBuckets.set(userId, timestamps);

    const msg = {
      id: generateId('chat'),
      match_id: match.id,
      user_id: req.user.id,
      user_name: req.user.name,
      user_role: req.user.role,
      text: String(text).trim(),
      created_at: new Date().toISOString(),
    };

    db.prepare(
      `INSERT INTO chat_messages (id, match_id, user_id, user_name, user_role, text, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(
      msg.id,
      msg.match_id,
      msg.user_id,
      msg.user_name,
      msg.user_role,
      msg.text,
      msg.created_at
    );

    if (wsHub) {
      wsHub.broadcast(match.id, { type: 'chat', message: msg });
    }

    return res.status(201).json({ message: msg });
  });

  // Ask the match: POST /api/matches/:id/ask
  app.post('/api/matches/:id/ask', async (req, res) => {
    const match = db
      .prepare('SELECT * FROM matches WHERE id = ?')
      .get(req.params.id);
    if (!match) {
      return res.status(404).json({ error: 'Match not found' });
    }
    const { question } = req.body || {};
    if (!question || !String(question).trim()) {
      return res.status(400).json({ error: 'question is required' });
    }

    const balls = db
      .prepare('SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC')
      .all(match.id);
    const matchState = computeMatchState(match, balls);
    const answer = await answerMatchQuestion(question, matchState, balls);

    return res.json({ answer });
  });

  // Admin-only simulator control: POST /api/matches/:id/simulate
  app.post(
    '/api/matches/:id/simulate',
    requireAuth,
    requireAdmin,
    (req, res) => {
      const match = db
        .prepare('SELECT * FROM matches WHERE id = ?')
        .get(req.params.id);
      if (!match) {
        return res.status(404).json({ error: 'Match not found' });
      }
      if (!simulator) {
        return res.status(503).json({ error: 'Simulator not attached' });
      }

      const { action = 'step', outcome } = req.body || {};
      if (action === 'pause') {
        simulator.setPaused(match.id, true);
        return res.json({ status: 'paused', matchId: match.id });
      }
      if (action === 'resume') {
        simulator.setPaused(match.id, false);
        return res.json({ status: 'resumed', matchId: match.id });
      }
      if (action === 'reset') {
        simulator.resetMatchInDb(match.id);
        return res.json({ status: 'reset', matchId: match.id });
      }

      const result = simulator.emitBall(match.id, outcome || null);
      if (!result) {
        return res.status(400).json({ error: 'Match cannot emit more balls' });
      }
      return res.json({
        status: 'emitted',
        ball: result.ball,
        scoreboard: result.matchState.scoreboard,
      });
    }
  );

  // Serve built React frontend in production if present
  const clientDist = path.join(__dirname, '..', '..', 'client', 'dist');
  if (fs.existsSync(clientDist)) {
    app.use(express.static(clientDist));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api') || req.path.startsWith('/ws')) {
        return next();
      }
      return res.sendFile(path.join(clientDist, 'index.html'));
    });
  }

  return app;
}

module.exports = { createApp };
