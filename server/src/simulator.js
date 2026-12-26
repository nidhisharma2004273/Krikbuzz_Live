const {
  computeMatchState,
  computeInningsStats,
  scorePrediction,
  safeParsePlayers,
} = require('./cricketEngine');
const { generateBallCommentary, generateInningsSummary } = require('./ai');
const { generateId } = require('./db');

function createSimulator(db, wsHub) {
  const timers = new Map();
  const maxSeqByMatch = new Map();
  const pausedMatches = new Set();

  function getNextSeq(matchId) {
    const row = db
      .prepare('SELECT COALESCE(MAX(seq), 0) as maxSeq FROM balls WHERE match_id = ?')
      .get(matchId);
    const dbMax = row ? row.maxSeq : 0;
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

  function emitBall(matchId, customOutcome = null) {
    const match = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
    if (!match) return null;

    const allBalls = db
      .prepare('SELECT * FROM balls WHERE match_id = ? ORDER BY seq ASC')
      .all(matchId);

    // If match is completed, reset demo match cleanly while preserving monotonic seq
    if (match.status === 'completed') {
      if (matchId === 'demo') {
        resetMatchInDb(matchId);
        return emitBall(matchId, customOutcome);
      }
      return null;
    }

    const currentInnings = match.current_innings || 1;
    const innStats = computeInningsStats(match, allBalls, currentInnings);

    if (innStats.completed) {
      handleInningsOrMatchEnd(match, innStats);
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

    // Determine striker, non-striker, bowler
    const outNames = new Set(innStats.batsmen.filter((b) => b.out).map((b) => b.name));
    const availableBatters = battingPlayers.filter((p) => !outNames.has(p));

    let striker = innStats.strikerName || availableBatters[0] || 'Batter 1';
    let nonStriker = innStats.nonStrikerName || availableBatters[1] || 'Batter 2';

    // If last ball was a wicket, bring in next batter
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

    // Rotate strike at end of previous over or on odd runs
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

    const overNum = innStats.currentOverNum; // 1-based
    const bowlerPool = bowlingPlayers.slice(6); // bowlers 7-11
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
    const seq = getNextSeq(matchId);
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

    db.prepare(`
      INSERT INTO balls (
        match_id, seq, innings, over_num, ball_in_over, display_over,
        batsman, non_striker, bowler, runs_batsman, runs_extras, total_runs,
        extra_type, is_legal, is_wicket, wicket_type, dismissed_batsman,
        commentary, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      draftBall.match_id,
      draftBall.seq,
      draftBall.innings,
      draftBall.over_num,
      draftBall.ball_in_over,
      draftBall.display_over,
      draftBall.batsman,
      draftBall.non_striker,
      draftBall.bowler,
      draftBall.runs_batsman,
      draftBall.runs_extras,
      draftBall.total_runs,
      draftBall.extra_type,
      draftBall.is_legal,
      draftBall.is_wicket,
      draftBall.wicket_type,
      draftBall.dismissed_batsman,
      draftBall.commentary,
      draftBall.created_at
    );

    // Recompute updated state
    const updatedBalls = [...allBalls, draftBall];
    const updatedInn = computeInningsStats(match, updatedBalls, currentInnings);

    // Check if over just completed -> score predictions for this over
    if (isLegal && ballInOver === 6) {
      scoreOverPredictions(matchId, currentInnings, overNum, updatedBalls);
    }

    // Check if innings or match just completed
    if (updatedInn.completed) {
      handleInningsOrMatchEnd(match, updatedInn, updatedBalls);
    }

    const refreshedMatch = db.prepare('SELECT * FROM matches WHERE id = ?').get(matchId);
    const matchState = computeMatchState(refreshedMatch, updatedBalls);

    wsHub.broadcast(matchId, {
      type: 'ball',
      seq: draftBall.seq,
      ball: draftBall,
      scoreboard: matchState.scoreboard,
    });

    return { ball: draftBall, matchState };
  }

  function scoreOverPredictions(matchId, innings, overNum, balls) {
    const overBalls = balls.filter(
      (b) => b.innings === innings && b.over_num === overNum
    );
    const overRuns = overBalls.reduce((sum, b) => sum + b.total_runs, 0);

    const pending = db
      .prepare(
        "SELECT * FROM predictions WHERE match_id = ? AND innings = ? AND over_num = ? AND status = 'pending'"
      )
      .all(matchId, innings, overNum);

    if (pending.length === 0) return;

    const updateStmt = db.prepare(
      "UPDATE predictions SET points = ?, status = 'scored' WHERE id = ?"
    );

    for (const pred of pending) {
      const pts = scorePrediction(pred.bucket, overRuns);
      updateStmt.run(pts, pred.id);
    }

    wsHub.broadcast(matchId, {
      type: 'prediction_scored',
      innings,
      over: overNum,
      overRuns,
    });
  }

  function handleInningsOrMatchEnd(match, innStats) {
    // Generate AI innings summary (G2)
    const { summary, highlights } = generateInningsSummary(innStats);
    const existing = db
      .prepare('SELECT id FROM innings_summaries WHERE match_id = ? AND innings = ?')
      .get(match.id, innStats.innings);

    if (!existing) {
      db.prepare(
        'INSERT INTO innings_summaries (id, match_id, innings, summary, highlights, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      ).run(
        generateId('sum'),
        match.id,
        innStats.innings,
        summary,
        JSON.stringify(highlights),
        new Date().toISOString()
      );

      wsHub.broadcast(match.id, {
        type: 'innings_summary',
        innings: innStats.innings,
        summary,
        highlights,
      });
    }

    if (innStats.innings === 1) {
      const target = innStats.runs + 1;
      db.prepare(
        'UPDATE matches SET current_innings = 2, target = ? WHERE id = ?'
      ).run(target, match.id);
    } else {
      db.prepare("UPDATE matches SET status = 'completed' WHERE id = ?").run(
        match.id
      );
    }
  }

  function resetMatchInDb(matchId) {
    db.prepare('DELETE FROM balls WHERE match_id = ?').run(matchId);
    db.prepare('DELETE FROM innings_summaries WHERE match_id = ?').run(matchId);
    db.prepare('DELETE FROM predictions WHERE match_id = ?').run(matchId);
    db.prepare(
      "UPDATE matches SET status = 'live', current_innings = 1, target = NULL WHERE id = ?"
    ).run(matchId);
  }

  function seedDemoInitialBalls() {
    const existingCount = db
      .prepare("SELECT COUNT(*) as c FROM balls WHERE match_id = 'demo'")
      .get().c;
    if (existingCount === 0) {
      for (let i = 0; i < 12; i++) {
        emitBall('demo');
      }
    }
  }

  function startDemoLoop(intervalMs = 2500) {
    if (timers.has('demo')) return;
    seedDemoInitialBalls();
    const timer = setInterval(() => {
      if (!pausedMatches.has('demo')) {
        try {
          emitBall('demo');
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
