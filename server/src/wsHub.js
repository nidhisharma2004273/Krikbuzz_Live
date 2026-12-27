const { WebSocketServer, WebSocket } = require('ws');
const { URL } = require('node:url');

function createWsHub(server, db) {
  const wss = new WebSocketServer({ noServer: true });
  const matchRooms = new Map(); // matchId -> Set<WebSocket>

  server.on('upgrade', (request, socket, head) => {
    let pathname = '/';
    try {
      const parsed = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
      pathname = parsed.pathname;
    } catch {
      socket.destroy();
      return;
    }

    if (pathname !== '/ws') {
      socket.destroy();
      return;
    }

    wss.handleUpgrade(request, socket, head, (ws) => {
      wss.emit('connection', ws, request);
    });
  });

  wss.on('connection', async (ws, request) => {
    const parsed = new URL(request.url, `http://${request.headers.host || 'localhost'}`);
    const matchId = parsed.searchParams.get('matchId') || 'demo';
    const sinceParam = parsed.searchParams.get('since');
    const hasSince = sinceParam !== null && sinceParam !== '';
    const sinceSeq = hasSince ? Number(sinceParam) : null;

    ws.isAlive = true;
    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('close', () => {
      const room = matchRooms.get(matchId);
      if (room) {
        room.delete(ws);
        if (room.size === 0) {
          matchRooms.delete(matchId);
        }
      }
    });

    ws.on('error', () => {
      const room = matchRooms.get(matchId);
      if (room) room.delete(ws);
    });

    // Replay missed balls in order before joining live room
    if (hasSince && Number.isFinite(sinceSeq)) {
      try {
        const missedBalls = await db.models.Ball.find({
          match_id: matchId,
          seq: { $gt: sinceSeq },
        })
          .sort({ seq: 1 })
          .lean();

        for (const ball of missedBalls) {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ball', seq: ball.seq, ball, replay: true }));
          }
        }
      } catch (err) {
        console.error('WS replay error:', err.message);
      }
    }

    if (ws.readyState === WebSocket.OPEN) {
      if (!matchRooms.has(matchId)) {
        matchRooms.set(matchId, new Set());
      }
      matchRooms.get(matchId).add(ws);
    }
  });

  // Heartbeat every 30s to clean up stale sockets
  const heartbeat = setInterval(() => {
    for (const room of matchRooms.values()) {
      for (const ws of room) {
        if (!ws.isAlive) {
          ws.terminate();
          room.delete(ws);
          continue;
        }
        ws.isAlive = false;
        if (ws.readyState === WebSocket.OPEN) {
          ws.ping();
        }
      }
    }
  }, 30000);
  heartbeat.unref();

  function broadcast(matchId, payload) {
    const room = matchRooms.get(matchId);
    if (!room || room.size === 0) return;
    const message = JSON.stringify(payload);
    for (const ws of room) {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    }
  }

  function close() {
    clearInterval(heartbeat);
    wss.close();
  }

  return { broadcast, close, wss };
}

module.exports = { createWsHub };
