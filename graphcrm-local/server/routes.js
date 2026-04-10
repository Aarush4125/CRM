import { Router } from 'express';
import { randomUUID } from 'crypto';
import { db } from './db.js';
import { v4 as uuidv4 } from 'uuid';
import { processActivityForScoring, runAutomationRules, createNotification, seedDefaultRules } from './automation.js';
import { broadcast } from './websocket.js';
import { sendEmail, isSmtpConfigured } from './mailer.js';

const router = Router();

// ─── Helpers ──────────────────────────────
const send = (res, data) => res.json({ ok: true, data });
const err  = (res, msg, status = 400) => res.status(status).json({ ok: false, error: msg });

function formatLead(r) {
  if (!r) return null;
  return {
    id: r.id, name: r.name, email: r.email, phone: r.phone,
    title: r.title, company: r.company, industry: r.industry,
    leadSource: r.lead_source, status: r.status, leadScore: r.lead_score,
    assignedRep: r.assigned_rep, accountId: r.account_id,
    tags: JSON.parse(r.tags || '[]'), createdAt: r.created_at, updatedAt: r.updated_at,
  };
}
function formatAccount(r) {
  if (!r) return null;
  return {
    id: r.id, companyName: r.company_name, industry: r.industry,
    companySize: r.company_size, location: r.location,
    revenueEstimate: r.revenue_estimate, website: r.website, createdAt: r.created_at,
  };
}
function formatDeal(r) {
  if (!r) return null;
  return {
    id: r.id, accountId: r.account_id, leadId: r.lead_id, title: r.title,
    value: r.value, stage: r.stage, probability: r.probability,
    closeDate: r.close_date, createdAt: r.created_at,
  };
}
function formatActivity(r) {
  if (!r) return null;
  return { id: r.id, leadId: r.lead_id, type: r.type, notes: r.notes, timestamp: r.timestamp };
}
function formatTask(r) {
  if (!r) return null;
  return {
    id: r.id, leadId: r.lead_id, taskType: r.task_type, description: r.description,
    dueDate: r.due_date, status: r.status, createdBy: r.created_by,
    automationRuleId: r.automation_rule_id, createdAt: r.created_at,
  };
}
function formatNote(r) {
  if (!r) return null;
  return { id: r.id, leadId: r.lead_id, content: r.content, createdBy: r.created_by, createdAt: r.created_at };
}
function formatRule(r) {
  if (!r) return null;
  return {
    id: r.id, name: r.name, trigger: JSON.parse(r.trigger),
    action: JSON.parse(r.action), isActive: !!r.is_active, createdAt: r.created_at,
  };
}
function formatNotification(r) {
  if (!r) return null;
  return { id: r.id, title: r.title, message: r.message, type: r.type, leadId: r.lead_id, read: !!r.read, createdAt: r.created_at };
}
function formatEmail(r) {
  if (!r) return null;
  return {
    id: r.id, leadId: r.lead_id, subject: r.subject, body: r.body,
    status: r.status, automationRuleId: r.automation_rule_id,
    scheduledAt: r.scheduled_at, createdAt: r.created_at,
  };
}

// ─── LEADS ────────────────────────────────────────────────────────────────────
router.get('/leads', (req, res) => {
  send(res, db.prepare(`SELECT * FROM leads ORDER BY created_at DESC`).all().map(formatLead));
});
router.get('/leads/:id', (req, res) => {
  const row = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(req.params.id);
  if (!row) return err(res, 'Lead not found', 404);
  send(res, formatLead(row));
});
router.post('/leads', (req, res) => {
  const { name, email, phone, title, company, industry, leadSource, status, leadScore, assignedRep, accountId } = req.body;
  if (!name || !email) return err(res, 'name and email are required');
  const id = uuidv4();
  db.prepare(`INSERT INTO leads (id,name,email,phone,title,company,industry,lead_source,status,lead_score,assigned_rep,account_id)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
    .run(id, name, email, phone||null, title||null, company||null, industry||null,
      leadSource||null, status||'new', leadScore||0, assignedRep||null, accountId||null);
  const lead = formatLead(db.prepare(`SELECT * FROM leads WHERE id=?`).get(id));
  broadcast({ type: 'leads:created', data: lead });
  setTimeout(() => runAutomationRules('lead_created', { ...lead, leadId: id }), 50);
  send(res, lead);
});
router.patch('/leads/:id', (req, res) => {
  const { id } = req.params;
  const row = db.prepare(`SELECT * FROM leads WHERE id=?`).get(id);
  if (!row) return err(res, 'Not found', 404);
  const fields = { name:'name', email:'email', phone:'phone', title:'title', company:'company',
    industry:'industry', leadSource:'lead_source', status:'status', leadScore:'lead_score',
    assignedRep:'assigned_rep', accountId:'account_id', tags:'tags' };
  const updates = []; const vals = [];
  for (const [jsKey, dbCol] of Object.entries(fields)) {
    if (req.body[jsKey] !== undefined) {
      updates.push(`${dbCol} = ?`);
      vals.push(jsKey === 'tags' ? JSON.stringify(req.body[jsKey]) : req.body[jsKey]);
    }
  }
  if (!updates.length) return send(res, formatLead(row));
  updates.push(`updated_at = datetime('now')`);
  vals.push(id);
  db.prepare(`UPDATE leads SET ${updates.join(', ')} WHERE id=?`).run(...vals);
  const updated = formatLead(db.prepare(`SELECT * FROM leads WHERE id=?`).get(id));
  broadcast({ type: 'leads:updated', data: updated });
  if (req.body.leadScore !== undefined)
    setTimeout(() => runAutomationRules('lead_score_changed', { ...updated, leadId: id }), 50);
  send(res, updated);
});
router.delete('/leads/:id', (req, res) => {
  db.prepare(`DELETE FROM leads WHERE id=?`).run(req.params.id);
  broadcast({ type: 'leads:deleted', data: { id: req.params.id } });
  send(res, { id: req.params.id });
});

// ─── BULK DELETE LEADS ────────────────────────────────────────────────────────
router.post('/leads/bulk-delete', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || !ids.length) return err(res, 'ids array required');
  const del = db.prepare(`DELETE FROM leads WHERE id=?`);
  db.transaction(ids => { for (const id of ids) { del.run(id); broadcast({ type: 'leads:deleted', data: { id } }); } })(ids);
  send(res, { deleted: ids.length });
});

// ─── ACCOUNTS ─────────────────────────────────────────────────────────────────
router.get('/accounts', (req, res) => {
  send(res, db.prepare(`SELECT * FROM accounts ORDER BY created_at DESC`).all().map(formatAccount));
});
router.post('/accounts', (req, res) => {
  const { companyName, industry, companySize, location, revenueEstimate, website } = req.body;
  if (!companyName) return err(res, 'companyName required');
  const id = uuidv4();
  db.prepare(`INSERT INTO accounts (id,company_name,industry,company_size,location,revenue_estimate,website) VALUES (?,?,?,?,?,?,?)`)
    .run(id, companyName, industry||null, companySize||null, location||null, revenueEstimate||0, website||null);
  const acc = formatAccount(db.prepare(`SELECT * FROM accounts WHERE id=?`).get(id));
  broadcast({ type: 'accounts:created', data: acc });
  send(res, acc);
});
router.patch('/accounts/:id', (req, res) => {
  const map = { companyName:'company_name', industry:'industry', companySize:'company_size',
    location:'location', revenueEstimate:'revenue_estimate', website:'website' };
  const updates = []; const vals = [];
  for (const [k, col] of Object.entries(map)) {
    if (req.body[k] !== undefined) { updates.push(`${col}=?`); vals.push(req.body[k]); }
  }
  if (updates.length) { vals.push(req.params.id); db.prepare(`UPDATE accounts SET ${updates.join(',')} WHERE id=?`).run(...vals); }
  const acc = formatAccount(db.prepare(`SELECT * FROM accounts WHERE id=?`).get(req.params.id));
  broadcast({ type: 'accounts:updated', data: acc });
  send(res, acc);
});
router.delete('/accounts/:id', (req, res) => {
  db.prepare(`DELETE FROM accounts WHERE id=?`).run(req.params.id);
  broadcast({ type: 'accounts:deleted', data: { id: req.params.id } });
  send(res, { id: req.params.id });
});

// ─── DEALS ────────────────────────────────────────────────────────────────────
router.get('/deals', (req, res) => {
  send(res, db.prepare(`SELECT * FROM deals ORDER BY created_at DESC`).all().map(formatDeal));
});
router.post('/deals', (req, res) => {
  const { accountId, leadId, title, value, stage, probability, closeDate } = req.body;
  const id = uuidv4();
  db.prepare(`INSERT INTO deals (id,account_id,lead_id,title,value,stage,probability,close_date) VALUES (?,?,?,?,?,?,?,?)`)
    .run(id, accountId||null, leadId||null, title||null, value||0, stage||'New Lead', probability||10, closeDate||null);
  const deal = formatDeal(db.prepare(`SELECT * FROM deals WHERE id=?`).get(id));
  broadcast({ type: 'deals:created', data: deal });
  send(res, deal);
});
router.patch('/deals/:id', (req, res) => {
  const map = { accountId:'account_id', leadId:'lead_id', title:'title', value:'value', stage:'stage', probability:'probability', closeDate:'close_date' };
  const updates = []; const vals = [];
  for (const [k, col] of Object.entries(map)) {
    if (req.body[k] !== undefined) { updates.push(`${col}=?`); vals.push(req.body[k]); }
  }
  if (updates.length) { vals.push(req.params.id); db.prepare(`UPDATE deals SET ${updates.join(',')} WHERE id=?`).run(...vals); }
  const deal = formatDeal(db.prepare(`SELECT * FROM deals WHERE id=?`).get(req.params.id));
  broadcast({ type: 'deals:updated', data: deal });
  if (req.body.stage) setTimeout(() => runAutomationRules('deal_stage_changed', { ...deal, dealId: req.params.id }), 50);
  send(res, deal);
});
router.delete('/deals/:id', (req, res) => {
  db.prepare(`DELETE FROM deals WHERE id=?`).run(req.params.id);
  broadcast({ type: 'deals:deleted', data: { id: req.params.id } });
  send(res, { id: req.params.id });
});

// ─── ACTIVITIES ───────────────────────────────────────────────────────────────
router.get('/activities', (req, res) => {
  const q = req.query.leadId
    ? db.prepare(`SELECT * FROM activities WHERE lead_id=? ORDER BY timestamp DESC`).all(req.query.leadId)
    : db.prepare(`SELECT * FROM activities ORDER BY timestamp DESC`).all();
  send(res, q.map(formatActivity));
});
router.post('/activities', (req, res) => {
  const { leadId, type, notes } = req.body;
  if (!leadId || !type) return err(res, 'leadId and type required');
  const id = uuidv4();
  db.prepare(`INSERT INTO activities (id,lead_id,type,notes) VALUES (?,?,?,?)`).run(id, leadId, type, notes||null);
  const activity = formatActivity(db.prepare(`SELECT * FROM activities WHERE id=?`).get(id));
  const lead = db.prepare(`SELECT * FROM leads WHERE id=?`).get(leadId);
  if (lead) processActivityForScoring(activity, lead);
  broadcast({ type: 'activities:created', data: activity });
  setTimeout(() => runAutomationRules('activity_logged', { ...activity }), 50);
  send(res, activity);
});
router.delete('/activities/:id', (req, res) => {
  db.prepare(`DELETE FROM activities WHERE id=?`).run(req.params.id);
  broadcast({ type: 'activities:deleted', data: { id: req.params.id } });
  send(res, { id: req.params.id });
});

// ─── TASKS ────────────────────────────────────────────────────────────────────
router.get('/tasks', (req, res) => {
  const q = req.query.leadId
    ? db.prepare(`SELECT * FROM tasks WHERE lead_id=? ORDER BY created_at DESC`).all(req.query.leadId)
    : db.prepare(`SELECT * FROM tasks ORDER BY created_at DESC`).all();
  send(res, q.map(formatTask));
});
router.post('/tasks', (req, res) => {
  const { leadId, taskType, description, dueDate, status, createdBy } = req.body;
  if (!leadId) return err(res, 'leadId required');
  const id = uuidv4();
  db.prepare(`INSERT INTO tasks (id,lead_id,task_type,description,due_date,status,created_by) VALUES (?,?,?,?,?,?,?)`)
    .run(id, leadId, taskType||'follow_up', description||null, dueDate||null, status||'pending', createdBy||'user');
  const task = formatTask(db.prepare(`SELECT * FROM tasks WHERE id=?`).get(id));
  broadcast({ type: 'tasks:created', data: task });
  send(res, task);
});
router.patch('/tasks/:id', (req, res) => {
  const map = { taskType:'task_type', description:'description', dueDate:'due_date', status:'status' };
  const updates = []; const vals = [];
  for (const [k, col] of Object.entries(map)) {
    if (req.body[k] !== undefined) { updates.push(`${col}=?`); vals.push(req.body[k]); }
  }
  if (updates.length) { vals.push(req.params.id); db.prepare(`UPDATE tasks SET ${updates.join(',')} WHERE id=?`).run(...vals); }
  const task = formatTask(db.prepare(`SELECT * FROM tasks WHERE id=?`).get(req.params.id));
  broadcast({ type: 'tasks:updated', data: task });
  send(res, task);
});
router.delete('/tasks/:id', (req, res) => {
  db.prepare(`DELETE FROM tasks WHERE id=?`).run(req.params.id);
  broadcast({ type: 'tasks:deleted', data: { id: req.params.id } });
  send(res, { id: req.params.id });
});

// ─── NOTES ────────────────────────────────────────────────────────────────────
router.get('/notes', (req, res) => {
  const q = req.query.leadId
    ? db.prepare(`SELECT * FROM notes WHERE lead_id=? ORDER BY created_at DESC`).all(req.query.leadId)
    : db.prepare(`SELECT * FROM notes ORDER BY created_at DESC`).all();
  send(res, q.map(formatNote));
});
router.post('/notes', (req, res) => {
  const { leadId, content, createdBy } = req.body;
  if (!leadId || !content) return err(res, 'leadId and content required');
  const id = uuidv4();
  db.prepare(`INSERT INTO notes (id,lead_id,content,created_by) VALUES (?,?,?,?)`).run(id, leadId, content, createdBy||'user');
  const note = formatNote(db.prepare(`SELECT * FROM notes WHERE id=?`).get(id));
  broadcast({ type: 'notes:created', data: note });
  send(res, note);
});
router.delete('/notes/:id', (req, res) => {
  db.prepare(`DELETE FROM notes WHERE id=?`).run(req.params.id);
  broadcast({ type: 'notes:deleted', data: { id: req.params.id } });
  send(res, { id: req.params.id });
});

// ─── AUTOMATION RULES ─────────────────────────────────────────────────────────
router.get('/automation-rules', (req, res) => {
  send(res, db.prepare(`SELECT * FROM automation_rules ORDER BY created_at DESC`).all().map(formatRule));
});
router.post('/automation-rules', (req, res) => {
  const { name, trigger, action, isActive } = req.body;
  if (!name || !trigger || !action) return err(res, 'name, trigger, action required');
  const id = uuidv4();
  db.prepare(`INSERT INTO automation_rules (id,name,trigger,action,is_active) VALUES (?,?,?,?,?)`)
    .run(id, name, JSON.stringify(trigger), JSON.stringify(action), isActive !== false ? 1 : 0);
  const rule = formatRule(db.prepare(`SELECT * FROM automation_rules WHERE id=?`).get(id));
  broadcast({ type: 'rules:created', data: rule });
  send(res, rule);
});
router.patch('/automation-rules/:id', (req, res) => {
  const { name, trigger, action, isActive } = req.body;
  const updates = []; const vals = [];
  if (name      !== undefined) { updates.push('name=?');      vals.push(name); }
  if (trigger   !== undefined) { updates.push('trigger=?');   vals.push(JSON.stringify(trigger)); }
  if (action    !== undefined) { updates.push('action=?');    vals.push(JSON.stringify(action)); }
  if (isActive  !== undefined) { updates.push('is_active=?'); vals.push(isActive ? 1 : 0); }
  if (updates.length) { vals.push(req.params.id); db.prepare(`UPDATE automation_rules SET ${updates.join(',')} WHERE id=?`).run(...vals); }
  const rule = formatRule(db.prepare(`SELECT * FROM automation_rules WHERE id=?`).get(req.params.id));
  broadcast({ type: 'rules:updated', data: rule });
  send(res, rule);
});
router.delete('/automation-rules/:id', (req, res) => {
  db.prepare(`DELETE FROM automation_rules WHERE id=?`).run(req.params.id);
  broadcast({ type: 'rules:deleted', data: { id: req.params.id } });
  send(res, { id: req.params.id });
});

// ─── NOTIFICATIONS ────────────────────────────────────────────────────────────
router.get('/notifications', (req, res) => {
  send(res, db.prepare(`SELECT * FROM notifications WHERE read=0 ORDER BY created_at DESC LIMIT 30`).all().map(formatNotification));
});
router.patch('/notifications/:id/read', (req, res) => {
  db.prepare(`UPDATE notifications SET read=1 WHERE id=?`).run(req.params.id);
  send(res, { id: req.params.id });
});
router.post('/notifications/read-all', (req, res) => {
  db.prepare(`UPDATE notifications SET read=1 WHERE read=0`).run();
  send(res, { ok: true });
});

// ─── EMAIL QUEUE ──────────────────────────────────────────────────────────────
router.get('/email-queue', (req, res) => {
  send(res, db.prepare(`SELECT * FROM email_queue ORDER BY created_at DESC LIMIT 100`).all().map(formatEmail));
});
// test must come BEFORE /:id routes
router.post('/email-queue/test', async (req, res) => {
  const { to, subject, body } = req.body;
  if (!to) return err(res, 'to is required');
  if (!isSmtpConfigured()) return err(res, 'SMTP not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_FROM in .env');
  try {
    await sendEmail({ to, subject: subject || 'Test from GraphCRM', body: body || 'Hello!' });
    send(res, { message: `Test email sent to ${to}` });
  } catch (e) { err(res, `SMTP error: ${e.message}`); }
});
router.post('/email-queue/:id/send', async (req, res) => {
  const row = db.prepare(`SELECT * FROM email_queue WHERE id=?`).get(req.params.id);
  if (!row) return err(res, 'Email not found', 404);
  if (row.status !== 'queued') return err(res, `Cannot send email with status "${row.status}"`);
  let toAddress = null;
  if (row.lead_id) { const lead = db.prepare(`SELECT email FROM leads WHERE id=?`).get(row.lead_id); toAddress = lead?.email; }
  if (!toAddress) return err(res, 'No recipient email address found for this lead');
  try {
    await sendEmail({ to: toAddress, subject: row.subject, body: row.body });
    db.prepare(`UPDATE email_queue SET status='sent' WHERE id=?`).run(req.params.id);
    send(res, formatEmail(db.prepare(`SELECT * FROM email_queue WHERE id=?`).get(req.params.id)));
  } catch (e) {
    db.prepare(`UPDATE email_queue SET status='failed' WHERE id=?`).run(req.params.id);
    err(res, `Failed to send: ${e.message}`);
  }
});
router.post('/email-queue/:id/cancel', (req, res) => {
  const row = db.prepare(`SELECT * FROM email_queue WHERE id=?`).get(req.params.id);
  if (!row) return err(res, 'Email not found', 404);
  db.prepare(`UPDATE email_queue SET status='cancelled' WHERE id=?`).run(req.params.id);
  send(res, formatEmail(db.prepare(`SELECT * FROM email_queue WHERE id=?`).get(req.params.id)));
});

// ─── AI SCORE ─────────────────────────────────────────────────────────────────
router.get('/ai/score-explain/:leadId', (req, res) => {
  const lead = db.prepare(`SELECT * FROM leads WHERE id=?`).get(req.params.leadId);
  if (!lead) return err(res, 'Lead not found', 404);
  const activities = db.prepare(`SELECT * FROM activities WHERE lead_id=? ORDER BY timestamp DESC`).all(lead.id);
  const W = { demo:20, meeting:15, webinar:10, download:8, call:5, email:2 };
  const byType = {};
  for (const a of activities) {
    byType[a.type] = byType[a.type] || { count:0, points:0 };
    byType[a.type].count++; byType[a.type].points += W[a.type] || 1;
  }
  const factors = Object.entries(byType).map(([type, d]) => ({ label: `${type} activities`, points: d.points, note: `${d.count}× logged` }));
  const gap = lead.lead_score - factors.reduce((s, f) => s + f.points, 0);
  if (gap > 0) factors.push({ label: 'Base profile', points: gap, note: 'Source, status, industry' });
  const recommendation = lead.lead_score >= 80
    ? `${lead.name} is hot — call or demo this week.`
    : lead.lead_score >= 50
    ? `${lead.name} is warming. Log a demo (+20) to push past 80.`
    : `${lead.name} has low engagement. Add to nurture sequence.`;
  send(res, { score: lead.lead_score, factors: factors.slice(0, 6), recommendation, activityCount: activities.length, lastActivity: activities[0]?.timestamp ?? null });
});
router.post('/ai/batch-score', (req, res) => {
  const leads = db.prepare(`SELECT * FROM leads`).all();
  const W = { demo:20, meeting:15, webinar:10, download:8, call:5, email:2 };
  const update = db.prepare(`UPDATE leads SET lead_score=?, updated_at=datetime('now') WHERE id=?`);
  db.transaction(() => {
    for (const lead of leads) {
      const acts = db.prepare(`SELECT type FROM activities WHERE lead_id=?`).all(lead.id);
      update.run(Math.min(100, acts.reduce((s, a) => s + (W[a.type] || 1), 0)), lead.id);
    }
  })();
  broadcast({ type: 'refresh' });
  send(res, { recalculated: leads.length });
});

// ─── ANALYTICS ────────────────────────────────────────────────────────────────
router.get('/analytics/summary', (req, res) => {
  const leads = db.prepare(`SELECT * FROM leads`).all();
  const deals = db.prepare(`SELECT * FROM deals`).all();
  const activities = db.prepare(`SELECT * FROM activities`).all();
  const tasks = db.prepare(`SELECT * FROM tasks`).all();
  const closedWon = deals.filter(d => d.stage === 'Closed Won');
  send(res, {
    leads: {
      total: leads.length,
      hot: leads.filter(l => l.lead_score >= 80).length,
      qualified: leads.filter(l => l.status === 'qualified').length,
      avgScore: leads.length ? Math.round(leads.reduce((s, l) => s + l.lead_score, 0) / leads.length) : 0,
    },
    deals: {
      total: deals.length,
      pipeline: deals.reduce((s, d) => s + d.value, 0),
      closedRevenue: closedWon.reduce((s, d) => s + d.value, 0),
      closedCount: closedWon.length,
    },
    activities: { total: activities.length },
    tasks: { total: tasks.length, pending: tasks.filter(t => t.status === 'pending').length },
  });
});

router.get('/analytics/trends', (req, res) => {
  const days = Math.min(parseInt(req.query.days) || 14, 90);
  const leadsByDay = db.prepare(`
    SELECT date(created_at) as day, COUNT(*) as count
    FROM leads WHERE created_at >= date('now','-' || ? || ' days')
    GROUP BY day ORDER BY day ASC`).all(days);
  const dealsByDay = db.prepare(`
    SELECT date(created_at) as day, COUNT(*) as count, SUM(value) as value
    FROM deals WHERE created_at >= date('now','-' || ? || ' days')
    GROUP BY day ORDER BY day ASC`).all(days);
  const activitiesByDay = db.prepare(`
    SELECT date(timestamp) as day, type, COUNT(*) as count
    FROM activities WHERE timestamp >= date('now','-' || ? || ' days')
    GROUP BY day, type ORDER BY day ASC`).all(days);
  send(res, { leadsByDay, dealsByDay, activitiesByDay });
});

router.get('/analytics/funnel', (req, res) => {
  send(res, db.prepare(`SELECT stage, COUNT(*) as count, SUM(value) as value FROM deals GROUP BY stage`).all());
});

router.get('/analytics/reps', (req, res) => {
  send(res, db.prepare(`
    SELECT assigned_rep as rep, COUNT(*) as total_leads,
      SUM(CASE WHEN status='qualified' THEN 1 ELSE 0 END) as qualified,
      ROUND(AVG(lead_score),1) as avg_score
    FROM leads WHERE assigned_rep IS NOT NULL AND assigned_rep!=''
    GROUP BY assigned_rep ORDER BY qualified DESC`).all());
});

router.get('/analytics/sources', (req, res) => {
  send(res, db.prepare(`
    SELECT lead_source as source, COUNT(*) as count,
      ROUND(AVG(lead_score),1) as avg_score,
      SUM(CASE WHEN status='qualified' THEN 1 ELSE 0 END) as qualified
    FROM leads WHERE lead_source IS NOT NULL
    GROUP BY lead_source ORDER BY count DESC`).all());
});

// ─── WORKSPACES ───────────────────────────────────────────────────────────────
function ensureWorkspace() {
  let ws = db.prepare(`SELECT * FROM workspaces LIMIT 1`).get();
  if (!ws) {
    const id = randomUUID();
    db.prepare(`INSERT INTO workspaces (id,name,slug,owner,plan) VALUES (?,?,?,?,?)`)
      .run(id, 'My Workspace', 'default', 'admin', 'solo');
    ws = db.prepare(`SELECT * FROM workspaces WHERE id=?`).get(id);
  }
  return ws;
}
router.get('/workspace', (req, res) => {
  const ws = ensureWorkspace();
  send(res, { id: ws.id, name: ws.name, slug: ws.slug, owner: ws.owner, plan: ws.plan, createdAt: ws.created_at });
});
router.patch('/workspace', (req, res) => {
  const ws = ensureWorkspace();
  if (req.body.name) db.prepare(`UPDATE workspaces SET name=? WHERE id=?`).run(req.body.name, ws.id);
  const updated = db.prepare(`SELECT * FROM workspaces WHERE id=?`).get(ws.id);
  send(res, { id: updated.id, name: updated.name, slug: updated.slug, plan: updated.plan });
});
router.get('/workspace/members', (req, res) => {
  const ws = ensureWorkspace();
  const members = db.prepare(`SELECT * FROM workspace_members WHERE workspace_id=? ORDER BY joined_at DESC`).all(ws.id);
  send(res, members.map(m => ({ id: m.id, email: m.email, role: m.role, invitedBy: m.invited_by, joinedAt: m.joined_at })));
});
router.post('/workspace/invite', (req, res) => {
  const { email, role } = req.body;
  if (!email) return err(res, 'email is required');
  const ws = ensureWorkspace();
  const existing = db.prepare(`SELECT id FROM workspace_members WHERE workspace_id=? AND email=?`).get(ws.id, email);
  if (existing) return err(res, 'Member already in workspace');
  const id = randomUUID();
  db.prepare(`INSERT INTO workspace_members (id,workspace_id,email,role,invited_by) VALUES (?,?,?,?,?)`)
    .run(id, ws.id, email, role||'member', 'admin');
  send(res, { id, email, role: role||'member', workspaceId: ws.id });
});
router.delete('/workspace/members/:id', (req, res) => {
  db.prepare(`DELETE FROM workspace_members WHERE id=?`).run(req.params.id);
  send(res, { id: req.params.id });
});

// ─── GRAPH DATA ────────────────────────────────────────────────────────────────
router.get('/graph', (req, res) => {
  const leads = db.prepare(`SELECT * FROM leads LIMIT 50`).all();
  const accounts = db.prepare(`SELECT * FROM accounts`).all();
  const relationships = db.prepare(`SELECT * FROM lead_relationships`).all();

  const nodes = [
    ...accounts.map(a => ({
      id: `a_${a.id}`, type: 'company', label: a.company_name,
      metadata: { industry: a.industry, size: a.company_size, revenue: a.revenue_estimate }
    })),
    ...leads.map(l => ({
      id: `l_${l.id}`, type: 'lead', label: l.name,
      metadata: { score: l.lead_score / 100, industry: l.industry, status: l.status, assignedRep: l.assigned_rep }
    })),
  ];

  // Auto-build colleague_of edges: leads sharing the same account
  const colleagueEdges = [];
  const byAccount = {};
  for (const l of leads) {
    if (!l.account_id) continue;
    if (!byAccount[l.account_id]) byAccount[l.account_id] = [];
    byAccount[l.account_id].push(l.id);
  }
  for (const peers of Object.values(byAccount)) {
    for (let i = 0; i < peers.length; i++) {
      for (let j = i + 1; j < peers.length; j++) {
        colleagueEdges.push({
          source: `l_${peers[i]}`, target: `l_${peers[j]}`,
          relationship: 'colleague_of'
        });
      }
    }
  }

  const edges = [
    // works_at
    ...leads.filter(l => l.account_id).map(l => ({
      source: `l_${l.id}`, target: `a_${l.account_id}`, relationship: 'works_at'
    })),
    // colleague_of (auto-built)
    ...colleagueEdges,
    // referred / stored relationships
    ...relationships.map(r => ({
      source: `l_${r.from_lead_id}`, target: `l_${r.to_lead_id}`,
      relationship: r.type, strength: r.strength
    })),
  ];

  send(res, { nodes, edges });
});

// ─── LEAD RELATIONSHIPS ───────────────────────────────────────────────────────
router.get('/lead-relationships', (req, res) => {
  const rows = db.prepare(`SELECT * FROM lead_relationships ORDER BY created_at DESC`).all();
  send(res, rows.map(r => ({
    id: r.id, fromLeadId: r.from_lead_id, toLeadId: r.to_lead_id,
    type: r.type, strength: r.strength, notes: r.notes, createdAt: r.created_at
  })));
});

router.post('/lead-relationships', (req, res) => {
  const { fromLeadId, toLeadId, type, strength, notes } = req.body;
  if (!fromLeadId || !toLeadId || !type) return err(res, 'fromLeadId, toLeadId, and type are required');
  if (!['referred', 'colleague_of'].includes(type)) return err(res, 'type must be referred or colleague_of');
  const from = db.prepare(`SELECT id FROM leads WHERE id=?`).get(fromLeadId);
  const to   = db.prepare(`SELECT id FROM leads WHERE id=?`).get(toLeadId);
  if (!from) return err(res, 'fromLeadId not found');
  if (!to)   return err(res, 'toLeadId not found');
  const id = uuidv4();
  try {
    db.prepare(`INSERT INTO lead_relationships (id,from_lead_id,to_lead_id,type,strength,notes) VALUES (?,?,?,?,?,?)`)
      .run(id, fromLeadId, toLeadId, type, strength ?? 1.0, notes ?? null);
  } catch (e) {
    if (e.message.includes('UNIQUE')) return err(res, 'Relationship already exists');
    throw e;
  }
  const row = db.prepare(`SELECT * FROM lead_relationships WHERE id=?`).get(id);
  broadcast({ type: 'graph:updated' });
  send(res, { id: row.id, fromLeadId: row.from_lead_id, toLeadId: row.to_lead_id, type: row.type, strength: row.strength, notes: row.notes, createdAt: row.created_at });
});

router.delete('/lead-relationships/:id', (req, res) => {
  db.prepare(`DELETE FROM lead_relationships WHERE id=?`).run(req.params.id);
  broadcast({ type: 'graph:updated' });
  send(res, { id: req.params.id });
});

// ─── SEED ─────────────────────────────────────────────────────────────────────
router.post('/seed', (req, res) => {
  const count = db.prepare(`SELECT COUNT(*) as c FROM leads`).get();
  if (count.c > 0) return send(res, { message: 'Data already exists', count: count.c });
  const industries = ['Technology','Finance','Healthcare','Retail','Manufacturing'];
  const titles = ['CEO','CTO','VP Engineering','Marketing Director','Sales Manager','Product Manager'];
  const sources = ['Website','LinkedIn','Referral','Cold Outreach','Event'];
  const statuses = ['new','contacted','qualified','nurture'];
  const stages = ['New Lead','Qualified','Demo Scheduled','Proposal Sent','Negotiation','Closed Won','Closed Lost'];
  const actTypes = ['email','call','meeting','webinar','demo','download'];
  const companies = ['TechCorp','FinSolutions','HealthPlus','RetailCo','ManuTech','DataSystems','CloudBase','NexaAI'];
  const reps = ['Alice Kim','Bob Patel','Sara Wong','James Lee'];
  const tagSets = [['vip'],['trial'],['enterprise'],['smb'],['inbound'],['outbound'],[]];
  const names = ['Alex Rivera','Jordan Smith','Casey Chen','Sam Taylor','Morgan Lee','Drew Patel','Riley Kim','Jamie Cruz','Avery Wong','Quinn Baker','Blake Torres','Cameron Hall','Dakota Green','Emery White','Finley Brown'];
  db.transaction(() => {
    const accountIds = Array.from({ length: 8 }, (_, i) => {
      const id = uuidv4();
      db.prepare(`INSERT INTO accounts (id,company_name,industry,company_size,location,revenue_estimate) VALUES (?,?,?,?,?,?)`)
        .run(id, companies[i], industries[i%industries.length], ['10-50','50-200','200-1000','1000+'][i%4],
          ['San Francisco, CA','New York, NY','London, UK','Berlin, DE'][i%4],
          Math.floor(Math.random()*50000000)+1000000);
      return id;
    });
    const leadIds = names.map((name, i) => {
      const id = uuidv4();
      const score = Math.floor(Math.random()*90)+5;
      db.prepare(`INSERT INTO leads (id,name,email,title,company,industry,lead_source,status,lead_score,assigned_rep,account_id,tags) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`)
        .run(id, name, `${name.toLowerCase().replace(' ','.')}@example.com`, titles[i%titles.length],
          companies[i%companies.length], industries[i%industries.length], sources[i%sources.length],
          statuses[i%statuses.length], score, reps[i%reps.length], accountIds[i%accountIds.length],
          JSON.stringify(tagSets[i%tagSets.length]));
      return id;
    });
    for (let i = 0; i < 10; i++) {
      db.prepare(`INSERT INTO deals (id,account_id,lead_id,title,value,stage,probability,close_date) VALUES (?,?,?,?,?,?,?,?)`)
        .run(uuidv4(), accountIds[i%accountIds.length], leadIds[i%leadIds.length],
          `Deal with ${companies[i%companies.length]}`,
          Math.floor(Math.random()*90000)+10000, stages[i%stages.length],
          [10,25,50,65,80,100,5][i%7], `2026-0${(i%9)+1}-15`);
    }
    for (let i = 0; i < 20; i++) {
      const ago = new Date(Date.now()-Math.random()*7*86400000);
      db.prepare(`INSERT INTO activities (id,lead_id,type,notes,timestamp) VALUES (?,?,?,?,?)`)
        .run(uuidv4(), leadIds[i%leadIds.length], actTypes[i%actTypes.length], `Follow-up ${actTypes[i%actTypes.length]}`, ago.toISOString());
    }
    // Seed some referral relationships between leads
    const seededLeads = db.prepare(`SELECT id FROM leads ORDER BY created_at ASC LIMIT 15`).all();
    const referralPairs = [[0,1],[2,3],[4,5],[1,6],[3,7],[5,8],[0,9],[2,10]];
    for (const [fromIdx, toIdx] of referralPairs) {
      if (seededLeads[fromIdx] && seededLeads[toIdx]) {
        try {
          db.prepare(`INSERT OR IGNORE INTO lead_relationships (id,from_lead_id,to_lead_id,type,strength,notes) VALUES (?,?,?,?,?,?)`)
            .run(uuidv4(), seededLeads[fromIdx].id, seededLeads[toIdx].id, 'referred',
              parseFloat((0.5 + Math.random() * 0.5).toFixed(2)),
              'Seeded referral connection');
        } catch (_) {}
      }
    }

    createNotification('Welcome to GraphCRM 👋', 'Test data seeded. Explore your leads!', 'success');
  })();
  seedDefaultRules();
  send(res, { message: 'Data seeded successfully', leads: 15, accounts: 8, deals: 10, activities: 20, relationships: 8 });
});

// ─── STATUS ────────────────────────────────────────────────────────────────────
router.get('/status', (req, res) => {
  const leads = db.prepare(`SELECT COUNT(*) as c FROM leads`).get();
  const rules = db.prepare(`SELECT COUNT(*) as c FROM automation_rules`).get();
  send(res, { leads: leads.c, automationRules: rules.c, dbReady: true, smtpConfigured: isSmtpConfigured() });
});

export default router;
