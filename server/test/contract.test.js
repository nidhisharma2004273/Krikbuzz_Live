const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const WebSocket = require('ws');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { startServer } = require('../src/index');

describe('Krikbuzz Live Contract & Feature Tests', () => {
  let mongod;
  let ctx;
  let baseUrl;
  let wsBaseUrl;
  let fanToken;
  let adminToken;

  before(async () => {
    mongod = await MongoMemoryServer.create();
    ctx = await startServer({
      port: 0,
      mongoUri: mongod.getUri(),
      startDemo: false,
    });
    baseUrl = `http://127.0.0.1:${ctx.port}`;
    wsBaseUrl = `ws://127.0.0.1:${ctx.port}`;
  });

  after(async () => {
    await ctx.close();
    if (mongod) await mongod.stop();
  });

  it('GET /api/health returns { status: "ok" }', async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.deepEqual(data, { status: 'ok' });
  });

  it('Auth signup & login enforce roles on server', async () => {
    const signupRes = await fetch(`${baseUrl}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'testfan@example.com',
        password: 'password123',
        name: 'Test Fan',
        role: 'admin', // attempt privilege escalation
      }),
    });
    assert.equal(signupRes.status, 201);
    const signupData = await signupRes.json();
    assert.ok(signupData.token);
    assert.equal(signupData.user.role, 'fan');
    fanToken = signupData.token;

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'admin@krikbuzz.live',
        password: 'admin123',
      }),
    });
    assert.equal(loginRes.status, 200);
    const loginData = await loginRes.json();
    assert.equal(loginData.user.role, 'admin');
    adminToken = loginData.token;
  });

  it('User profile: register, login, update, and validation', async () => {
    const call = async (method, path, body, token) => {
      const res = await fetch(`${baseUrl}${path}`, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(token && { Authorization: `Bearer ${token}` }),
        },
        body: body && JSON.stringify(body),
      });
      return { status: res.status, data: await res.json() };
    };
    const account = {
      name: 'Asha Rao',
      email: 'asha@example.com',
      password: 'password123',
      phone_number: '+919876543210',
      gender: 'FEMALE',
      date_of_birth: '2000-01-15',
    };

    for (const bad of [
      { email: 'nope' },
      { password: 'short' },
      { name: '   ' },
      { phone_number: '12ab' },
      { gender: 'X' },
      { date_of_birth: '2001-02-30' },
      { date_of_birth: '2999-01-01' },
    ]) {
      const res = await call('POST', '/api/auth/signup', { ...account, ...bad });
      assert.equal(res.status, 400, JSON.stringify(bad));
    }

    const signup = await call('POST', '/api/auth/signup', account);
    assert.equal(signup.status, 201);
    assert.equal(signup.data.user.password_hash, undefined);

    const dupPhone = await call('POST', '/api/auth/signup', {
      ...account,
      email: 'other@example.com',
    });
    assert.equal(dupPhone.status, 409);

    const login = await call('POST', '/api/auth/login', account);
    assert.equal(login.status, 200);
    assert.equal(login.data.user.phone_number, account.phone_number);
    assert.equal(login.data.user.date_of_birth, account.date_of_birth);

    assert.equal((await call('PATCH', '/api/auth/me', { name: 'X' })).status, 401);
    const update = await call(
      'PATCH',
      '/api/auth/me',
      { name: 'Asha R', phone_number: '', role: 'admin', email: 'x@example.com' },
      login.data.token
    );
    assert.equal(update.status, 200);

    const me = await call('GET', '/api/auth/me', null, update.data.token);
    assert.equal(me.data.user.name, 'Asha R');
    assert.equal(me.data.user.phone_number, null);
    assert.equal(me.data.user.gender, 'FEMALE');
    assert.equal(me.data.user.role, 'fan');
    assert.equal(me.data.user.email, account.email);
  });

  it('POST /api/matches/:id/simulate is admin only', async () => {
    const noAuth = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
    });
    assert.equal(noAuth.status, 401);

    const fanRes = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${fanToken}` },
    });
    assert.equal(fanRes.status, 403);

    const adminRes = await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'step',
        outcome: { runsBat: 4, extraType: null, extraRuns: 0, isWicket: false },
      }),
    });
    assert.equal(adminRes.status, 200);
    const data = await adminRes.json();
    assert.equal(data.ball.seq, 1);
    assert.equal(data.ball.runs_batsman, 4);
  });

  it('GET /api/matches and GET /api/matches/:id/balls?since=<seq>', async () => {
    // Emit 2 more balls
    await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'step',
        outcome: { runsBat: 6, extraType: null, extraRuns: 0, isWicket: false },
      }),
    });
    await fetch(`${baseUrl}/api/matches/demo/simulate`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        action: 'step',
        outcome: { runsBat: 1, extraType: null, extraRuns: 0, isWicket: false },
      }),
    });

    const matchesRes = await fetch(`${baseUrl}/api/matches`);
    assert.equal(matchesRes.status, 200);
    const matchesData = await matchesRes.json();
    assert.ok(matchesData.matches.some((m) => m.id === 'demo'));

    const ballsRes = await fetch(`${baseUrl}/api/matches/demo/balls?since=1`);
    assert.equal(ballsRes.status, 200);
    const ballsData = await ballsRes.json();
    assert.equal(ballsData.balls.length, 2);
    assert.equal(ballsData.balls[0].seq, 2);
    assert.equal(ballsData.balls[1].seq, 3);
  });

  it('WebSocket /ws?matchId=demo&since=1 replays missed balls in order before live ones', async () => {
    const received = [];
    await new Promise((resolve, reject) => {
      const ws = new WebSocket(`${wsBaseUrl}/ws?matchId=demo&since=1`);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error('WebSocket timeout'));
      }, 4000);

      ws.on('message', async (raw) => {
        const msg = JSON.parse(raw.toString());
        if (msg.type === 'ball') {
          received.push(msg);
          // After receiving the 2 replayed balls (seq 2, 3), emit a live ball (seq 4)
          if (received.length === 2) {
            await fetch(`${baseUrl}/api/matches/demo/simulate`, {
              method: 'POST',
              headers: {
                Authorization: `Bearer ${adminToken}`,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                action: 'step',
                outcome: { runsBat: 2, extraType: null, extraRuns: 0, isWicket: false },
              }),
            });
          }
          if (received.length === 3) {
            clearTimeout(timer);
            ws.close();
            resolve();
          }
        }
      });
      ws.on('error', reject);
    });

    assert.deepEqual(
      received.map((m) => m.seq),
      [2, 3, 4]
    );
  });

  it('Predictions: lock started overs, prevent duplicates, score 10/3/0, update leaderboard', async () => {
    // Over 1 has already started (4 balls bowled). Predicting over 1 must fail.
    const lockedRes = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ innings: 1, over: 1, bucket: '6-10' }),
    });
    assert.equal(lockedRes.status, 400);

    // Predict Over 2 as '6-10'
    const predRes = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ innings: 1, over: 2, bucket: '6-10' }),
    });
    assert.equal(predRes.status, 201);

    // Duplicate prediction for Over 2 must fail (409)
    const dupRes = await fetch(`${baseUrl}/api/matches/demo/predictions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ innings: 1, over: 2, bucket: '11+' }),
    });
    assert.equal(dupRes.status, 409);

    // Finish Over 1 (2 balls left) and bowl Over 2 (6 balls of 1 run = 6 runs -> bucket '6-10' -> 10 pts)
    for (let i = 0; i < 8; i++) {
      await fetch(`${baseUrl}/api/matches/demo/simulate`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${adminToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'step',
          outcome: { runsBat: 1, extraType: null, extraRuns: 0, isWicket: false },
        }),
      });
    }

    const lbRes = await fetch(`${baseUrl}/api/matches/demo/leaderboard`);
    assert.equal(lbRes.status, 200);
    const lbData = await lbRes.json();
    assert.equal(lbData.leaderboard.length, 1);
    assert.equal(lbData.leaderboard[0].points, 10);
  });

  it('Fan chat: AI moderation blocks abuse (422) and rate limit enforces 5 per 10s (429)', async () => {
    const abuseRes = await fetch(`${baseUrl}/api/matches/demo/chat`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: 'You are an idiot and asshole!' }),
    });
    assert.equal(abuseRes.status, 422);

    // Send 5 valid messages
    for (let i = 0; i < 5; i++) {
      const okRes = await fetch(`${baseUrl}/api/matches/demo/chat`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${fanToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ text: `Great shot #${i + 1}!` }),
      });
      assert.equal(okRes.status, 201);
    }

    // 6th message within 10s -> 429
    const rateRes = await fetch(`${baseUrl}/api/matches/demo/chat`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${fanToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ text: 'One too many!' }),
    });
    assert.equal(rateRes.status, 429);
  });

  it('Ask the match: grounded answers and refuses out-of-scope questions', async () => {
    const topRes = await fetch(`${baseUrl}/api/matches/demo/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Who is the top scorer?' }),
    });
    assert.equal(topRes.status, 200);
    const topData = await topRes.json();
    assert.match(topData.answer, /top scorer/i);

    const weatherRes = await fetch(`${baseUrl}/api/matches/demo/ask`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'What is the weather forecast today?' }),
    });
    assert.equal(weatherRes.status, 200);
    const weatherData = await weatherRes.json();
    assert.match(weatherData.answer, /don't have that information|stored match data/i);
  });
});
