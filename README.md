# Krikbuzz Live — Real-Time Cricket Match Centre with AI

A full-stack, mobile-first, dark-themed live cricket match centre featuring sub-second WebSocket delivery, missed-ball replay on reconnect, over-by-over predictions & leaderboard, AI-moderated fan chat, grounded "Ask the Match" AI assistant (with voice support), and an always-live `demo` match simulator.

## Quick Start

```bash
# Install dependencies (already installed if cloned with node_modules)
npm run install:all

# Build frontend
npm run build

# Start server (serves API, WebSocket /ws, and built React UI on http://localhost:3000)
npm start

# Run contract & unit tests
npm test
```

### Accounts
- **Fan**: `fan@krikbuzz.live` / `fan123`


Optional `.env` variables:
- `PORT` (default `3000`)
- `JWT_SECRET` (default dev secret)
- `GEMINI_API_KEY` (optional; deterministic grounded AI engine works out-of-the-box without any external API key)

## API & WebSocket Contract
- `GET /api/health` → `{ "status": "ok" }`
- `POST /api/auth/signup` `{ email, password, name, phone_number?, gender?, date_of_birth? }` → `{ token, user }` (enforces `role: "fan"`)
- `POST /api/auth/login` `{ email, password }` → `{ token, user }`
- `GET /api/auth/me` → `{ user, stats }`
- `PATCH /api/auth/me` `{ name?, phone_number?, gender?, date_of_birth? }` → `{ token, user }`
- `GET /api/matches` & `GET /api/matches/:id`
- `GET /api/matches/:id/balls?since=<seq>` → `{ balls: [...] }`
- `WS /ws?matchId=<id>&since=<seq>` → replays missed balls (`seq > since`) in order before live `{ type: "ball", seq, ball }` frames
- `POST /api/matches/:id/predictions` `{ innings, over, bucket }` (`0-5`, `6-10`, `11+`)
- `GET /api/matches/:id/leaderboard`
- `POST /api/matches/:id/chat` `{ text }` (5 msg/10s rate limit → `429`, AI moderation → `422`)
- `POST /api/matches/:id/ask` `{ question }` → `{ answer }`
- `POST /api/matches/:id/simulate` (Admin only)

## Architecture Notes
1. **Reconnect Replay**: Every delivery has a monotonically increasing `seq` per match stored in SQLite (`balls(match_id, seq)`). When a client reconnects to `/ws?matchId=<id>&since=<seq>`, the server queries `seq > since ORDER BY seq ASC` synchronously and streams all missed deliveries before adding the socket to the live broadcast room.
2. **Grounded AI**: Ball commentary and "Ask the Match" compute answers directly from stored SQLite match state and deliveries. Out-of-scope questions (weather, pitch, future winners) are explicitly refused rather than hallucinated.
3. **Scaling to 100,000 Fans**: On a single Node process, WebSocket fan-out + SQLite reads per ball for 100k sockets would saturate single-thread event loop CPU and file descriptor limits. Scaling out uses Redis Pub/Sub across multiple stateless WS gateway nodes, an in-memory/Redis ring buffer for recent `seq` replays, and Postgres/read-replicas for persistent writes.
