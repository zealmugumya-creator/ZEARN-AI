/**
 * Copyright (C) 2026 Mugumya Zeal. All rights reserved.
 */

/**
 * ZEARN OS — Business Intelligence Agent
 * Shift reports, executive briefings, goods ledger tracking
 * Phase 5 — runs on schedule (14:00, 22:00, 08:00 EAT) and on-demand
 */

import { getPool } from './db.js';
import { getShiftIncidents } from './evidenceChain.js';
import { getHighRiskStaff, getCameraHotspots } from './knowledgeGraph.js';

// ─── Goods Ledger ─────────────────────────────────────────────────────────────

export async function logGoodsMovement({ type, product, quantity, unit, loggedBy, notes = '', authorized = true }) {
  const pool = getPool();
  const res = await pool.query(
    `INSERT INTO goods_ledger
       (movement_type, product_name, quantity, unit, logged_by, notes, authorized)
     VALUES ($1,$2,$3,$4,$5,$6,$7)
     RETURNING id, logged_at`,
    [type, product, quantity, unit || 'units', loggedBy, notes, authorized]
  );
  return res.rows[0];
}

export async function getGoodsSummary(hoursBack = 24) {
  const pool = getPool();
  const res = await pool.query(
    `SELECT movement_type, product_name,
            SUM(quantity) AS total_quantity, unit,
            COUNT(*) AS movements,
            BOOL_OR(NOT authorized) AS has_unauthorized
     FROM goods_ledger
     WHERE logged_at > NOW() - ($1 || ' hours')::INTERVAL
     GROUP BY movement_type, product_name, unit
     ORDER BY has_unauthorized DESC, total_quantity DESC`,
    [String(hoursBack)]
  );
  return res.rows;
}

// ─── Shift Report ─────────────────────────────────────────────────────────────

export async function generateShiftReport(hoursBack = 8) {
  const [incidents, goods, riskStaff, hotspots] = await Promise.all([
    getShiftIncidents(hoursBack),
    getGoodsSummary(hoursBack),
    getHighRiskStaff(5),
    getCameraHotspots(),
  ]);

  const criticalCount  = incidents.filter(i => i.alert_level === 'CRITICAL').length;
  const highCount      = incidents.filter(i => i.alert_level === 'HIGH').length;
  const unackCount     = incidents.filter(i => !i.acknowledged && i.alert_level === 'CRITICAL').length;
  const unauthorizedGoods = goods.filter(g => g.has_unauthorized);

  const now = new Date();
  const kampalaTime = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Kampala' }));
  const h = kampalaTime.getHours();
  const shiftLabel = h < 14 ? 'MORNING SHIFT (06:00–14:00)'
    : h < 22 ? 'AFTERNOON SHIFT (14:00–22:00)' : 'NIGHT SHIFT (22:00–06:00)';

  const lines = [
    `╔══════════════════════════════════════════════╗`,
    `║      ZEARN SHIFT REPORT — ${shiftLabel.split('(')[0].trim()}      ║`,
    `╚══════════════════════════════════════════════╝`,
    `Generated: ${now.toLocaleString('en-UG', { timeZone: 'Africa/Kampala' })}`,
    `Period: Last ${hoursBack} hours`,
    '',
    `📊 SUMMARY`,
    `─────────────────────────────────────────────`,
    `Total Incidents:  ${incidents.length}`,
    `  🔴 Critical:   ${criticalCount}${unackCount > 0 ? ` (${unackCount} UNACKNOWLEDGED ⚠️)` : ''}`,
    `  🟠 High:       ${highCount}`,
    `  🟡 Medium:     ${incidents.filter(i => i.alert_level === 'MEDIUM').length}`,
    `  🟢 Low/Silent: ${incidents.filter(i => ['LOW','SILENT'].includes(i.alert_level)).length}`,
    `Goods Movements:  ${goods.reduce((s, g) => s + Number(g.movements), 0)}`,
    `Unauthorized:     ${unauthorizedGoods.length > 0 ? `⚠️ ${unauthorizedGoods.length} product categories` : '✅ None'}`,
    '',
  ];

  if (criticalCount > 0) {
    lines.push('🚨 CRITICAL INCIDENTS');
    lines.push('─────────────────────────────────────────────');
    for (const i of incidents.filter(i => i.alert_level === 'CRITICAL')) {
      const t = new Date(i.detected_at).toLocaleTimeString('en-UG', { timeZone: 'Africa/Kampala' });
      lines.push(`[${t}] ${i.camera_channel} — ${i.incident_type}`);
      lines.push(`  ${String(i.ai_reasoning).substring(0, 120)}${i.ai_reasoning.length > 120 ? '...' : ''}`);
      lines.push(`  Staff: ${i.staff_name || 'Unknown'} | Ack: ${i.acknowledged ? '✅' : '❌ REQUIRED'}`);
    }
    lines.push('');
  }

  if (unauthorizedGoods.length > 0) {
    lines.push('⚠️ UNAUTHORIZED GOODS MOVEMENTS');
    lines.push('─────────────────────────────────────────────');
    for (const g of unauthorizedGoods) {
      lines.push(`${g.product_name}: ${g.total_quantity} ${g.unit} (${g.movement_type})`);
    }
    lines.push('');
  }

  if (hotspots.length > 0) {
    lines.push('👁️ TOP CAMERA HOTSPOTS');
    lines.push('─────────────────────────────────────────────');
    for (const c of hotspots.slice(0, 5)) {
      lines.push(`${c.camera}: ${c.total_incidents} total incidents`);
    }
    lines.push('');
  }

  lines.push('⚠️ STAFF TO WATCH');
  lines.push('─────────────────────────────────────────────');
  if (riskStaff.length === 0) {
    lines.push('All staff trust scores normal ✅');
  } else {
    for (const s of riskStaff) {
      const risk = s.trust_score < 40 ? '🔴 MANAGEMENT REVIEW' : s.trust_score < 60 ? '🟠 HIGH RISK' : '🟡 WATCH';
      lines.push(`${s.name}: Trust ${s.trust_score}/100 — ${risk} (${s.incident_count} incidents)`);
    }
  }

  lines.push('');
  lines.push('─────────────────────────────────────────────');
  lines.push('ZEARN OS · Mugumya Zeal · Kampala, Uganda');

  return lines.join('\n');
}

// ─── Executive Daily Briefing ─────────────────────────────────────────────────

export async function generateExecutiveBriefing() {
  const [incidents24h, goods24h, riskStaff] = await Promise.all([
    getShiftIncidents(24),
    getGoodsSummary(24),
    getHighRiskStaff(3),
  ]);

  const totalIn  = goods24h.filter(g => g.movement_type === 'IN').reduce((s, g) => s + Number(g.total_quantity), 0);
  const totalOut = goods24h.filter(g => g.movement_type === 'OUT').reduce((s, g) => s + Number(g.total_quantity), 0);
  const criticalToday = incidents24h.filter(i => i.alert_level === 'CRITICAL').length;
  const dateStr = new Date().toLocaleDateString('en-UG', {
    timeZone: 'Africa/Kampala', weekday: 'long', year: 'numeric', month: 'long', day: 'numeric'
  });

  return {
    date: dateStr,
    securityStatus: criticalToday === 0 ? '✅ No critical incidents' : `🚨 ${criticalToday} critical incident(s)`,
    goodsMovement: { in: totalIn, out: totalOut, net: totalIn - totalOut },
    topRiskStaff: riskStaff,
    totalIncidents: incidents24h.length,
    actionRequired: incidents24h.some(i => !i.acknowledged && i.alert_level === 'CRITICAL'),
    briefingText: [
      `ZEARN DAILY BRIEFING — ${dateStr}`,
      '',
      `Security: ${criticalToday} critical incident(s) in last 24h`,
      `Total incidents: ${incidents24h.length}`,
      `Goods: ${totalIn} units in, ${totalOut} out (net: ${totalIn - totalOut > 0 ? '+' : ''}${totalIn - totalOut})`,
      `Staff Alerts: ${riskStaff.map(s => `${s.name} (trust: ${s.trust_score})`).join(', ') || 'None — all clear ✅'}`,
    ].join('\n'),
  };
}

// ─── Report Scheduler ─────────────────────────────────────────────────────────

export function startReportScheduler(alertFn) {
  const checkSchedule = () => {
    const now = new Date();
    const kampala = new Date(now.toLocaleString('en-US', { timeZone: 'Africa/Kampala' }));
    const h = kampala.getHours();
    const m = kampala.getMinutes();

    if ((h === 14 || h === 22) && m === 0) {
      generateShiftReport(8).then(report => {
        alertFn({ type: 'SHIFT_REPORT', message: report, level: 'INFO' });
      }).catch(console.error);
    }

    if (h === 8 && m === 0) {
      generateExecutiveBriefing().then(briefing => {
        alertFn({ type: 'EXECUTIVE_BRIEFING', message: briefing.briefingText, level: 'INFO' });
      }).catch(console.error);
    }
  };

  setInterval(checkSchedule, 60_000);
  console.log('📊 Report scheduler started — shift reports at 14:00 and 22:00 EAT, briefing at 08:00 EAT');
}
