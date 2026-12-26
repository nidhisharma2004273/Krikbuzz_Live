const BUCKETS = ['0-5', '6-10', '11+'];

function getBucketForRuns(runs) {
  if (runs <= 5) return '0-5';
  if (runs <= 10) return '6-10';
  return '11+';
}

function scorePrediction(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  const predIdx = BUCKETS.indexOf(predictedBucket);
  const actIdx = BUCKETS.indexOf(actualBucket);
  if (predIdx === -1 || actIdx === -1) return 0;
  const diff = Math.abs(predIdx - actIdx);
  if (diff === 0) return 10;
  if (diff === 1) return 3;
  return 0;
}

function formatOvers(legalBalls) {
  const completedOvers = Math.floor(legalBalls / 6);
  const rem = legalBalls % 6;
  return `${completedOvers}.${rem}`;
}

function computeInningsStats(match, balls, inningsNum) {
  const innBalls = balls.filter((b) => b.innings === inningsNum);
  const battingTeam =
    inningsNum === 1
      ? {
          name: match.team_a_name,
          short: match.team_a_short,
          color: match.team_a_color,
          players: safeParsePlayers(match.team_a_players),
        }
      : {
          name: match.team_b_name,
          short: match.team_b_short,
          color: match.team_b_color,
          players: safeParsePlayers(match.team_b_players),
        };

  const bowlingTeam =
    inningsNum === 1
      ? {
          name: match.team_b_name,
          short: match.team_b_short,
          color: match.team_b_color,
          players: safeParsePlayers(match.team_b_players),
        }
      : {
          name: match.team_a_name,
          short: match.team_a_short,
          color: match.team_a_color,
          players: safeParsePlayers(match.team_a_players),
        };

  let runs = 0;
  let wickets = 0;
  let legalBalls = 0;
  let extras = { total: 0, wide: 0, noball: 0, bye: 0, legbye: 0 };
  let fours = 0;
  let sixes = 0;

  const batsmenMap = new Map();
  const bowlersMap = new Map();
  const overMap = new Map();

  function ensureBatsman(name) {
    if (!batsmenMap.has(name)) {
      batsmenMap.set(name, {
        name,
        runs: 0,
        balls: 0,
        fours: 0,
        sixes: 0,
        strikeRate: 0,
        out: false,
        dismissal: 'not out',
      });
    }
    return batsmenMap.get(name);
  }

  function ensureBowler(name) {
    if (!bowlersMap.has(name)) {
      bowlersMap.set(name, {
        name,
        legalBalls: 0,
        overs: '0.0',
        maidens: 0,
        runs: 0,
        wickets: 0,
        economy: 0,
      });
    }
    return bowlersMap.get(name);
  }

  for (const b of innBalls) {
    runs += b.total_runs;
    if (b.is_legal) legalBalls += 1;
    if (b.is_wicket) wickets += 1;

    if (b.runs_extras > 0) {
      extras.total += b.runs_extras;
      if (b.extra_type && extras[b.extra_type] !== undefined) {
        extras[b.extra_type] += b.runs_extras;
      }
    }

    const bat = ensureBatsman(b.batsman);
    ensureBatsman(b.non_striker);

    if (b.extra_type !== 'wide') {
      bat.balls += 1;
    }
    bat.runs += b.runs_batsman;
    if (b.runs_batsman === 4) {
      bat.fours += 1;
      fours += 1;
    }
    if (b.runs_batsman === 6) {
      bat.sixes += 1;
      sixes += 1;
    }

    if (b.is_wicket) {
      const dismissedName = b.dismissed_batsman || b.batsman;
      const dBat = ensureBatsman(dismissedName);
      dBat.out = true;
      dBat.dismissal =
        b.wicket_type === 'bowled'
          ? `b ${b.bowler}`
          : b.wicket_type === 'lbw'
          ? `lbw b ${b.bowler}`
          : b.wicket_type === 'run out'
          ? `run out`
          : `c & b ${b.bowler}`;
    }

    const bowl = ensureBowler(b.bowler);
    if (b.is_legal) bowl.legalBalls += 1;
    if (b.extra_type !== 'bye' && b.extra_type !== 'legbye') {
      bowl.runs += b.total_runs;
    }
    if (b.is_wicket && b.wicket_type !== 'run out') {
      bowl.wickets += 1;
    }

    if (!overMap.has(b.over_num)) {
      overMap.set(b.over_num, {
        innings: inningsNum,
        over: b.over_num,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        bowlerRuns: 0,
        bowler: b.bowler,
        cumulativeRuns: 0,
      });
    }
    const ov = overMap.get(b.over_num);
    ov.runs += b.total_runs;
    if (b.is_wicket) ov.wickets += 1;
    if (b.is_legal) ov.legalBalls += 1;
    if (b.extra_type !== 'bye' && b.extra_type !== 'legbye') {
      ov.bowlerRuns += b.total_runs;
    }
    ov.cumulativeRuns = runs;
  }

  for (const bat of batsmenMap.values()) {
    bat.strikeRate =
      bat.balls > 0 ? +((bat.runs / bat.balls) * 100).toFixed(1) : 0;
  }

  for (const ov of overMap.values()) {
    ov.completed = ov.legalBalls >= 6;
    if (ov.completed && ov.bowlerRuns === 0) {
      const bowl = bowlersMap.get(ov.bowler);
      if (bowl) bowl.maidens += 1;
    }
  }

  for (const bowl of bowlersMap.values()) {
    bowl.overs = formatOvers(bowl.legalBalls);
    bowl.economy =
      bowl.legalBalls > 0
        ? +(bowl.runs / (bowl.legalBalls / 6)).toFixed(2)
        : 0;
  }

  const overs = formatOvers(legalBalls);
  const runRate =
    legalBalls > 0 ? +(runs / (legalBalls / 6)).toFixed(2) : 0;

  const lastBall = innBalls[innBalls.length - 1] || null;
  const activeBatsmen = Array.from(batsmenMap.values()).filter((b) => !b.out);
  const strikerName = lastBall
    ? lastBall.is_wicket
      ? activeBatsmen[0]?.name || null
      : lastBall.batsman
    : battingTeam.players[0];
  const nonStrikerName = lastBall
    ? lastBall.is_wicket
      ? activeBatsmen[1]?.name || null
      : lastBall.non_striker
    : battingTeam.players[1];

  const completedOversCount = Math.floor(legalBalls / 6);
  const currentOverNum = completedOversCount + 1;
  const ballsInCurrentOver = legalBalls % 6;

  return {
    innings: inningsNum,
    battingTeam: battingTeam.name,
    battingShort: battingTeam.short,
    battingColor: battingTeam.color,
    bowlingTeam: bowlingTeam.name,
    bowlingShort: bowlingTeam.short,
    runs,
    wickets,
    legalBalls,
    overs,
    runRate,
    extras,
    fours,
    sixes,
    batsmen: Array.from(batsmenMap.values()),
    bowlers: Array.from(bowlersMap.values()),
    strikerName,
    nonStrikerName,
    currentBowlerName: lastBall ? lastBall.bowler : bowlingTeam.players[10] || bowlingTeam.players[0],
    overHistory: Array.from(overMap.values()).sort((a, b) => a.over - b.over),
    currentOverNum,
    ballsInCurrentOver,
    completed:
      wickets >= 10 ||
      legalBalls >= match.overs_limit * 6 ||
      (inningsNum === 2 && match.target && runs >= match.target),
  };
}

function computeMatchState(match, balls) {
  const inn1 = computeInningsStats(match, balls, 1);
  const inn2 = computeInningsStats(match, balls, 2);
  const currentInningsNum = match.current_innings || 1;
  const active = currentInningsNum === 2 ? inn2 : inn1;

  const target =
    match.target || (currentInningsNum === 2 ? inn1.runs + 1 : null);
  const totalBallsLimit = match.overs_limit * 6;
  const ballsRemaining = Math.max(0, totalBallsLimit - active.legalBalls);
  const runsNeeded = target ? Math.max(0, target - active.runs) : null;
  const requiredRunRate =
    target && ballsRemaining > 0
      ? +(runsNeeded / (ballsRemaining / 6)).toFixed(2)
      : target && runsNeeded === 0
      ? 0
      : null;

  // Deterministic win probability for Result Odds bar
  let teamAProb = 50;
  if (currentInningsNum === 1) {
    const projected =
      active.legalBalls > 0
        ? (active.runs / active.legalBalls) * totalBallsLimit
        : 165;
    const wicketPenalty = active.wickets * 3.5;
    const advantage = (projected - 165 - wicketPenalty) * 0.4;
    teamAProb = Math.min(88, Math.max(12, Math.round(50 + advantage)));
  } else if (target) {
    if (active.runs >= target) {
      teamAProb = 0;
    } else if (active.wickets >= 10 || ballsRemaining === 0) {
      teamAProb = 100;
    } else {
      const rrr = requiredRunRate || 12;
      const wicketFactor = (10 - active.wickets) * 4;
      const rrrDiff = (9.0 - rrr) * 5.5;
      const teamBProb = Math.min(
        92,
        Math.max(8, Math.round(50 + rrrDiff + (wicketFactor - 24)))
      );
      teamAProb = 100 - teamBProb;
    }
  }

  let statusText = match.toss_info || '';
  if (currentInningsNum === 2 && target) {
    if (active.runs >= target) {
      statusText = `${match.team_b_name} won by ${10 - active.wickets} wickets`;
    } else if (active.wickets >= 10 || ballsRemaining === 0) {
      const margin = target - 1 - active.runs;
      statusText =
        margin === 0
          ? 'Match Tied!'
          : `${match.team_a_name} won by ${margin} runs`;
    } else {
      statusText = `${match.team_b_name} need ${runsNeeded} runs from ${ballsRemaining} balls`;
    }
  }

  const lastSeq = balls.length > 0 ? balls[balls.length - 1].seq : 0;

  return {
    match: {
      id: match.id,
      title: match.title,
      series: match.series,
      format: match.format,
      venue: match.venue,
      status: match.status,
      oversLimit: match.overs_limit,
      currentInnings: currentInningsNum,
      target,
      tossInfo: match.toss_info,
      teamA: {
        name: match.team_a_name,
        short: match.team_a_short,
        color: match.team_a_color,
      },
      teamB: {
        name: match.team_b_name,
        short: match.team_b_short,
        color: match.team_b_color,
      },
    },
    scoreboard: {
      innings: currentInningsNum,
      battingTeam: active.battingTeam,
      battingShort: active.battingShort,
      runs: active.runs,
      wickets: active.wickets,
      overs: active.overs,
      legalBalls: active.legalBalls,
      runRate: active.runRate,
      requiredRunRate,
      target,
      runsNeeded,
      ballsRemaining,
      statusText,
      currentOver: active.currentOverNum,
      ballsInCurrentOver: active.ballsInCurrentOver,
      resultOdds: {
        teamA: teamAProb,
        teamB: 100 - teamAProb,
      },
    },
    innings1: inn1,
    innings2: inn2,
    recentBalls: balls.slice(-12),
    lastSeq,
  };
}

function safeParsePlayers(raw) {
  try {
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

module.exports = {
  BUCKETS,
  getBucketForRuns,
  scorePrediction,
  formatOvers,
  computeInningsStats,
  computeMatchState,
  safeParsePlayers,
};
