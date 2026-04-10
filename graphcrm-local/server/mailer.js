/**
 * server/mailer.js
 *
 * Lightweight nodemailer wrapper. Reads SMTP config from environment.
 * If SMTP is not configured, sendEmail() throws with a clear message
 * (so the API can return a helpful error rather than silently failing).
 *
 * Required .env variables:
 *   SMTP_HOST    — e.g. smtp.gmail.com | smtp.mailgun.org | localhost
 *   SMTP_PORT    — e.g. 587 (TLS) or 465 (SSL) or 25 (local)
 *   SMTP_SECURE  — "true" for port 465, leave blank/false for 587/25
 *   SMTP_USER    — SMTP username / email address
 *   SMTP_PASS    — SMTP password or app-specific password
 *   SMTP_FROM    — Sender name+email, e.g. "GraphCRM <noreply@yourco.com>"
 *
 * Gmail example:
 *   SMTP_HOST=smtp.gmail.com
 *   SMTP_PORT=587
 *   SMTP_USER=you@gmail.com
 *   SMTP_PASS=your-app-password     ← generate at myaccount.google.com/apppasswords
 *   SMTP_FROM=GraphCRM <you@gmail.com>
 *
 * Local dev (no real sending — preview in console):
 *   Leave all SMTP_ vars unset and emails will be logged to console only.
 */

import nodemailer from 'nodemailer';

const {
  SMTP_HOST,
  SMTP_PORT,
  SMTP_SECURE,
  SMTP_USER,
  SMTP_PASS,
  SMTP_FROM,
} = process.env;

export function isSmtpConfigured() {
  return !!(SMTP_HOST && SMTP_USER && SMTP_PASS);
}

function createTransport() {
  if (!isSmtpConfigured()) {
    // Return a null-transport for dev (logs to console, doesn't send)
    return nodemailer.createTransport({ jsonTransport: true });
  }

  return nodemailer.createTransport({
    host: SMTP_HOST,
    port: Number(SMTP_PORT) || 587,
    secure: SMTP_SECURE === 'true',
    auth: {
      user: SMTP_USER,
      pass: SMTP_PASS,
    },
  });
}

/**
 * Send an email.
 * @param {{ to: string, subject: string, body: string, html?: string }} opts
 */
export async function sendEmail({ to, subject, body, html }) {
  if (!isSmtpConfigured()) {
    // Dev mode: log to console and resolve (no actual send)
    console.log('\n📧 [Dev Email — SMTP not configured, not actually sent]');
    console.log(`   To:      ${to}`);
    console.log(`   Subject: ${subject}`);
    console.log(`   Body:    ${body}\n`);
    throw new Error('SMTP not configured. Set SMTP_HOST, SMTP_USER, SMTP_PASS, SMTP_FROM in .env');
  }

  const transport = createTransport();

  const info = await transport.sendMail({
    from: SMTP_FROM || SMTP_USER,
    to,
    subject,
    text: body,
    html: html || body.replace(/\n/g, '<br>'),
  });

  console.log(`📧 Email sent to ${to}: ${info.messageId}`);
  return info;
}
