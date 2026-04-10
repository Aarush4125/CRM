const API = 'http://localhost:3001/api';

async function apiFetch(path: string, options?: RequestInit) {
  const res = await fetch(`${API}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const json = await res.json();
  if (!json.ok) throw new Error(json.error || 'API error');
  return json.data;
}

// ─────────────────────────────────────────
// WebSocket — with heartbeat + reconnect + status broadcasting
// ─────────────────────────────────────────
type Listener = (event: any) => void;
type StatusListener = (status: 'connected' | 'disconnected' | 'reconnecting') => void;

const listeners: Listener[] = [];
const statusListeners: StatusListener[] = [];

let ws: WebSocket | null = null;
let wsReconnectTimer: ReturnType<typeof setTimeout> | null = null;
let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
let reconnectDelay = 1000; // starts at 1s, backs off
let intentionallyClosed = false;

function broadcastStatus(s: 'connected' | 'disconnected' | 'reconnecting') {
  statusListeners.forEach(fn => fn(s));
}

function startHeartbeat() {
  stopHeartbeat();
  heartbeatTimer = setInterval(() => {
    if (ws?.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'ping' }));
    }
  }, 15_000);
}

function stopHeartbeat() {
  if (heartbeatTimer) { clearInterval(heartbeatTimer); heartbeatTimer = null; }
}

function connectWS() {
  if (intentionallyClosed) return;
  try {
    ws = new WebSocket('ws://localhost:3001');

    ws.onopen = () => {
      reconnectDelay = 1000; // reset backoff on success
      startHeartbeat();
      broadcastStatus('connected');
    };

    ws.onmessage = (e) => {
      try {
        const event = JSON.parse(e.data);
        if (event.type === 'pong') return; // heartbeat reply — ignore
        listeners.forEach(fn => fn(event));
      } catch {}
    };

    ws.onclose = () => {
      stopHeartbeat();
      if (intentionallyClosed) {
        broadcastStatus('disconnected');
        return;
      }
      broadcastStatus('reconnecting');
      // Exponential backoff capped at 30s
      wsReconnectTimer = setTimeout(() => {
        reconnectDelay = Math.min(reconnectDelay * 2, 30_000);
        connectWS();
      }, reconnectDelay);
    };

    ws.onerror = () => ws?.close();
  } catch {}
}

export function disconnectWS() {
  intentionallyClosed = true;
  stopHeartbeat();
  if (wsReconnectTimer) clearTimeout(wsReconnectTimer);
  ws?.close();
}

connectWS();

export function onRealtimeEvent(fn: Listener): () => void {
  listeners.push(fn);
  return () => {
    const idx = listeners.indexOf(fn);
    if (idx !== -1) listeners.splice(idx, 1);
  };
}

export function onWSStatus(fn: StatusListener): () => void {
  statusListeners.push(fn);
  return () => {
    const idx = statusListeners.indexOf(fn);
    if (idx !== -1) statusListeners.splice(idx, 1);
  };
}

// ─────────────────────────────────────────
// Leads
// ─────────────────────────────────────────
export const leadService = {
  getAll: () => apiFetch('/leads'),
  getById: (id: string) => apiFetch(`/leads/${id}`),
  create: (data: any) => apiFetch('/leads', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) => apiFetch(`/leads/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => apiFetch(`/leads/${id}`, { method: 'DELETE' }),
  bulkDelete: (ids: string[]) => apiFetch('/leads/bulk-delete', { method: 'POST', body: JSON.stringify({ ids }) }),
};

// ─────────────────────────────────────────
// Accounts
// ─────────────────────────────────────────
export const accountService = {
  getAll: () => apiFetch('/accounts'),
  create: (data: any) => apiFetch('/accounts', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) => apiFetch(`/accounts/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => apiFetch(`/accounts/${id}`, { method: 'DELETE' }),
};

// ─────────────────────────────────────────
// Deals
// ─────────────────────────────────────────
export const dealService = {
  getAll: () => apiFetch('/deals'),
  create: (data: any) => apiFetch('/deals', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) => apiFetch(`/deals/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => apiFetch(`/deals/${id}`, { method: 'DELETE' }),
};

// ─────────────────────────────────────────
// Activities
// ─────────────────────────────────────────
export const activityService = {
  getAll: () => apiFetch('/activities'),
  getByLead: (leadId: string) => apiFetch(`/activities?leadId=${leadId}`),
  create: (data: any) => apiFetch('/activities', { method: 'POST', body: JSON.stringify(data) }),
  delete: (id: string) => apiFetch(`/activities/${id}`, { method: 'DELETE' }),
};

// ─────────────────────────────────────────
// Tasks
// ─────────────────────────────────────────
export const taskService = {
  getAll: () => apiFetch('/tasks'),
  getByLead: (leadId: string) => apiFetch(`/tasks?leadId=${leadId}`),
  create: (data: any) => apiFetch('/tasks', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) => apiFetch(`/tasks/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => apiFetch(`/tasks/${id}`, { method: 'DELETE' }),
};

// ─────────────────────────────────────────
// Notes
// ─────────────────────────────────────────
export const noteService = {
  getByLead: (leadId: string) => apiFetch(`/notes?leadId=${leadId}`),
  create: (data: any) => apiFetch('/notes', { method: 'POST', body: JSON.stringify(data) }),
  delete: (id: string) => apiFetch(`/notes/${id}`, { method: 'DELETE' }),
};

// ─────────────────────────────────────────
// Automation Rules
// ─────────────────────────────────────────
export const automationService = {
  getAll: () => apiFetch('/automation-rules'),
  create: (data: any) => apiFetch('/automation-rules', { method: 'POST', body: JSON.stringify(data) }),
  update: (id: string, data: any) => apiFetch(`/automation-rules/${id}`, { method: 'PATCH', body: JSON.stringify(data) }),
  delete: (id: string) => apiFetch(`/automation-rules/${id}`, { method: 'DELETE' }),
};

// ─────────────────────────────────────────
// Notifications
// ─────────────────────────────────────────
export const notificationService = {
  getUnread: () => apiFetch('/notifications'),
  markRead: (id: string) => apiFetch(`/notifications/${id}/read`, { method: 'PATCH' }),
  markAllRead: () => apiFetch('/notifications/read-all', { method: 'POST' }),
};

// ─────────────────────────────────────────
// Email Queue
// ─────────────────────────────────────────
export const emailQueueService = {
  getAll: () => apiFetch('/email-queue'),
  send: (id: string) => apiFetch(`/email-queue/${id}/send`, { method: 'POST' }),
  cancel: (id: string) => apiFetch(`/email-queue/${id}/cancel`, { method: 'POST' }),
  sendTest: (data: { to: string; subject: string; body: string }) =>
    apiFetch('/email-queue/test', { method: 'POST', body: JSON.stringify(data) }),
};

// ─────────────────────────────────────────
// AI Scoring
// ─────────────────────────────────────────
export const aiService = {
  explainScore: (leadId: string) => apiFetch(`/ai/score-explain/${leadId}`),
  batchScore: () => apiFetch('/ai/batch-score', { method: 'POST' }),
};

// ─────────────────────────────────────────
// Seed / Status
// ─────────────────────────────────────────
export const seedData = () => apiFetch('/seed', { method: 'POST' });
export const getStatus = () => apiFetch('/status');
