const ABUSE_PATTERNS = [
  /\b(fuck|shit|bitch|asshole|bastard|dick|cock|pussy|whore|slut|cunt)\b/i,
  /\b(madarchod|behenchod|bhosdike|chutiya|gandu|harami|kutta|kamina)\b/i,
  /\b(kill\s+yourself|kys|die\s+loser|i\s+will\s+kill|hate\s+you\s+all)\b/i,
  /\b(idiot|moron|stupid\s+loser|retard|scum|trash\s+human)\b/i,
  /\b(nigger|faggot|kike|chink|spic)\b/i,
];

function generateBallCommentary(ball) {
  const {
    bowler,
    batsman,
    runs_batsman: runsBat,
    total_runs: totalRuns,
    extra_type: extraType,
    is_wicket: isWicket,
    wicket_type: wicketType,
    display_over: over,
  } = ball;

  if (isWicket) {
    if (wicketType === 'bowled') {
      return `${over} ${bowler} to ${batsman}, OUT! Clean bowled! Timber! ${batsman} departs.`;
    }
    if (wicketType === 'lbw') {
      return `${over} ${bowler} to ${batsman}, OUT! Trapped plumb in front, umpire raises the finger for LBW!`;
    }
    if (wicketType === 'run out') {
      return `${over} ${bowler} to ${batsman}, OUT! Direct hit and ${batsman} is run out!`;
    }
    return `${over} ${bowler} to ${batsman}, OUT! Caught! ${batsman} holes out and has to walk back.`;
  }

  if (extraType === 'wide') {
    return `${over} ${bowler} to ${batsman}, ${totalRuns} wide${totalRuns > 1 ? 's' : ''}. Strays down the leg side, extra run conceded.`;
  }
  if (extraType === 'noball') {
    return `${over} ${bowler} to ${batsman}, NO BALL! Overstepped by ${bowler}, ${totalRuns} run${totalRuns !== 1 ? 's' : ''} added and a Free Hit next!`;
  }
  if (extraType === 'legbye' || extraType === 'bye') {
    return `${over} ${bowler} to ${batsman}, ${totalRuns} ${extraType}${totalRuns > 1 ? 's' : ''}. Sneaks through for ${totalRuns}.`;
  }

  if (runsBat === 6) {
    const sixLines = [
      `${over} ${bowler} to ${batsman}, SIX! Massive strike! ${batsman} launches it into the stands!`,
      `${over} ${bowler} to ${batsman}, SIX! Right out of the middle of the bat, sails over long-on!`,
      `${over} ${bowler} to ${batsman}, SIX! Clean swing and maximum! The crowd erupts!`,
    ];
    return sixLines[ball.seq % sixLines.length];
  }

  if (runsBat === 4) {
    const fourLines = [
      `${over} ${bowler} to ${batsman}, FOUR! Crisp drive through the covers, races to the fence!`,
      `${over} ${bowler} to ${batsman}, FOUR! Pulled away with authority, one bounce into the boundary!`,
      `${over} ${bowler} to ${batsman}, FOUR! Finds the gap with precision, four more to ${batsman}!`,
    ];
    return fourLines[ball.seq % fourLines.length];
  }

  if (runsBat === 0) {
    const dotLines = [
      `${over} ${bowler} to ${batsman}, no run. Tight line on off stump, defended solidly.`,
      `${over} ${bowler} to ${batsman}, dot ball. Good length delivery, ${batsman} taps it back to the bowler.`,
      `${over} ${bowler} to ${batsman}, no run. Beaten outside off, sharp delivery from ${bowler}.`,
    ];
    return dotLines[ball.seq % dotLines.length];
  }

  if (runsBat === 1) {
    return `${over} ${bowler} to ${batsman}, 1 run. Worked into the gap for a quick single.`;
  }
  if (runsBat === 2) {
    return `${over} ${bowler} to ${batsman}, 2 runs. Placed neatly into deep mid-wicket, good running for a brace.`;
  }
  return `${over} ${bowler} to ${batsman}, ${runsBat} runs. Hustles hard between the wickets for ${runsBat}!`;
}

function moderateChatMessage(text) {
  if (!text || typeof text !== 'string') {
    return { allowed: false, reason: 'Message cannot be empty.' };
  }
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return { allowed: false, reason: 'Message cannot be empty.' };
  }
  if (trimmed.length > 500) {
    return { allowed: false, reason: 'Message exceeds 500 character limit.' };
  }

  for (const pattern of ABUSE_PATTERNS) {
    if (pattern.test(trimmed)) {
      return {
        allowed: false,
        reason: 'Message blocked by AI moderation: abusive or offensive language is not permitted.',
      };
    }
  }

  // Excessive shouting/spam check (all caps > 30 chars with repeated chars)
  if (/(.)\1{9,}/.test(trimmed)) {
    return {
      allowed: false,
      reason: 'Message blocked by AI moderation: spam/repeated characters detected.',
    };
  }

  return { allowed: true, reason: null };
}

function generateInningsSummary(innStats) {
  const highlights = [];

  const sortedBatsmen = [...innStats.batsmen].sort((a, b) => b.runs - a.runs);
  if (sortedBatsmen.length > 0) {
    const top = sortedBatsmen[0];
    highlights.push(
      `Top Scorer: ${top.name} scored ${top.runs} runs off ${top.balls} balls (${top.fours} fours, ${top.sixes} sixes, SR ${top.strikeRate}).`
    );
  } else {
    highlights.push(`${innStats.battingTeam} finished on ${innStats.runs}/${innStats.wickets}.`);
  }

  const sortedBowlers = [...innStats.bowlers].sort(
    (a, b) => b.wickets - a.wickets || a.runs - b.runs
  );
  if (sortedBowlers.length > 0) {
    const best = sortedBowlers[0];
    highlights.push(
      `Best Bowler: ${best.name} took ${best.wickets}/${best.runs} in ${best.overs} overs (Econ ${best.economy}).`
    );
  } else {
    highlights.push(`Run rate maintained at ${innStats.runRate} runs per over.`);
  }

  const bestOver = [...innStats.overHistory].sort((a, b) => b.runs - a.runs)[0];
  if (bestOver) {
    highlights.push(
      `Big Over: Over ${bestOver.over} yielded ${bestOver.runs} runs (${innStats.fours} fours and ${innStats.sixes} sixes in the innings).`
    );
  } else {
    highlights.push(
      `Boundary Count: ${innStats.fours} fours and ${innStats.sixes} sixes hit in ${innStats.overs} overs.`
    );
  }

  const summary = `${innStats.battingTeam} posted ${innStats.runs}/${innStats.wickets} in ${innStats.overs} overs at a run rate of ${innStats.runRate}.`;
  return { summary, highlights: highlights.slice(0, 3) };
}

async function answerMatchQuestion(question, matchState, balls, extraContext = {}) {
  const q = (question || '').trim().toLowerCase();
  const qCompact = q.replace(/\s+/g, '');
  if (!q) {
    return 'Please ask a question about the current match.';
  }

  const { match, scoreboard, innings1, innings2 } = matchState;
  const allBatsmen = [...innings1.batsmen, ...innings2.batsmen];
  const allBowlers = [...innings1.bowlers, ...innings2.bowlers];

  // Refuse questions clearly outside stored match data
  const outOfScopeKeywords = [
    'weather',
    'rain',
    'temperature',
    'forecast',
    'pitch',
    'umpire',
    'referee',
    'salary',
    'net worth',
    'wife',
    'age',
    'birthday',
    'who will win',
    'predict the winner',
    'next match',
    'ticket',
    'bitcoin',
    'stock',
  ];
  if (outOfScopeKeywords.some((kw) => q.includes(kw))) {
    return "I don't have that information in the stored match data. I can only answer questions about recorded scores, players, overs, wickets, boundaries, extras, and match details.";
  }

  // Live / ongoing matches across stored match & provider cache
  if (
    q.includes('live match') ||
    q.includes('ongoing match') ||
    q.includes('matches going on') ||
    q.includes('current match') ||
    q.includes('all match') ||
    qCompact.includes('livematch')
  ) {
    const parts = [];
    if (match) {
      const scoreText = scoreboard?.runs !== undefined
        ? `${scoreboard.battingShort} ${scoreboard.runs}/${scoreboard.wickets} (${scoreboard.overs} ov)`
        : match.status;
      parts.push(`${match.title} (${match.status.toUpperCase()}): ${scoreText}`);
    }
    const providerLive = (extraContext.providerMatches || []).filter(
      (m) => String(m.state?.description || '').toLowerCase() === 'in play'
    );
    for (const pm of providerLive.slice(0, 5)) {
      const h = pm.homeTeam?.name || 'Home';
      const a = pm.awayTeam?.name || 'Away';
      const hs = pm.state?.teams?.home?.score;
      const as = pm.state?.teams?.away?.score;
      const scoreStr = [hs ? `${h} ${hs}` : h, as ? `${a} ${as}` : a].join(' vs ');
      parts.push(`${scoreStr} — ${pm.state?.report || 'In play'}`);
    }
    if (parts.length > 0) {
      return `Live matches currently tracked: ${parts.join(' | ')}`;
    }
  }

  if (balls.length === 0) {
    if (q.includes('venue') || q.includes('where')) {
      return `The match "${match.title}" is at ${match.venue}.`;
    }
    if (q.includes('toss')) {
      return match.tossInfo || 'Toss details are not recorded yet.';
    }
    return `No deliveries have been bowled yet in ${match.title}.`;
  }

  // Check if user asks about a specific player
  for (const bat of allBatsmen) {
    const parts = bat.name.toLowerCase().split(' ');
    if (q.includes(bat.name.toLowerCase()) || parts.some((p) => p.length > 3 && q.includes(p))) {
      const bowl = allBowlers.find((b) => b.name === bat.name);
      let resp = `${bat.name} (batting): ${bat.runs} runs off ${bat.balls} balls (${bat.fours} fours, ${bat.sixes} sixes, SR ${bat.strikeRate}) — ${bat.out ? bat.dismissal : 'not out'}.`;
      if (bowl && bowl.legalBalls > 0) {
        resp += ` (bowling): ${bowl.wickets}/${bowl.runs} in ${bowl.overs} overs (Econ ${bowl.economy}).`;
      }
      return resp;
    }
  }
  for (const bowl of allBowlers) {
    const parts = bowl.name.toLowerCase().split(' ');
    if (q.includes(bowl.name.toLowerCase()) || parts.some((p) => p.length > 3 && q.includes(p))) {
      return `${bowl.name} has bowled ${bowl.overs} overs, conceding ${bowl.runs} runs and taking ${bowl.wickets} wicket(s) (Economy ${bowl.economy}).`;
    }
  }

  // Top scorer (check compact form too so "topscorer" doesn't fall through to "score")
  if (
    q.includes('top scorer') ||
    qCompact.includes('topscorer') ||
    q.includes('highest scorer') ||
    qCompact.includes('highestscorer') ||
    q.includes('most runs') ||
    q.includes('leading run') ||
    q.includes('best batsman') ||
    q.includes('best batter')
  ) {
    const sorted = [...allBatsmen].sort((a, b) => b.runs - a.runs);
    const top = sorted[0];
    if (!top) return 'No batting data is recorded yet.';
    return `The top scorer is ${top.name} with ${top.runs} runs off ${top.balls} balls (${top.fours} fours, ${top.sixes} sixes, SR ${top.strikeRate}).`;
  }

  // Best bowler / most wickets
  if (
    q.includes('best bowler') ||
    qCompact.includes('bestbowler') ||
    q.includes('most wickets') ||
    q.includes('top bowler') ||
    qCompact.includes('topbowler') ||
    q.includes('leading wicket')
  ) {
    const sorted = [...allBowlers].sort(
      (a, b) => b.wickets - a.wickets || a.runs - b.runs
    );
    const best = sorted[0];
    if (!best) return 'No bowling data is recorded yet.';
    return `The leading bowler is ${best.name} with ${best.wickets} wicket(s) for ${best.runs} runs in ${best.overs} overs (Economy ${best.economy}).`;
  }

  // Currently batting / bowling
  if (q.includes('who is batting') || q.includes('striker') || q.includes('on strike')) {
    return `${scoreboard.striker || 'Batter'} and ${scoreboard.nonStriker || 'partner'} are currently at the crease for ${scoreboard.battingTeam}.`;
  }
  if (q.includes('who is bowling') || q.includes('current bowler')) {
    return `${scoreboard.bowler || 'Bowler'} is currently bowling for ${scoreboard.bowlingTeam}.`;
  }

  // Score / run rate / overs / target
  if (
    q.includes('score') ||
    q.includes('run rate') ||
    qCompact.includes('runrate') ||
    q.includes('crr') ||
    q.includes('rrr') ||
    q.includes('overs') ||
    q.includes('target') ||
    q.includes('how many runs')
  ) {
    let ans = `${scoreboard.battingTeam} is at ${scoreboard.runs}/${scoreboard.wickets} in ${scoreboard.overs} overs (CRR: ${scoreboard.runRate}).`;
    if (scoreboard.target) {
      ans += ` Target is ${scoreboard.target}; ${scoreboard.runsNeeded} runs needed from ${scoreboard.ballsRemaining} balls (RRR: ${scoreboard.requiredRunRate}).`;
    }
    return ans;
  }

  // Boundaries: sixes / fours
  if (q.includes('six') || q.includes('four') || q.includes('boundar')) {
    const totalFours = innings1.fours + innings2.fours;
    const totalSixes = innings1.sixes + innings2.sixes;
    return `There have been ${totalFours} four(s) and ${totalSixes} six(es) hit in this match so far.`;
  }

  // Extras
  if (q.includes('extra') || q.includes('wide') || q.includes('no ball')) {
    const activeInn = scoreboard.innings === 2 ? innings2 : innings1;
    const ex = activeInn.extras;
    return `Extras in the current innings total ${ex.total} (wides: ${ex.wide}, no-balls: ${ex.noball}, byes: ${ex.bye}, leg-byes: ${ex.legbye}).`;
  }

  // Wickets / last wicket
  if (q.includes('wicket') || q.includes('out')) {
    const wicketBalls = balls.filter((b) => b.is_wicket);
    if (wicketBalls.length === 0) {
      return 'No wickets have fallen yet in this match.';
    }
    const lastW = wicketBalls[wicketBalls.length - 1];
    return `Total wickets fallen: ${wicketBalls.length}. Last wicket: ${lastW.dismissed_batsman || lastW.batsman} (${lastW.wicket_type} off ${lastW.bowler} at ${lastW.display_over} overs).`;
  }

  // Last ball
  if (q.includes('last ball') || q.includes('latest ball') || q.includes('recent')) {
    const last = balls[balls.length - 1];
    return `Last delivery (${last.display_over}): ${last.commentary}`;
  }

  // Venue / series / toss
  if (q.includes('venue') || q.includes('stadium') || q.includes('where')) {
    return `${match.title} is being played at ${match.venue} (${match.series}).`;
  }
  if (q.includes('toss')) {
    return match.tossInfo || 'Toss information is not recorded.';
  }

  // Optional Gemini fallback ONLY if GEMINI_API_KEY is configured and question is match-related
  if (process.env.GEMINI_API_KEY) {
    try {
      const grounded = await queryGeminiGrounded(question, matchState);
      if (grounded) return grounded;
    } catch {
      // Fall through to safe refusal
    }
  }

  return "I couldn't find a specific answer to that in the stored match data. Try asking about the current score, top scorer, best bowler, wickets, boundaries, extras, or a specific player's stats.";
}

async function queryGeminiGrounded(question, matchState) {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  const context = JSON.stringify({
    match: matchState.match,
    scoreboard: matchState.scoreboard,
    innings1Batsmen: matchState.innings1.batsmen,
    innings1Bowlers: matchState.innings1.bowlers,
    innings2Batsmen: matchState.innings2.batsmen,
    innings2Bowlers: matchState.innings2.bowlers,
  });

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  text: `You are Krikbuzz Live AI. Answer ONLY using the JSON match data below. NEVER invent any number, player, or fact not in the JSON. If the JSON does not contain the answer, refuse politely.\n\nMatch Data:\n${context}\n\nQuestion: ${question}`,
                },
              ],
            },
          ],
          generationConfig: { temperature: 0, maxOutputTokens: 150 },
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } finally {
    clearTimeout(timeout);
  }
}

module.exports = {
  generateBallCommentary,
  moderateChatMessage,
  generateInningsSummary,
  answerMatchQuestion,
};
