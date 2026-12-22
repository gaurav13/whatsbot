import {
  getTenantById,
  isBulkEnabled,
  isMessageQuotaExceeded,
  isTenantPhoneMuted,
  loadTenantMutedPhoneSet,
  recordTenantMessage,
  createBulkCampaign,
  getBulkCampaign,
  getOpenBulkCampaignRow,
  getLatestBulkCampaignRow,
  claimBulkCampaign,
  setBulkCampaignState,
  touchBulkCampaign,
  refreshBulkCampaignCounts,
  nextPendingBulkRecipient,
  updateBulkRecipient,
  cancelPendingBulkRecipients,
  incrementBulkDailyUsage,
  listRecentBulkSentPhones,
  listTenantWarmPhoneSources,
  listDueBulkCampaigns,
  recoverBulkCampaignsOnBoot,
  logBulkMessageOutcome,
  sanitizeBulkError,
  acquireTenantOutboundLock,
  renewTenantOutboundLock,
  releaseTenantOutboundLock,
  BULK_RESUMABLE_STATUSES,
} from './db.js';
import { getConnectedTenantSock } from './sessionManager.js';
import {
  isEvolutionEnabled,
  isEvolutionConnected,
  getEvolutionSock,
  listEvolutionChatJids,
} from './services/evolutionGateway.js';
import { sendWithTyping, redactSecrets } from './whatsappSend.js';
import { normalizeBulkPhone } from './bulkRecipients.js';
import { normalizeStoredPhone, formatZonedDate } from './countries.js';
import {
  bulkPolicy,
  bulkToday,
  bulkAllowanceToday,
  inBulkWindow,
  nextBulkWindowStart,
  estimateBulkDays,
  formatHour,
} from './bulkSchedule.js';

function envInt(name, fallback, min, max) {
  const n = Math.round(Number(process.env[name]));
  if (!Number.isFinite(n) || !process.env[name]) return fallback;
  return Math.min(max, Math.max(min, n));
}

export const MAX_BULK_RECIPIENTS = envInt('BULK_MAX_RECIPIENTS', 1000, 1, 5000);
export const BULK_BATCH_SIZE = 15;
const DELAY_MIN_MS = 5_000;
const DELAY_MAX_MS = 12_000;
const BATCH_PAUSE_MIN_MS = 45_000;
const BATCH_PAUSE_MAX_MS = 60_000;
const MAX_CONSECUTIVE_FAILURES = envInt('BULK_MAX_CONSECUTIVE_FAILURES', 4, 3, 5);
const LOCK_TTL_MS = 180_000;
const LOCK_WAIT_MAX_MS = 10 * 60_000;
const HEARTBEAT_MS = 60_000;
const TICK_MS = 60_000;
const DISCONNECT_RETRY_MS = 2 * 60_000;
const FAILURE_PAUSE_MS = 60 * 60_000;
const QUOTA_RETRY_MS = 60 * 60_000;
const RESULT_LOG_LIMIT = 200;

/** In-process runtime for campaigns currently sending; DB holds the durable state. */
const runners = new Map();
let schedulerTimer = null;
let ticking = false;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function randomBetween(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
}

function later(ms) {
  return new Date(Date.now() + ms);
}

export function applyBulkTemplate(template, recipient = {}) {
  const name = String(recipient.name || '').trim();
  let text = String(template || '');
  if (name) {
    return text.replace(/\{\s*name\s*\}/gi, name);
  }
  text = text.replace(/\s*\{\s*name\s*\}\s*,/gi, ',');
  text = text.replace(/,\s*\{\s*name\s*\}/gi, '');
  text = text.replace(/\{\s*name\s*\}/gi, '');
  text = text.replace(/[ \t]{2,}/g, ' ');
  text = text.replace(/\s+([!?.,])/g, '$1');
  text = text.replace(/^[\s,;:\-]+/, '');
  text = text.replace(/\s+,/g, ',');
  return text.trim();
}

export function getTenantWhatsAppSock(tenantId) {
  if (isEvolutionEnabled()) {
    if (!isEvolutionConnected(tenantId)) return null;
    return getEvolutionSock(tenantId);
  }
  return getConnectedTenantSock(tenantId);
}

export function isTenantWhatsAppConnected(tenantId) {
  return Boolean(getTenantWhatsAppSock(tenantId));
}

export function isBulkJobRunning(tenantId) {
  return runners.has(String(tenantId || ''));
}

/** Recipients from our own parse endpoints are already E.164 digits; anything else is normalized. */
function normalizeSubmittedPhone(raw, tenant) {
  const value = String(raw ?? '').trim();
  return normalizeBulkPhone(value, tenant, { assumeInternational: /^\d+$/.test(value) });
}

async function loadWarmPhoneSet(tenantId, tenant) {
  const [sources, evoChats, everBulked] = await Promise.all([
    listTenantWarmPhoneSources(tenantId),
    listEvolutionChatJids(tenantId),
    listRecentBulkSentPhones(tenantId, 36500),
  ]);
  const warm = new Set();
  for (const p of sources.chats) {
    const n = normalizeBulkPhone(p, tenant, { assumeInternational: true });
    if (n) warm.add(n);
  }
  for (const p of [...sources.leads, ...sources.accounts]) {
    const n = normalizeBulkPhone(p, tenant);
    const stored = normalizeStoredPhone(p, tenant);
    if (n) warm.add(n);
    if (stored) warm.add(stored);
  }
  const bulked = new Set(everBulked);
  for (const jid of evoChats) {
    const n = normalizeBulkPhone(jid, tenant, { assumeInternational: true });
    // A chat that only exists because we bulk-messaged them earlier is not "warm".
    if (n && !bulked.has(n)) warm.add(n);
  }
  return warm;
}

/**
 * Normalize, dedupe and cap the list, then tag warm/cold and mark Bot Off / cool-down skips.
 * Order: warm pending → cold pending → skipped rows.
 */
export async function classifyBulkRecipients(tenantId, tenant, rawList = []) {
  const policy = bulkPolicy(tenant);
  const seen = new Set();
  const list = [];
  let duplicates = 0;
  let invalid = 0;
  let capped = 0;
  for (const row of Array.isArray(rawList) ? rawList : []) {
    const phone = normalizeSubmittedPhone(row?.phone ?? row, tenant);
    if (!phone) {
      invalid += 1;
      continue;
    }
    if (seen.has(phone)) {
      duplicates += 1;
      continue;
    }
    if (list.length >= MAX_BULK_RECIPIENTS) {
      capped += 1;
      continue;
    }
    seen.add(phone);
    list.push({ phone, name: String(row?.name || '').trim().slice(0, 120) });
  }

  const [mutedSet, recentSent, warmSet] = await Promise.all([
    loadTenantMutedPhoneSet(tenantId, tenant),
    listRecentBulkSentPhones(tenantId, policy.cooldownDays),
    loadWarmPhoneSet(tenantId, tenant),
  ]);
  const recentSet = new Set();
  for (const p of recentSent) {
    recentSet.add(p);
    const stored = normalizeStoredPhone(p, tenant);
    if (stored) recentSet.add(stored);
  }

  const warm = [];
  const cold = [];
  const skipped = [];
  for (const r of list) {
    const bucket = warmSet.has(r.phone) ? 'warm' : 'cold';
    if (mutedSet.has(r.phone)) {
      skipped.push({ ...r, bucket, status: 'skipped_muted', error: 'On the Bot Off list' });
    } else if (recentSet.has(r.phone)) {
      skipped.push({
        ...r,
        bucket,
        status: 'skipped_cooldown',
        error: `Already bulk-messaged in the last ${policy.cooldownDays} days`,
      });
    } else {
      (bucket === 'warm' ? warm : cold).push({ ...r, bucket, status: 'pending' });
    }
  }
  return {
    recipients: [...warm, ...cold, ...skipped],
    counts: {
      valid: list.length,
      warm: warm.length,
      cold: cold.length,
      eligible: warm.length + cold.length,
      skippedMuted: skipped.filter((r) => r.status === 'skipped_muted').length,
      skippedCooldown: skipped.filter((r) => r.status === 'skipped_cooldown').length,
      duplicates,
      invalid,
      capped,
    },
  };
}

function quotaInfo(tenant, needed) {
  const quota = Number(tenant?.message_quota);
  const used = Number(tenant?.messages_used) || 0;
  const remaining = Number.isFinite(quota) ? Math.max(0, quota - used) : null;
  const short = remaining !== null && needed > remaining;
  return {
    quota: Number.isFinite(quota) ? quota : null,
    used,
    remaining,
    warning: short
      ? `Only ${remaining} message${remaining === 1 ? '' : 's'} left in this month's quota for ${needed} recipients. The campaign pauses when the quota runs out and continues after it renews.`
      : null,
  };
}

function planSummary(tenant, counts, now = new Date()) {
  const policy = bulkPolicy(tenant);
  const allowance = bulkAllowanceToday(tenant, now);
  const estimate = estimateBulkDays({ warm: counts.warm, cold: counts.cold, policy, allowance, now });
  return {
    policy: {
      warmLimit: policy.warmLimit,
      coldLimit: policy.coldLimit,
      window: `${formatHour(policy.windowStart)}–${formatHour(policy.windowEnd)}`,
      timezone: policy.timezone,
      cooldownDays: policy.cooldownDays,
      inWindowNow: inBulkWindow(policy, now),
    },
    today: allowance,
    estimate,
    quota: quotaInfo(tenant, counts.eligible ?? counts.warm + counts.cold),
  };
}

export async function previewBulkCampaign(tenantId, { recipients } = {}) {
  const tenant = await getTenantById(tenantId);
  if (!tenant) throw Object.assign(new Error('Workspace not found'), { status: 404 });
  const { counts } = await classifyBulkRecipients(tenantId, tenant, recipients);
  return { counts, maxRecipients: MAX_BULK_RECIPIENTS, ...planSummary(tenant, counts) };
}

export async function getBulkOverview(tenantId) {
  const tenant = await getTenantById(tenantId);
  if (!tenant) return null;
  const policy = bulkPolicy(tenant);
  const now = new Date();
  return {
    policy: {
      warmLimit: policy.warmLimit,
      coldLimit: policy.coldLimit,
      window: `${formatHour(policy.windowStart)}–${formatHour(policy.windowEnd)}`,
      timezone: policy.timezone,
      cooldownDays: policy.cooldownDays,
      inWindowNow: inBulkWindow(policy, now),
    },
    today: bulkAllowanceToday(tenant, now),
    quota: quotaInfo(tenant, 0),
  };
}

export async function getBulkJob(tenantId) {
  const id = String(tenantId || '');
  const row = (await getOpenBulkCampaignRow(id)) || (await getLatestBulkCampaignRow(id));
  if (!row) return null;
  const campaign = await getBulkCampaign(row.id, { withResults: RESULT_LOG_LIMIT });
  const rt = runners.get(id);
  const live = Boolean(rt && rt.campaignId === campaign.id);
  return {
    ...campaign,
    live,
    message: live ? rt.message : campaign.message,
    currentPhone: live ? rt.currentPhone : null,
    delayMs: live ? rt.lastDelayMs : null,
    nextRunLabel: campaign.nextRunAt
      ? formatZonedDate(campaign.nextRunAt, (await getTenantById(id))?.timezone)
      : null,
  };
}

async function heartbeat(rt, force = false) {
  if (!force && Date.now() - rt.lastBeat < HEARTBEAT_MS) return;
  rt.lastBeat = Date.now();
  await touchBulkCampaign(rt.campaignId, rt.message).catch(() => {});
}

async function interruptibleSleep(rt, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (rt.cancelRequested) return false;
    await sleep(Math.min(400, until - Date.now()));
    await heartbeat(rt);
  }
  return !rt.cancelRequested;
}

async function waitForOutboundLock(rt) {
  const started = Date.now();
  while (!rt.cancelRequested && Date.now() - started < LOCK_WAIT_MAX_MS) {
    const lock = await acquireTenantOutboundLock(rt.tenantId, 'bulk', { ttlMs: LOCK_TTL_MS });
    if (lock) return lock;
    rt.message = 'Waiting for another WhatsApp send (e.g. a reminder) to finish…';
    const ok = await interruptibleSleep(rt, 2000);
    if (!ok) return null;
  }
  return null;
}

async function park(rt, status, summary, { nextRunAt = null, pauseReason = null, finished = false } = {}) {
  rt.message = summary;
  await refreshBulkCampaignCounts(rt.campaignId).catch(() => {});
  await setBulkCampaignState(rt.campaignId, { status, summary, nextRunAt, pauseReason, finished });
}

async function finishStopped(rt) {
  await cancelPendingBulkRecipients(rt.campaignId, 'Stopped by user');
  await park(rt, 'stopped', 'Stopped. Remaining messages were not sent.', { finished: true });
}

async function pauseDisconnected(rt) {
  await park(
    rt,
    'paused_disconnected',
    'Paused: WhatsApp is disconnected (needs QR scan or phone offline). Resumes automatically after it reconnects.',
    { nextRunAt: later(DISCONNECT_RETRY_MS), pauseReason: 'whatsapp_disconnected' }
  );
}

async function runCampaign(row) {
  const tenantId = String(row.tenant_id || '');
  if (!tenantId || runners.has(tenantId)) return;
  const rt = {
    campaignId: row.id,
    tenantId,
    cancelRequested: false,
    currentPhone: null,
    message: 'Starting…',
    lastDelayMs: null,
    lastBeat: Date.now(),
  };
  runners.set(tenantId, rt);
  let lock = null;
  try {
    const claimed = await claimBulkCampaign(row.id);
    if (!claimed) return;
    const template = claimed.template || claimed.template_preview || '';
    let sentSincePause = 0;
    let consecutiveFailures = 0;

    for (;;) {
      if (rt.cancelRequested) {
        await finishStopped(rt);
        return;
      }
      const tenant = await getTenantById(tenantId);
      if (!tenant || tenant.is_active === false || !isBulkEnabled(tenant)) {
        await park(rt, 'paused', 'Paused: Bulk Messaging is disabled for this workspace.', {
          nextRunAt: later(FAILURE_PAUSE_MS),
          pauseReason: 'bulk_disabled',
        });
        return;
      }
      const policy = bulkPolicy(tenant);
      const now = new Date();
      const next = await nextPendingBulkRecipient(rt.campaignId);
      if (!next) {
        const counts = await refreshBulkCampaignCounts(rt.campaignId);
        await park(
          rt,
          'completed',
          `Finished. Sent ${counts?.sent || 0}, failed ${counts?.failed || 0}, skipped ${counts?.skipped || 0}.`,
          { finished: true }
        );
        return;
      }
      const windowLabel = `${formatHour(policy.windowStart)}–${formatHour(policy.windowEnd)} ${policy.timezone}`;
      if (!inBulkWindow(policy, now)) {
        const at = nextBulkWindowStart(policy, now);
        await park(
          rt,
          'waiting_window',
          `Outside the send window (${windowLabel}). Resumes ${formatZonedDate(at, policy.timezone)}.`,
          { nextRunAt: at, pauseReason: 'send_window' }
        );
        return;
      }
      const bucket = next.bucket === 'warm' ? 'warm' : 'cold';
      const allowance = bulkAllowanceToday(tenant, now);
      const left = bucket === 'warm' ? allowance.warmRemaining : allowance.coldRemaining;
      if (left <= 0) {
        const at = nextBulkWindowStart(policy, now, { forceNextDay: true });
        const limit = bucket === 'warm' ? policy.warmLimit : policy.coldLimit;
        await park(
          rt,
          'waiting_next_day',
          `Daily ${bucket} limit reached (${limit}/day). Resumes ${formatZonedDate(at, policy.timezone)}.`,
          { nextRunAt: at, pauseReason: `daily_cap_${bucket}` }
        );
        return;
      }
      if (isMessageQuotaExceeded(tenant)) {
        await park(
          rt,
          'paused_quota',
          'Paused: monthly message quota reached. Continues automatically once the quota renews or is raised.',
          { nextRunAt: later(QUOTA_RETRY_MS), pauseReason: 'quota' }
        );
        return;
      }
      const sock = getTenantWhatsAppSock(tenantId);
      if (!sock) {
        await pauseDisconnected(rt);
        return;
      }
      if (!lock) {
        lock = await waitForOutboundLock(rt);
        if (!lock) {
          if (rt.cancelRequested) {
            await finishStopped(rt);
          } else {
            await park(rt, 'queued', 'Waiting for another WhatsApp send to finish…', {
              nextRunAt: later(DISCONNECT_RETRY_MS),
              pauseReason: 'outbound_busy',
            });
          }
          return;
        }
      }

      if (await isTenantPhoneMuted(tenantId, next.phone, tenant)) {
        await updateBulkRecipient(next.id, { status: 'skipped_muted', error: 'On the Bot Off list' });
        continue;
      }

      const jid = /^\d{7,15}$/.test(String(next.phone)) ? `${next.phone}@s.whatsapp.net` : null;
      const text = applyBulkTemplate(template, next);
      if (!jid || !text) {
        await updateBulkRecipient(next.id, {
          status: 'failed',
          error: !jid ? 'Invalid WhatsApp number' : 'Message is empty after personalization',
        });
        continue;
      }

      await updateBulkRecipient(next.id, { status: 'sending' });
      rt.currentPhone = next.phone;
      rt.message = `Sending to ${next.phone} (${bucket})…`;
      let lastStatus = 'sent';
      try {
        await sendWithTyping(sock, jid, text);
        await updateBulkRecipient(next.id, { status: 'sent', sent: true });
        await recordTenantMessage({ tenantId, jid, source: 'bulk' }).catch(() => {});
        await incrementBulkDailyUsage(tenantId, bucket, bulkToday(tenant, new Date())).catch(() => {});
        consecutiveFailures = 0;
        sentSincePause += 1;
      } catch (err) {
        const reason = sanitizeBulkError(redactSecrets(err?.message || err)) || 'Send failed';
        if (!isTenantWhatsAppConnected(tenantId)) {
          await updateBulkRecipient(next.id, { status: 'pending' });
          await pauseDisconnected(rt);
          return;
        }
        lastStatus = 'failed';
        await updateBulkRecipient(next.id, { status: 'failed', error: reason });
        await logBulkMessageOutcome({ tenantId, phone: next.phone, jid, ok: false }).catch(() => {});
        console.warn(`Bulk send failed ${tenantId} ${next.phone}:`, reason);
        consecutiveFailures += 1;
        if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          await park(
            rt,
            'paused_failures',
            `Paused after ${consecutiveFailures} failed sends in a row (last: ${reason}). Retries automatically in 60 minutes.`,
            { nextRunAt: later(FAILURE_PAUSE_MS), pauseReason: 'consecutive_failures' }
          );
          return;
        }
      }
      rt.currentPhone = null;
      await refreshBulkCampaignCounts(rt.campaignId).catch(() => {});
      if (lock?.owner) {
        const ok = await renewTenantOutboundLock(tenantId, lock.owner, { ttlMs: LOCK_TTL_MS });
        if (!ok) lock = null;
      }

      if (!(await nextPendingBulkRecipient(rt.campaignId)) || rt.cancelRequested) continue;
      if (sentSincePause >= BULK_BATCH_SIZE && lastStatus === 'sent') {
        const pause = randomBetween(BATCH_PAUSE_MIN_MS, BATCH_PAUSE_MAX_MS);
        rt.lastDelayMs = pause;
        rt.message = `Batch pause ${Math.round(pause / 1000)}s after ${BULK_BATCH_SIZE} messages…`;
        sentSincePause = 0;
        await heartbeat(rt, true);
        await interruptibleSleep(rt, pause);
      } else {
        const delay = randomBetween(DELAY_MIN_MS, DELAY_MAX_MS);
        rt.lastDelayMs = delay;
        rt.message = `Waiting ${Math.round(delay / 1000)}s before the next number…`;
        await heartbeat(rt);
        await interruptibleSleep(rt, delay);
      }
    }
  } catch (err) {
    const reason = sanitizeBulkError(redactSecrets(err?.message || err)) || 'Bulk send error';
    console.warn(`Bulk campaign ${rt.campaignId} error:`, reason);
    await park(rt, 'queued', `Temporary error, retrying in a few minutes: ${reason}`, {
      nextRunAt: later(DISCONNECT_RETRY_MS * 2),
      pauseReason: 'error',
    }).catch(() => {});
  } finally {
    if (lock?.owner) {
      await releaseTenantOutboundLock(tenantId, lock.owner).catch(() => {});
    }
    runners.delete(tenantId);
  }
}

export async function startBulkJob(tenantId, { recipients, template } = {}) {
  const id = String(tenantId || '');
  if (!id) throw new Error('Missing tenant');
  const open = await getOpenBulkCampaignRow(id);
  if (open) {
    const error = new Error(
      'A bulk campaign is already in progress for this workspace. Stop it before starting a new one.'
    );
    error.status = 409;
    throw error;
  }
  if (!isTenantWhatsAppConnected(id)) {
    const error = new Error('WhatsApp is not connected. Open Link WhatsApp and scan the QR first.');
    error.status = 400;
    throw error;
  }
  const message = String(template || '').trim();
  if (!message) {
    const error = new Error('Enter a message to send.');
    error.status = 400;
    throw error;
  }

  const tenant = await getTenantById(id);
  const plan = await classifyBulkRecipients(id, tenant, recipients);
  if (!plan.recipients.length) {
    const error = new Error('Select at least one valid recipient.');
    error.status = 400;
    throw error;
  }
  if (!plan.counts.eligible) {
    const error = new Error(
      'Every selected number is on the Bot Off list or was bulk-messaged recently. Nothing to send.'
    );
    error.status = 400;
    throw error;
  }

  const { counts } = plan;
  const bits = [`Queued ${counts.eligible} (${counts.warm} warm, ${counts.cold} cold)`];
  if (counts.skippedMuted) bits.push(`${counts.skippedMuted} on Bot Off skipped`);
  if (counts.skippedCooldown) bits.push(`${counts.skippedCooldown} recently messaged skipped`);
  if (counts.capped) bits.push(`${counts.capped} over the ${MAX_BULK_RECIPIENTS} limit dropped`);

  await createBulkCampaign({
    tenantId: id,
    summary: `${bits.join(' · ')}.`,
    template: message,
    recipients: plan.recipients,
  });
  setImmediate(() => {
    bulkTick().catch((err) => console.warn('Bulk tick (start) skipped:', err?.message || err));
  });
  return { job: await getBulkJob(id), plan: { counts, ...planSummary(tenant, counts) } };
}

export async function stopBulkJob(tenantId) {
  const id = String(tenantId || '');
  const open = await getOpenBulkCampaignRow(id);
  if (!open) {
    const error = new Error('No bulk campaign is in progress.');
    error.status = 404;
    throw error;
  }
  const rt = runners.get(id);
  if (rt && rt.campaignId === open.id) {
    rt.cancelRequested = true;
    rt.message = 'Stopping after the current message…';
    return getBulkJob(id);
  }
  await cancelPendingBulkRecipients(open.id, 'Stopped by user');
  await refreshBulkCampaignCounts(open.id);
  await setBulkCampaignState(open.id, {
    status: 'stopped',
    summary: 'Stopped. Remaining messages were not sent.',
    finished: true,
  });
  return getBulkJob(id);
}

export async function resumeBulkJob(tenantId) {
  const id = String(tenantId || '');
  const open = await getOpenBulkCampaignRow(id);
  if (!open || !BULK_RESUMABLE_STATUSES.includes(open.status)) {
    const error = new Error('There is no paused campaign to resume.');
    error.status = 404;
    throw error;
  }
  await setBulkCampaignState(open.id, {
    status: 'queued',
    summary: 'Resuming…',
    nextRunAt: new Date(),
  });
  setImmediate(() => {
    bulkTick().catch((err) => console.warn('Bulk tick (resume) skipped:', err?.message || err));
  });
  return getBulkJob(id);
}

async function bulkTick() {
  if (ticking) return;
  ticking = true;
  try {
    const due = await listDueBulkCampaigns();
    for (const row of due) {
      const tenantId = String(row.tenant_id || '');
      if (runners.has(tenantId)) continue;
      if (row.status === 'paused_disconnected' && !isTenantWhatsAppConnected(tenantId)) {
        await setBulkCampaignState(row.id, {
          status: row.status,
          nextRunAt: later(DISCONNECT_RETRY_MS),
          pauseReason: row.pause_reason,
        }).catch(() => {});
        continue;
      }
      runCampaign(row).catch((err) =>
        console.warn(`Bulk campaign ${row.id} crashed:`, err?.message || err)
      );
    }
  } catch (err) {
    console.warn('Bulk tick skipped:', err?.message || err);
  } finally {
    ticking = false;
  }
}

export function startBulkScheduler() {
  if (schedulerTimer) return schedulerTimer;
  recoverBulkCampaignsOnBoot()
    .then((n) => {
      if (n.campaigns || n.recipients) {
        console.log(`📣 Bulk campaigns re-armed after restart: campaigns=${n.campaigns} rows=${n.recipients}`);
      }
    })
    .catch((err) => console.warn('Bulk recovery skipped:', err?.message || err))
    .finally(() => {
      bulkTick().catch(() => {});
    });
  schedulerTimer = setInterval(() => {
    bulkTick().catch(() => {});
  }, TICK_MS);
  if (typeof schedulerTimer.unref === 'function') schedulerTimer.unref();
  console.log('📣 Bulk scheduler started (every 60s + on boot)');
  return schedulerTimer;
}
