import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { createServer } from 'http';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { initDb } from './db.js';
import { seedDefaultRules } from './automation.js';
import { initWebSocket } from './websocket.js';
import routes from './routes.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.API_PORT || 3001;

// Init database
initDb();
seedDefaultRules();

const app = express();

app.use(cors({ origin: ['http://localhost:3000', 'http://127.0.0.1:3000'] }));
app.use(express.json());
app.use('/api', routes);

// Health check
app.get('/health', (req, res) => res.json({ ok: true, time: new Date().toISOString() }));

// Create HTTP server and attach WebSocket
const server = createServer(app);
initWebSocket(server);

server.listen(PORT, () => {
  console.log(`\n🚀 GraphCRM API running at http://localhost:${PORT}`);
  console.log(`📡 WebSocket listening on ws://localhost:${PORT}`);
  console.log(`🌐 Open your browser at http://localhost:3000\n`);
});
