const app = require('./app');
const { connectDB } = require('./config/database');
const { startJobs } = require('./jobs/index');
const logger = require('./config/logger');
const http = require('http');
const WebSocket = require('ws');
const jwt = require('jsonwebtoken');
const { registerClient, removeClient } = require('./services/support.service');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 5000;

const uploadDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
const logDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logDir)) fs.mkdirSync(logDir, { recursive: true });

async function start() {
  await connectDB();
  startJobs();

  // Create HTTP server from Express app
  const server = http.createServer(app);

  // WebSocket server for live support chat
  const wss = new WebSocket.Server({ server, path: '/ws/support' });

  wss.on('connection', (ws, req) => {
    // Authenticate via ?token=JWT in query string
    const url = new URL(req.url, `http://localhost`);
    const token = url.searchParams.get('token');

    let decoded;
    try {
      decoded = jwt.verify(token, process.env.JWT_SECRET);
    } catch {
      ws.close(4001, 'Unauthorized');
      return;
    }

    const { userId, businessId } = decoded;
    registerClient(businessId, userId, ws);

    // Send connected confirmation
    ws.send(JSON.stringify({ type: 'connected', userId, businessId }));

    ws.on('close', () => {
      removeClient(businessId, userId);
      logger.info(`WS disconnected: ${userId}`);
    });

    ws.on('error', (err) => {
      logger.error('WS error:', err.message);
      removeClient(businessId, userId);
    });

    // Keep-alive ping
    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data);
        if (msg.type === 'ping') ws.send(JSON.stringify({ type: 'pong' }));
      } catch {}
    });
  });

  server.listen(PORT, () => logger.info(`Server running on port ${PORT} (HTTP + WebSocket)`));
}

start().catch(err => { logger.error('Startup error:', err); process.exit(1); });
