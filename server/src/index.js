require('dotenv').config({
  path: require('node:path').resolve(__dirname, '../../.env'),
});
const http = require('node:http');
const { createDatabase } = require('./db');
const { createWsHub } = require('./wsHub');
const { createSimulator } = require('./simulator');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT || 3000);

async function startServer({ port = PORT, mongoUri, startDemo = true } = {}) {
  const db = await createDatabase(mongoUri);
  const server = http.createServer();
  const wsHub = createWsHub(server, db);
  const simulator = createSimulator(db, wsHub);
  const app = createApp(db, wsHub, simulator);

  server.on('request', app);

  if (startDemo) {
    await simulator.startDemoLoop(2500);
  }

  return new Promise((resolve) => {
    server.listen(port, () => {
      const address = server.address();
      const actualPort = typeof address === 'object' && address ? address.port : port;
      console.log(`Krikbuzz Live server running at http://localhost:${actualPort}`);
      resolve({
        server,
        db,
        wsHub,
        simulator,
        port: actualPort,
        close: () =>
          new Promise((res) => {
            simulator.stopAll();
            wsHub.close();
            server.close(async () => {
              await db.close();
              res();
            });
          }),
      });
    });
  });
}

if (require.main === module) {
  startServer()
    .then((instance) => {
      let shuttingDown = false;
      const shutdown = async (signal) => {
        if (shuttingDown) return;
        shuttingDown = true;
        console.log(`Received ${signal}, shutting down gracefully...`);
        try {
          await instance.close();
          process.exit(0);
        } catch (err) {
          console.error('Error during shutdown:', err);
          process.exit(1);
        }
      };
      process.once('SIGINT', () => shutdown('SIGINT'));
      process.once('SIGTERM', () => shutdown('SIGTERM'));
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

module.exports = { startServer };
