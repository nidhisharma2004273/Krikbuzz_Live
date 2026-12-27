const {
  computeMatchState,
  computeInningsStats,
  scorePrediction,
  safeParsePlayers,
} = require('./cricketEngine');
const { generateBallCommentary, generateInningsSummary } = require('./ai');
const { generateId } = require('./db');

function createSimulator(db, wsHub) {
  const { Match, Ball, Prediction, InningsSummary } = db.models;
  const timers = new Map();
  const maxSeqByMatch = new Map();
  const pausedMatches = new Set();
  const inFlightMatches = new Set();

  async function getNextSeq(matchId) {
    const latest = await Ball.findOne({ match_id: matchId })
      .sort({ seq: -1 })
      .select('seq')
      .lean();
    const dbMax = latest ? latest.seq : 0;
    const memMax = maxSeqByMatch.get(matchId) || 0;
    const next = Math.max(dbMax, memMax) + 1;
    maxSeqByMatch.set(matchId, next);
    return next;
  }

  function pickDeliveryOutcome(legalBallsInInnings) {
    const r = Math.random();
    const isPowerplay = legalBallsInInnings < 36;
    if (r < 0.28) return { runsBat: 0, extraType: null, extraRuns: 0, isWicket: false };
    if (r < 0.60) return { runsBat: 1, extraType: null, extraRuns: 0, isWicket: false };
    if (r < 0.72) return { runsBat: 2, extraType: null, extraRuns: 0, isWicket: false };
    if (r < (isPowerplay ? 0.84 : 0.82)) {
      return { runsBat: 4, extraType: null, extraRuns: 0, isWicket: false };
    }
    if (r < 0.90) return { runsBat: 6, extraType: null, extraRuns: 0, isWicket: false };
    if (r < 0.94) return { runsBat: 0, extraType: 'wide', extraRuns: 1, isWicket: false };
    if (r < 0.96) return { runsBat: 1, extraType: 'noball', extraRuns: 1, isWicket: false };
    const wicketTypes = ['caught', 'bowled', 'lbw', 'caught', 'run out'];
    const wicketType = wicketTypes[Math.floor(Math.random() * wicketTypes.length)];
    return { runsBat: 0, extraType: null, extraRuns: 0, isWicket: true, wicketType };
  }

  async function emitBall(matchId, customOutcome = null) {
    if (inFlightMatches.has(matchId)) return null;
    inFlightMatches.add(matchId);
    try {
      return await emitBallInternal(matchId, customOutcome);
    } finally {
      inFlightMatches.delete(matchId);
    }
  }

  async function emitBallInternal(matchId, customOutcome = null) {
    const match = await Match.findOne({ id: matchId }).lean();
    if (!match) return null;

    const allBalls = await Ball.find({ match_id: matchId })
      .sort({ seq: 1 })
      .lean();

    if (match.status === 'completed') {
      if (matchId === 'demo') {
        await resetMatchInDb(matchId);
        return emitBallInternal(matchId, customOutcome);
      }
      return null;
    }

    const currentInnings = match.current_innings || 1;
    const innStats = computeInningsStats(match, allBalls, currentInnings);

    if (innStats.completed) {
      await handleInningsOrMatchEnd(match, innStats);
      return null;
    }

    const battingPlayers = safeParsePlayers(
      currentInnings === 1 ? match.team_a_players : match.team_b_players
    );
    const bowlingPlayers = safeParsePlayers(
      currentInnings === 1 ? match.team_b_players : match.team_a_players
    );

    const innBalls = allBalls.filter((b) => b.innings === currentInnings);
    const lastBall = innBalls[innBalls.length - 1] || null;

    const outNames = new Set(innStats.batsmen.filter((b) => b.out).map((b) => b.name));
    const availableBatters = battingPlayers.filter((p) => !outNames.has(p));

    let striker = innStats.strikerName || availableBatters[0] || 'Batter 1';
    let nonStriker = innStats.nonStrikerName || availableBatters[1] || 'Batter 2';

    if (lastBall && lastBall.is_wicket) {
      const nextBatter = availableBatters.find(
        (p) => p !== striker && p !== nonStriker
      );
      if (lastBall.dismissed_batsman === lastBall.batsman) {
        striker = nextBatter || availableBatters[0] || striker;
      } else {
        nonStriker = nextBatter || availableBatters[1] || nonStriker;
      }
    }

    const prevOverCompleted =
      lastBall && innStats.ballsInCurrentOver === 0 && lastBall.is_legal;
    if (lastBall && !lastBall.is_wicket) {
      const oddRuns = lastBall.total_runs % 2 === 1;
      if ((oddRuns && !prevOverCompleted) || (!oddRuns && prevOverCompleted)) {
        const tmp = striker;
        striker = nonStriker;
        nonStriker = tmp;
      }
    }

    const overNum = innStats.currentOverNum;
    const bowlerPool = bowlingPlayers.slice(6);
    const bowler =
      bowlerPool[(overNum - 1) % bowlerPool.length] || bowlingPlayers[0] || 'Bowler';

    const outcome = customOutcome || pickDeliveryOutcome(innStats.legalBalls);
    const isLegal =
      outcome.extraType === 'wide' || outcome.extraType === 'noball' ? 0 : 1;
    const ballInOver = isLegal
      ? innStats.ballsInCurrentOver + 1
      : innStats.ballsInCurrentOver;
    const displayOver = `${overNum - 1}.${
      isLegal ? ballInOver : innStats.ballsInCurrentOver + 1
    }`;

    const runsBat = outcome.runsBat || 0;
    const runsExtras = outcome.extraRuns || 0;
    const totalRuns = runsBat + runsExtras;
    const isWicket = outcome.isWicket ? 1 : 0;
    const wicketType = isWicket ? outcome.wicketType || 'caught' : null;
    const dismissedBatsman = isWicket ? striker : null;
    const seq = await getNextSeq(matchId);
    const createdAt = new Date().toISOString();

    const draftBall = {
      seq,
      match_id: matchId,
      innings: currentInnings,
      over_num: overNum,
      ball_in_over: ballInOver,
      display_over: displayOver,
      batsman: striker,
      non_striker: nonStriker,
      bowler,
      runs_batsman: runsBat,
      runs_extras: runsExtras,
      total_runs: totalRuns,
      extra_type: outcome.extraType || null,
      is_legal: isLegal,
      is_wicket: isWicket,
      wicket_type: wicketType,
      dismissed_batsman: dismissedBatsman,
      created_at: createdAt,
    };

    draftBall.commentary = generateBallCommentary(draftBall);

    await Ball.create(draftBall);

    const updatedBalls = [...allBalls, draftBall];
    const updatedInn = computeInningsStats(match, updatedBalls, currentInnings);

    if (isLegal && ballInOver === 6) {
      await scoreOverPredictions(matchId, currentInnings, overNum, updatedBalls);
    }

    if (updatedInn.completed) {
      await handleInningsOrMatchEnd(match, updatedInn);
    }

    const refreshedMatch = await Match.findOne({ id: matchId }).lean();
    const matchState = computeMatchState(refreshedMatch, updatedBalls);

    wsHub.broadcast(matchId, {
      type: 'ball',
      seq: draftBall.seq,
      ball: draftBall,
      scoreboard: matchState.scoreboard,
    });

    return { ball: draftBall, matchState };
  }

  async function scoreOverPredictions(matchId, innings, overNum, balls) {
    const overBalls = balls.filter(
      (b) => b.innings === innings && b.over_num === overNum
    );
    const overRuns = overBalls.reduce((sum, b) => sum + b.total_runs, 0);

    const pending = await Prediction.find({
      match_id: matchId,
      innings,
      over_num: overNum,
      status: 'pending',
    }).lean();

    if (pending.length === 0) return;

    await Prediction.bulkWrite(
      pending.map((pred) => ({
        updateOne: {
          filter: { id: pred.id, status: 'pending' },
          update: {
            $set: {
              points: scorePrediction(pred.bucket, overRuns),
              status: 'scored',
            },
          },
        },
      }))
    );

    wsHub.broadcast(matchId, {
      type: 'prediction_scored',
      innings,
      over: overNum,
      overRuns,
    });
  }

  async function handleInningsOrMatchEnd(match, innStats) {
    const { summary, highlights } = generateInningsSummary(innStats);
    const existing = await InningsSummary.findOne({
      match_id: match.id,
      innings: innStats.innings,
    }).lean();

    if (!existing) {
      await InningsSummary.create({
        id: generateId('sum'),
        match_id: match.id,
        innings: innStats.innings,
        summary,
        highlights: JSON.stringify(highlights),
        created_at: new Date().toISOString(),
      });

      wsHub.broadcast(match.id, {
        type: 'innings_summary',
        innings: innStats.innings,
        summary,
        highlights,
      });
    }

    if (innStats.innings === 1) {
      const target = innStats.runs + 1;
      await Match.updateOne(
        { id: match.id },
        { $set: { current_innings: 2, target } }
      );
    } else {
      await Match.updateOne(
        { id: match.id },
        { $set: { status: 'completed' } }
      );
    }
  }

  async function resetMatchInDb(matchId) {
    await Promise.all([
      Ball.deleteMany({ match_id: matchId }),
      InningsSummary.deleteMany({ match_id: matchId }),
      Prediction.deleteMany({ match_id: matchId }),
      Match.updateOne(
        { id: matchId },
        { $set: { status: 'live', current_innings: 1, target: null } }
      ),
    ]);
  }

  async function seedDemoInitialBalls() {
    const existingCount = await Ball.countDocuments({ match_id: 'demo' });
    if (existingCount === 0) {
      for (let i = 0; i < 12; i++) {
        await emitBall('demo');
      }
    }
  }

  async function startDemoLoop(intervalMs = 2500) {
    if (timers.has('demo')) return;
    await seedDemoInitialBalls();
    const timer = setInterval(async () => {
      if (!pausedMatches.has('demo')) {
        try {
          await emitBall('demo');
        } catch (err) {
          console.error('Simulator error:', err);
        }
      }
    }, intervalMs);
    timer.unref();
    timers.set('demo', timer);
  }

  function stopAll() {
    for (const t of timers.values()) {
      clearInterval(t);
    }
    timers.clear();
  }

  function setPaused(matchId, paused) {
    if (paused) pausedMatches.add(matchId);
    else pausedMatches.delete(matchId);
  }

  return {
    emitBall,
    resetMatchInDb,
    startDemoLoop,
    stopAll,
    setPaused,
    isPaused: (matchId) => pausedMatches.has(matchId),
  };
}

module.exports = { createSimulator };
