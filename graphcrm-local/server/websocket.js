import { WebSocketServer } from 'ws';

let wss = null;

export function initWebSocket(server) {
  wss = new WebSocketServer({ server });

  wss.on('connection', (ws) => {
    console.log('🔌 Client connected');

    // Send a welcome event so the client knows it's live
    ws.send(JSON.stringify({ type: 'connected', data: { ts: Date.now() } }));

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(data);
        // Respond to heartbeat pings with a pong
        if (msg.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong', data: { ts: Date.now() } }));
        }
      } catch {}
    });

    ws.on('close', () => console.log('🔌 Client disconnected'));
    ws.on('error', (err) => console.error('WS error:', err.message));
  });

  console.log('✅ WebSocket server ready');
}

export function broadcast(data) {
  if (!wss) return;
  const msg = JSON.stringify(data);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) { // OPEN
      client.send(msg);
    }
  });
}
