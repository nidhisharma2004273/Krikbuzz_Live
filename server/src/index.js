require('dotenv').config({
  path: require('node:path').resolve(__dirname, '../../.env'),
});
const http = require('node:http');
const { createDatabase } = require('./db');
const { createWsHub } = require('./wsHub');
const { createSimulator } = require('./simulator');
const { createApp } = require('./app');

const PORT = Number(process.env.PORT || 3000);

function startServer({ port = PORT, dbPath, startDemo = true } = {}) {
  const db = createDatabase(dbPath);
  const server = http.createServer();
  const wsHub = createWsHub(server, db);
  const simulator = createSimulator(db, wsHub);
  const app = createApp(db, wsHub, simulator);

  server.on('request', app);

  if (startDemo) {
    simulator.startDemoLoop(2500);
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
            server.close(() => {
              db.close();
              res();
            });
          }),
      });
    });
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer };
