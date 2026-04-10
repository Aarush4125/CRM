// ─────────────────────────────────────────────────────────────────────────────
// PHASE 2 ADDITIONS — paste these route blocks into server/routes.js
// Add them BEFORE the final `export default router;` line.
// Also add these imports at the top of routes.js:
//   import { sendEmail, isSmtpConfigured } from './mailer.js';
// ─────────────────────────────────────────────────────────────────────────────

// ─── BULK DELETE LEADS ────────────────────────────────────────────────────────
router.post('/leads/bulk-delete', (req, res) => {
  const { ids } = req.body;
  if (!Array.isArray(ids) || ids.length === 0) return err(res, 'ids array required');
  const del = db.prepare(`DELETE FROM leads WHERE id = ?`);
  const deleteMany = db.transaction((ids) => {
    for (const id of ids) {
      del.run(id);
      broadcast({ type: 'leads:deleted', data: { id } });
    }
  });
  deleteMany(ids);
  send(res, { deleted: ids.length });
});

// ─── EMAIL QUEUE ─────────────────────────────────────────────────────────────
function formatEmail(r) {
  if (!r) return null;
  return {
    id: r.id, leadId: r.lead_id, subject: r.subject, body: r.body,
    status: r.status, automationRuleId: r.automation_rule_id,
    scheduledAt: r.scheduled_at, createdAt: r.created_at
  };
}

router.get('/email-queue', (req, res) => {
  const rows = db.prepare(`SELECT * FROM email_queue ORDER BY created_at DESC LIMIT 100`).all();
  send(res, rows.map(formatEmail));
});

router.post('/email-queue/:id/send', async (req, res) => {
  const row = db.prepare(`SELECT * FROM email_queue WHERE id = ?`).get(req.params.id);
  if (!row) return err(res, 'Email not found', 404);
  if (row.status !== 'queued') return err(res, `Cannot send email with status "${row.status}"`);

  // Look up lead's email if we have a lead_id
  let toAddress = null;
  if (row.lead_id) {
    const lead = db.prepare(`SELECT email FROM leads WHERE id = ?`).get(row.lead_id);
    toAddress = lead?.email;
  }

  if (!toAddress) return err(res, 'No recipient email address found for this lead');

  try {
    await sendEmail({ to: toAddress, subject: row.subject, body: row.body });
    db.prepare(`UPDATE email_queue SET status = 'sent' WHERE id = ?`).run(req.params.id);
    send(res, formatEmail(db.prepare(`SELECT * FROM email_queue WHERE id = ?`).get(req.params.id)));
  } catch (e) {
    db.prepare(`UPDATE email_queue SET status = 'failed' WHERE id = ?`).run(req.params.id);
    err(res, `Failed to send: ${e.message}`);
  }
});

router.post('/email-queue/:id/cancel', (req, res) => {
  const row = db.prepare(`SELECT * FROM email_queue WHERE id = ?`).get(req.params.id);
  if (!row) return err(res, 'Email not found', 404);
  db.prepare(`UPDATE email_queue SET status = 'cancelled' WHERE id = ?`).run(req.params.id);
  send(res, formatEmail(db.prepare(`SELECT * FROM email_queue WHERE id = ?`).get(req.params.id)));
});

// Test send — sends to an arbitrary address (for SMTP verification)
router.post('/email-queue/test', async (req, res) => {
  const { to, subject, body } = req.body;
  if (!to) return err(res, 'to is required');
  if (!isSmtpConfigured()) return err(res, 'SMTP not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_FROM in .env');
  try {
    await sendEmail({ to, subject: subject || 'Test from GraphCRM', body: body || 'Hello!' });
    send(res, { message: `Test email sent to ${to}` });
  } catch (e) {
    err(res, `SMTP error: ${e.message}`);
  }
});

// ─── AI SCORE EXPLAIN ────────────────────────────────────────────────────────
router.get('/ai/score-explain/:leadId', (req, res) => {
  const lead = db.prepare(`SELECT * FROM leads WHERE id = ?`).get(req.params.leadId);
  if (!lead) return err(res, 'Lead not found', 404);

  const activities = db.prepare(`SELECT * FROM activities WHERE lead_id = ? ORDER BY timestamp DESC`).all(lead.id);

  // Build score factors from activity history
  const WEIGHTS = { demo: 20, meeting: 15, webinar: 10, download: 8, call: 5, email: 2 };
  const activityTotals = {};
  for (const a of activities) {
    activityTotals[a.type] = (activityTotals[a.type] || 0) + (WEIGHTS[a.type] || 1);
  }

  const factors = [];

  // Activity contributions
  for (const [type, total] of Object.entries(activityTotals)) {
    const count = activities.filter(a => a.type === type).length;
    factors.push({ label: `${type} activity`, points: total, note: `${count}× ${type}` });
  }

  // Clamp factors so they don't exceed current score
  const totalFromActivities = factors.reduce((s, f) => s + f.points, 0);
  const scoreGap = lead.lead_score - totalFromActivities;
  if (scoreGap > 0) {
    factors.push({ label: 'Base profile score', points: scoreGap, note: 'Industry, source, status' });
  }

  // Build recommendation
  let recommendation;
  if (lead.lead_score >= 80) {
    recommendation = `${lead.name} is a hot lead — they have ${activities.length} engagement touchpoints. Prioritize a call or demo scheduling this week.`;
  } else if (lead.lead_score >= 50) {
    recommendation = `${lead.name} is warming up with ${activities.length} interactions. Log a demo or meeting to push them past the 80-point threshold.`;
  } else {
    recommendation = `${lead.name} has low engagement (score: ${lead.lead_score}). Consider adding them to a nurture sequence or reassigning to a different rep.`;
  }

  send(res, {
    score: lead.lead_score,
    factors: factors.slice(0, 6), // cap at 6 factors for readability
    recommendation,
    activityCount: activities.length,
    lastActivity: activities[0]?.timestamp ?? null,
  });
});

router.post('/ai/batch-score', (req, res) => {
  // Recalculate all lead scores from scratch based on activity history
  const leads = db.prepare(`SELECT * FROM leads`).all();
  const WEIGHTS = { demo: 20, meeting: 15, webinar: 10, download: 8, call: 5, email: 2 };

  const update = db.prepare(`UPDATE leads SET lead_score = ?, updated_at = datetime('now') WHERE id = ?`);
  const recalc = db.transaction(() => {
    for (const lead of leads) {
      const activities = db.prepare(`SELECT type FROM activities WHERE lead_id = ?`).all(lead.id);
      const score = Math.min(100, activities.reduce((s, a) => s + (WEIGHTS[a.type] || 1), 0));
      update.run(score, lead.id);
    }
  });
  recalc();
  broadcast({ type: 'refresh' });
  send(res, { recalculated: leads.length });
});
