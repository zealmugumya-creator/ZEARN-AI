/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN OS — Alert Dispatcher
 * WhatsApp (CallMeBot free), Email (Gmail), Dashboard SSE
 * Critical alerts re-send every 5 minutes until acknowledged.
 * Phase 5
 *
 * Env vars needed:
 *   CALLMEBOT_APIKEY        — from callmebot.com (free, 5 min setup)
 *   ZEARN_WHATSAPP_PHONE    — e.g. 256755966690 (no +)
 *   GMAIL_USER              — mugumyazeal@gmail.com
 *   GMAIL_APP_PASSWORD      — Gmail app password (not your normal password)
 */

import https from 'https';
import nodemailer from 'nodemailer';
import { getUnacknowledgedCritical } from './evidenceChain.js';

// Connected dashboard SSE clients
const dashboardClients = new Set();

// ─── WhatsApp via CallMeBot ───────────────────────────────────────────────────

export async function sendWhatsApp(message, phone = null) {
  const targetPhone = phone || process.env.ZEARN_WHATSAPP_PHONE || '256755966690';
  const apiKey = process.env.CALLMEBOT_APIKEY;

  if (!apiKey) {
    console.warn('[AlertDispatcher] CALLMEBOT_APIKEY not set — WhatsApp skipped');
    return false;
  }

  // Truncate to 1500 chars — CallMeBot limit
  const encoded = encodeURIComponent(message.slice(0, 1500));
  const url = `https://api.callmebot.com/whatsapp.php?phone=${targetPhone}&text=${encoded}&apikey=${apiKey}`;

  return new Promise((resolve) => {
    https.get(url, (res) => {
      resolve(res.statusCode === 200);
    }).on('error', (err) => {
      console.error('[AlertDispatcher] WhatsApp error:', err.message);
      resolve(false);
    });
  });
}

// ─── Email via Gmail ──────────────────────────────────────────────────────────

export async function sendEmail(subject, body, to = null) {
  const emailTo = to || process.env.ZEARN_ALERT_EMAIL || process.env.GMAIL_USER;
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
    console.warn('[AlertDispatcher] Gmail not configured — email skipped');
    return false;
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });

  try {
    await transporter.sendMail({
      from: `ZEARN Security <${process.env.GMAIL_USER}>`,
      to: emailTo,
      subject,
      text: body,
      html: `<pre style="font-family:monospace;white-space:pre-wrap;font-size:13px">${body}</pre>`,
    });
    return true;
  } catch (err) {
    console.error('[AlertDispatcher] Email error:', err.message);
    return false;
  }
}

// ─── Dashboard SSE ────────────────────────────────────────────────────────────

export function registerDashboardClient(res) {
  dashboardClients.add(res);
  res.on('close', () => dashboardClients.delete(res));
}

export function pushToDashboard(event) {
  const data = `data: ${JSON.stringify(event)}\n\n`;
  for (const client of dashboardClients) {
    try { client.write(data); }
    catch { dashboardClients.delete(client); }
  }
}

// ─── Main Dispatch ────────────────────────────────────────────────────────────

export async function dispatch(incident) {
  const {
    incidentId, alertLevel, confidence,
    cameraChannel, incidentType, aiReasoning,
    detectedAt, staffName,
  } = incident;

  if (!alertLevel || alertLevel === 'SILENT') return;

  const timeStr = new Date(detectedAt || Date.now())
    .toLocaleString('en-UG', { timeZone: 'Africa/Kampala' });
  const pct = Math.round((confidence || 0) * 100);

  const shortMsg = [
    `🚨 ZEARN ALERT [${alertLevel}]`,
    `${incidentType} detected`,
    `Camera: ${cameraChannel}`,
    `Time: ${timeStr}`,
    `Confidence: ${pct}%`,
    staffName ? `Staff: ${staffName}` : '',
    `Ref: ${incidentId}`,
  ].filter(Boolean).join('\n');

  const fullMsg = `${shortMsg}\n\nDetails:\n${aiReasoning}`;

  // Always push to live dashboard
  pushToDashboard({
    type: 'INCIDENT',
    level: alertLevel,
    incidentId,
    cameraChannel,
    incidentType,
    confidence: pct,
    staffName,
    aiReasoning,
    detectedAt: detectedAt || new Date().toISOString(),
    requiresAcknowledgment: alertLevel === 'CRITICAL',
  });

  // LOW / MEDIUM → dashboard only
  if (alertLevel === 'LOW' || alertLevel === 'MEDIUM') return;

  // HIGH → WhatsApp to manager
  if (alertLevel === 'HIGH') {
    await sendWhatsApp(shortMsg);
    return;
  }

  // CRITICAL → WhatsApp + Email to all channels
  if (alertLevel === 'CRITICAL') {
    await Promise.allSettled([
      sendWhatsApp(fullMsg),
      sendEmail(`🚨 CRITICAL: ${incidentType} — ${cameraChannel}`, fullMsg),
    ]);
  }
}

// ─── Re-Alert Loop for Unacknowledged CRITICAL Incidents ─────────────────────

export function startReAlertLoop(intervalMinutes = 5) {
  setInterval(async () => {
    try {
      const unacked = await getUnacknowledgedCritical();
      if (!unacked.length) return;

      const msg = [
        `⚠️ ZEARN: ${unacked.length} UNACKNOWLEDGED CRITICAL INCIDENT(S)`,
        `Review and acknowledge in the ZEARN dashboard.`,
        '',
        ...unacked.map(i => {
          const t = new Date(i.detected_at).toLocaleTimeString('en-UG', { timeZone: 'Africa/Kampala' });
          return `• ${i.incident_type} @ ${i.camera_channel} — ${t}\n  Ref: ${i.incident_id}`;
        }),
      ].join('\n');

      await sendWhatsApp(msg);
      console.log(`[AlertDispatcher] Re-alerted on ${unacked.length} unacknowledged critical incident(s)`);
    } catch (err) {
      console.error('[AlertDispatcher] Re-alert loop error:', err.message);
    }
  }, intervalMinutes * 60 * 1000);

  console.log(`🔁 Re-alert loop started — every ${intervalMinutes} minutes for unacknowledged CRITICAL incidents`);
}
