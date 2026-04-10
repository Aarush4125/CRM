import { db } from './db.js';
import { v4 as uuidv4 } from 'uuid';
import { broadcast } from './websocket.js';

const SCORE_WEIGHTS = {
  email: 2, call: 5, meeting: 15, webinar: 10, demo: 20, download: 8
};

// ─────────────────────────────────────────
// Lead Scoring
// ─────────────────────────────────────────
export function processActivityForScoring(activity, lead) {
  const weight = SCORE_WEIGHTS[activity.type] || 1;
  const newScore = Math.min(100, (lead.lead_score || 0) + weight);

  if (newScore !== lead.lead_score) {
    db.prepare(`UPDATE leads SET lead_score = ?, updated_at = datetime('now') WHERE id = ?`)
      .run(newScore, lead.id);

    console.log(`📊 Scored: ${lead.name} ${lead.lead_score} → ${newScore}`);

    // Auto-qualify at 80+
    if (newScore >= 80 && lead.status !== 'qualified') {
      db.prepare(`UPDATE leads SET status = 'qualified', updated_at = datetime('now') WHERE id = ?`)
        .run(lead.id);

      const taskId = uuidv4();
      db.prepare(`INSERT INTO tasks (id, lead_id, task_type, description, due_date, status, created_by)
        VALUES (?, ?, 'call', ?, ?, 'pending', 'automation')`)
        .run(taskId, lead.id, `Hot lead ${lead.name} qualified — call within 24h`,
          new Date(Date.now() + 86400000).toISOString().split('T')[0]);

      createNotification('Lead Qualified 🎯', `${lead.name} reached score ${newScore} and was auto-qualified.`, 'success', lead.id);
    }

    // Run automation rules for score change
    runAutomationRules('lead_score_changed', { id: lead.id, leadId: lead.id, leadScore: newScore, ...lead });
  }
}

// ─────────────────────────────────────────
// General Automation Rule Engine
// ─────────────────────────────────────────
export function runAutomationRules(triggerType, payload) {
  try {
    const rules = db.prepare(`SELECT * FROM automation_rules WHERE is_active = 1`).all();

    for (const rule of rules) {
      const trigger = JSON.parse(rule.trigger);
      const action = JSON.parse(rule.action);

      if (trigger.type !== triggerType) continue;

      const conditionMet = evaluateCondition(trigger.conditions, payload);
      if (!conditionMet) continue;

      console.log(`⚡ Automation: "${rule.name}" triggered on ${triggerType}`);
      executeAction(rule.id, action, payload);
    }
  } catch (e) {
    console.error('Automation engine error:', e);
  }
}

function evaluateCondition(conditions, payload) {
  if (!conditions || !conditions.field) return true;
  const { field, operator, value } = conditions;
  const payloadValue = payload[field] ?? payload[snakeToCamel(field)];
  if (payloadValue === undefined) return false;

  switch (operator) {
    case '>':  return Number(payloadValue) > Number(value);
    case '<':  return Number(payloadValue) < Number(value);
    case '>=': return Number(payloadValue) >= Number(value);
    case '<=': return Number(payloadValue) <= Number(value);
    case '==': return String(payloadValue) === String(value);
    case '!=': return String(payloadValue) !== String(value);
    case 'contains': return String(payloadValue).toLowerCase().includes(String(value).toLowerCase());
    default: return true;
  }
}

function snakeToCamel(s) {
  return s.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function executeAction(ruleId, action, payload) {
  const leadId = payload.leadId || payload.id;

  switch (action.type) {
    case 'create_task': {
      if (!leadId) break;
      const id = uuidv4();
      const dueDate = new Date(Date.now() + (action.payload.dueDays || 1) * 86400000)
        .toISOString().split('T')[0];
      db.prepare(`INSERT INTO tasks (id, lead_id, task_type, description, due_date, status, created_by, automation_rule_id)
        VALUES (?, ?, ?, ?, ?, 'pending', 'automation', ?)`)
        .run(id, leadId, action.payload.taskType || 'follow_up',
          action.payload.description || 'Automation task', dueDate, ruleId);
      createNotification('Task Created', `Automation created a ${action.payload.taskType || 'follow_up'} task.`, 'info', leadId);
      break;
    }
    case 'send_email': {
      const id = uuidv4();
      db.prepare(`INSERT INTO email_queue (id, lead_id, subject, body, status, automation_rule_id)
        VALUES (?, ?, ?, ?, 'queued', ?)`)
        .run(id, leadId, action.payload.subject || 'Follow-up',
          action.payload.body || 'Hi there!', ruleId);
      createNotification('Email Queued 📧', `Automation queued email: "${action.payload.subject}".`, 'info', leadId);
      break;
    }
    case 'assign_sales_rep': {
      if (!leadId) break;
      db.prepare(`UPDATE leads SET assigned_rep = ?, updated_at = datetime('now') WHERE id = ?`)
        .run(action.payload.repName || 'Auto Assign', leadId);
      createNotification('Lead Assigned 👤', `Rep "${action.payload.repName}" assigned.`, 'info', leadId);
      break;
    }
    case 'update_lead_status': {
      if (!leadId) break;
      db.prepare(`UPDATE leads SET status = ?, updated_at = datetime('now') WHERE id = ?`)
        .run(action.payload.status, leadId);
      createNotification('Status Updated', `Lead status set to "${action.payload.status}".`, 'info', leadId);
      break;
    }
    case 'move_pipeline_stage': {
      const dealId = payload.dealId || payload.id;
      if (!dealId) break;
      db.prepare(`UPDATE deals SET stage = ? WHERE id = ?`).run(action.payload.stage, dealId);
      createNotification('Stage Updated 🚀', `Deal moved to ${action.payload.stage}.`, 'success', undefined);
      break;
    }
    default:
      console.warn('Unknown action type:', action.type);
  }

  // Broadcast change to frontend
  broadcast({ type: 'refresh' });
}

export function createNotification(title, message, type = 'info', leadId = null) {
  const id = uuidv4();
  db.prepare(`INSERT INTO notifications (id, title, message, type, lead_id, read)
    VALUES (?, ?, ?, ?, ?, 0)`)
    .run(id, title, message, type, leadId);
  broadcast({ type: 'notification', data: { id, title, message, type: type, leadId, read: false, createdAt: new Date().toISOString() } });
}

// ─────────────────────────────────────────
// Default rules seeder
// ─────────────────────────────────────────
export function seedDefaultRules() {
  const count = db.prepare(`SELECT COUNT(*) as c FROM automation_rules`).get();
  if (count.c > 0) return;

  const rules = [
    {
      name: 'High Score → Create Follow-up Task',
      trigger: { type: 'lead_score_changed', conditions: { field: 'leadScore', operator: '>=', value: 70 } },
      action: { type: 'create_task', payload: { taskType: 'call', description: 'Hot lead — call within 24h', dueDays: 1 } },
      isActive: true
    },
    {
      name: 'Demo Completed → Queue Email',
      trigger: { type: 'activity_logged', conditions: { field: 'type', operator: '==', value: 'demo' } },
      action: { type: 'send_email', payload: { subject: 'Thanks for the demo!', body: 'We hope you enjoyed the demo. Ready to move forward?' } },
      isActive: true
    },
    {
      name: 'New Lead → Assign Rep',
      trigger: { type: 'lead_created', conditions: null },
      action: { type: 'assign_sales_rep', payload: { repName: 'Auto Assign' } },
      isActive: false
    },
    {
      name: 'Cold Lead → Mark Nurture',
      trigger: { type: 'lead_score_changed', conditions: { field: 'leadScore', operator: '<', value: 20 } },
      action: { type: 'update_lead_status', payload: { status: 'nurture' } },
      isActive: true
    }
  ];

  for (const r of rules) {
    db.prepare(`INSERT INTO automation_rules (id, name, trigger, action, is_active)
      VALUES (?, ?, ?, ?, ?)`)
      .run(uuidv4(), r.name, JSON.stringify(r.trigger), JSON.stringify(r.action), r.isActive ? 1 : 0);
  }
  console.log('🌱 Seeded default automation rules');
}
