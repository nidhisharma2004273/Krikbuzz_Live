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

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function createApp(db, wsHub, simulator) {
  const { User, Match, Ball, Prediction, ChatMessage, InningsSummary } = db.models;
  const app = express();
  app.locals.db = db;
  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use('/api/provider', highlightlyRoutes);

  // Sliding-window rate limiter for fan chat: 5 messages per 10s per user
  const chatRateBuckets = new Map(); // userId -> number[] (timestamps)

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok' });
  });

  async function isPhoneTaken(phoneNumber, exceptUserId = '') {
    if (!phoneNumber) return false;
    const found = await User.exists({
      phone_number: phoneNumber,
      id: { $ne: exceptUserId },
    });
    return Boolean(found);
  }

  // Auth: Signup (always assigns 'fan' role on server)
  app.post(
    '/api/auth/signup',
    asyncHandler(async (req, res) => {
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
      const existing = await User.exists({ email: normalizedEmail });
      if (existing) {
        return res.status(409).json({ error: 'Email already registered' });
      }
      if (await isPhoneTaken(profile.phone_number)) {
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

      await User.create(user);

      const safeUser = sanitizeUser(user);
      const token = signToken(safeUser);
      return res.status(201).json({ token, user: safeUser });
    })
  );

  // Auth: Login
  app.post(
    '/api/auth/login',
    asyncHandler(async (req, res) => {
      const { email, password } = req.body || {};
      if (!email || !password) {
        return res.status(400).json({ error: 'email and password are required' });
      }
      const normalizedEmail = String(email).trim().toLowerCase();
      const user = await User.findOne({ email: normalizedEmail }).lean();

      if (!user || !bcrypt.compareSync(String(password), user.password_hash)) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const safeUser = sanitizeUser(user);
      const token = signToken(safeUser);
      return res.json({ token, user: safeUser });
    })
  );

  // Auth: Current user profile
  app.get(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await User.findOne({ id: req.user.id }).lean();
      if (!user) return res.status(404).json({ error: 'User not found' });

      const agg = await Prediction.aggregate([
        { $match: { user_id: req.user.id } },
        {
          $group: {
            _id: null,
            totalPredictions: { $sum: 1 },
            totalPoints: { $sum: { $ifNull: ['$points', 0] } },
            exactHits: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
          },
        },
      ]);

      const stats = agg[0]
        ? {
            totalPredictions: agg[0].totalPredictions,
            totalPoints: agg[0].totalPoints,
            exactHits: agg[0].exactHits,
          }
        : { totalPredictions: 0, totalPoints: 0, exactHits: 0 };

      return res.json({ user: sanitizeUser(user), stats });
    })
  );

  // Auth: Update own profile. Email and role cannot be changed here.
  app.patch(
    '/api/auth/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      const user = await User.findOne({ id: req.user.id }).lean();
      if (!user) return res.status(404).json({ error: 'User not found' });

      const { profile, error } = validateProfile({ ...user, ...req.body });
      if (error) return res.status(400).json({ error });
      if (await isPhoneTaken(profile.phone_number, user.id)) {
        return res.status(409).json({ error: 'Phone number already registered' });
      }

      await User.updateOne(
        { id: user.id },
        {
          $set: {
            name: profile.name,
            phone_number: profile.phone_number,
            gender: profile.gender,
            date_of_birth: profile.date_of_birth,
            avatar_url: profile.avatar_url,
          },
        }
      );

      // The token carries the display name used in chat, so issue a fresh one.
      const safeUser = sanitizeUser({ ...user, ...profile });
      return res.json({ token: signToken(safeUser), user: safeUser });
    })
  );

  // Matches list
  app.get(
    '/api/matches',
    asyncHandler(async (req, res) => {
      const matches = await Match.find({}).lean();
      const enriched = await Promise.all(
        matches.map(async (m) => {
          const balls = await Ball.find({ match_id: m.id })
            .sort({ seq: 1 })
            .lean();
          const state = computeMatchState(m, balls);
          return {
            ...state.match,
            scoreboard: state.scoreboard,
            lastSeq: state.lastSeq,
          };
        })
      );
      res.json({ matches: enriched });
    })
  );

  // Single match full state
  app.get(
    '/api/matches/:id',
    asyncHandler(async (req, res) => {
      const match = await Match.findOne({ id: req.params.id }).lean();
      if (!match) {
        return res.status(404).json({ error: 'Match not found' });
      }
      const [balls, summaries] = await Promise.all([
        Ball.find({ match_id: match.id }).sort({ seq: 1 }).lean(),
        InningsSummary.find({ match_id: match.id })
          .sort({ innings: 1 })
          .select('innings summary highlights created_at -_id')
          .lean(),
      ]);
      const state = computeMatchState(match, balls);
      const parsedSummaries = summaries.map((s) => ({
        ...s,
        highlights: JSON.parse(s.highlights),
      }));

      return res.json({
        ...state,
        inningsSummaries: parsedSummaries,
        simulatorPaused: simulator ? simulator.isPaused(match.id) : false,
      });
    })
  );

  // Balls replay endpoint: GET /api/matches/:id/balls?since=<seq>
  app.get(
    '/api/matches/:id/balls',
    asyncHandler(async (req, res) => {
      const exists = await Match.exists({ id: req.params.id });
      if (!exists) {
        return res.status(404).json({ error: 'Match not found' });
      }
      const since = Number(req.query.since ?? 0);
      const safeSince = Number.isFinite(since) ? since : 0;
      const balls = await Ball.find({
        match_id: req.params.id,
        seq: { $gt: safeSince },
      })
        .sort({ seq: 1 })
        .lean();

      return res.json({ balls });
    })
  );

  // Predictions: POST /api/matches/:id/predictions
  app.post(
    '/api/matches/:id/predictions',
    requireAuth,
    asyncHandler(async (req, res) => {
      const match = await Match.findOne({ id: req.params.id }).lean();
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
        const startedOrCompleted = await Ball.countDocuments({
          match_id: match.id,
          innings: innNum,
          over_num: { $gte: overNum },
        });

        if (startedOrCompleted > 0) {
          return res.status(400).json({
            error: `Predictions for over ${overNum} are locked because the over has already started`,
          });
        }
      }

      // One prediction per fan per over
      const existing = await Prediction.exists({
        match_id: match.id,
        user_id: req.user.id,
        innings: innNum,
        over_num: overNum,
      });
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

      try {
        await Prediction.create(pred);
      } catch (err) {
        if (err && err.code === 11000) {
          return res.status(409).json({
            error: 'You have already placed a prediction for this over',
          });
        }
        throw err;
      }

      return res.status(201).json({ prediction: pred });
    })
  );

  // User's own predictions for a match
  app.get(
    '/api/matches/:id/predictions',
    requireAuth,
    asyncHandler(async (req, res) => {
      const rows = await Prediction.find({
        match_id: req.params.id,
        user_id: req.user.id,
      })
        .sort({ innings: -1, over_num: -1 })
        .lean();
      return res.json({ predictions: rows });
    })
  );

  // Leaderboard: GET /api/matches/:id/leaderboard
  app.get(
    '/api/matches/:id/leaderboard',
    asyncHandler(async (req, res) => {
      const exists = await Match.exists({ id: req.params.id });
      if (!exists) {
        return res.status(404).json({ error: 'Match not found' });
      }

      const agg = await Prediction.aggregate([
        { $match: { match_id: req.params.id } },
        {
          $group: {
            _id: '$user_id',
            predictionsCount: { $sum: 1 },
            points: { $sum: { $ifNull: ['$points', 0] } },
            exactHits: { $sum: { $cond: [{ $eq: ['$points', 10] }, 1, 0] } },
          },
        },
        { $sort: { points: -1, exactHits: -1, predictionsCount: 1 } },
      ]);

      const userIds = agg.map((r) => r._id);
      const users = await User.find({ id: { $in: userIds } })
        .select('id name role -_id')
        .lean();
      const userMap = new Map(users.map((u) => [u.id, u]));

      const leaderboard = agg
        .filter((r) => userMap.has(r._id))
        .map((r) => {
          const u = userMap.get(r._id);
          return {
            userId: u.id,
            name: u.name,
            role: u.role,
            predictionsCount: r.predictionsCount,
            points: r.points,
            exactHits: r.exactHits,
          };
        });

      return res.json({ leaderboard });
    })
  );

  // Fan chat: GET /api/matches/:id/chat
  app.get(
    '/api/matches/:id/chat',
    asyncHandler(async (req, res) => {
      const messages = await ChatMessage.find({ match_id: req.params.id })
        .sort({ created_at: -1 })
        .limit(60)
        .lean();
      return res.json({ messages: messages.reverse() });
    })
  );

  // Fan chat: POST /api/matches/:id/chat
  app.post(
    '/api/matches/:id/chat',
    requireAuth,
    asyncHandler(async (req, res) => {
      const exists = await Match.exists({ id: req.params.id });
      if (!exists) {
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
        match_id: req.params.id,
        user_id: req.user.id,
        user_name: req.user.name,
        user_role: req.user.role,
        text: String(text).trim(),
        created_at: new Date().toISOString(),
      };

      await ChatMessage.create(msg);

      if (wsHub) {
        wsHub.broadcast(req.params.id, { type: 'chat', message: msg });
      }

      return res.status(201).json({ message: msg });
    })
  );

  // Ask the match: POST /api/matches/:id/ask
  app.post(
    '/api/matches/:id/ask',
    asyncHandler(async (req, res) => {
      const match = await Match.findOne({ id: req.params.id }).lean();
      if (!match) {
        return res.status(404).json({ error: 'Match not found' });
      }
      const { question } = req.body || {};
      if (!question || !String(question).trim()) {
        return res.status(400).json({ error: 'question is required' });
      }

      const [balls, cachedProvider] = await Promise.all([
        Ball.find({ match_id: match.id }).sort({ seq: 1 }).lean(),
        db.models.ProviderCache?.findOne({ key: /^matches:/ })
          .sort({ updated_at: -1 })
          .lean(),
      ]);
      const matchState = computeMatchState(match, balls);
      const answer = await answerMatchQuestion(question, matchState, balls, {
        providerMatches: cachedProvider?.payload?.matches || [],
      });

      return res.json({ answer });
    })
  );

  // Admin-only simulator control: POST /api/matches/:id/simulate
  app.post(
    '/api/matches/:id/simulate',
    requireAuth,
    requireAdmin,
    asyncHandler(async (req, res) => {
      const match = await Match.findOne({ id: req.params.id }).lean();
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
        await simulator.resetMatchInDb(match.id);
        return res.json({ status: 'reset', matchId: match.id });
      }

      const result = await simulator.emitBall(match.id, outcome || null);
      if (!result) {
        return res.status(400).json({ error: 'Match cannot emit more balls' });
      }
      return res.json({
        status: 'emitted',
        ball: result.ball,
        scoreboard: result.matchState.scoreboard,
      });
    })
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

  // Central error handler for async routes
  app.use((err, req, res, next) => {
    console.error('Unhandled API error:', err);
    if (res.headersSent) return next(err);
    res.status(500).json({ error: 'Internal server error' });
  });

  return app;
}

module.exports = { createApp };
