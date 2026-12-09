import {
  getTenantById,
  isMessageQuotaExceeded,
  recordTenantMessage,
  createBulkCampaign,
  saveBulkCampaignProgress,
  logBulkMessageOutcome,
  sanitizeBulkError,
  acquireTenantOutboundLock,
  renewTenantOutboundLock,
  releaseTenantOutboundLock,
} from './db.js';
import { getConnectedTenantSock } from './sessionManager.js';
import {
  isEvolutionEnabled,
  isEvolutionConnected,
  getEvolutionSock,
} from './services/evolutionGateway.js';
import { sendWithTyping, redactSecrets } from './whatsappSend.js';
import { normalizeBulkPhone } from './bulkRecipients.js';
import { toUserJid } from './leadCapture.js';

export const MAX_BULK_RECIPIENTS = 100;
export const BULK_BATCH_SIZE = 15;
const DELAY_MIN_MS = 5_000;
const DELAY_MAX_MS = 12_000;
const BATCH_PAUSE_MIN_MS = 45_000;
const BATCH_PAUSE_MAX_MS = 60_000;
const LOG_LIMIT = 200;

const jobs = new Map();

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function randomBetween(min, max) {
  return min + Math.floor(Math.random() * (max - min + 1));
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

function publicJob(job) {
  if (!job) return null;
  const remaining = job.results.filter((r) => r.status === 'pending' || r.status === 'queued').length;
  const sent = job.results.filter((r) => r.status === 'sent').length;
  const failed = job.results.filter((r) => r.status === 'failed').length;
  const skipped = job.results.filter((r) => r.status === 'skipped' || r.status === 'cancelled').length;
  return {
    id: job.id,
    tenantId: job.tenantId,
    status: job.status,
    message: job.message,
    total: job.results.length,
    sent,
    failed,
    skipped,
    remaining,
    currentPhone: job.currentPhone || null,
    startedAt: job.startedAt,
    finishedAt: job.finishedAt || null,
    results: job.results.slice(-LOG_LIMIT),
    delayMs: job.lastDelayMs || null,
  };
}

export function getBulkJob(tenantId) {
  return publicJob(jobs.get(String(tenantId || '')));
}

export function isBulkJobRunning(tenantId) {
  const job = jobs.get(String(tenantId || ''));
  return job?.status === 'running';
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

async function interruptibleSleep(job, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    if (job.cancelRequested) return false;
    await sleep(Math.min(400, until - Date.now()));
  }
  return !job.cancelRequested;
}

function prepareRecipients(rawList, countryOrTenant) {
  const seen = new Set();
  const out = [];
  for (const row of rawList || []) {
    const phone = normalizeBulkPhone(row?.phone || row, countryOrTenant);
    if (!phone || seen.has(phone)) continue;
    seen.add(phone);
    out.push({
      phone,
      name: String(row?.name || '').trim(),
    });
    if (out.length >= MAX_BULK_RECIPIENTS) break;
  }
  return out;
}

function cancelRemaining(job, reason = 'Stopped by user') {
  for (const row of job.results) {
    if (row.status === 'queued' || row.status === 'pending' || row.status === 'sending') {
      if (row.status === 'sending') continue;
      row.status = 'cancelled';
      row.error = sanitizeBulkError(reason) || reason;
      row.at = new Date().toISOString();
    }
  }
}

async function persistJob(job, { finished = false } = {}) {
  if (!job?.id) return;
  const finishedAt = finished || ['completed', 'stopped', 'failed', 'interrupted'].includes(job.status)
    ? job.finishedAt || new Date().toISOString()
    : null;
  await saveBulkCampaignProgress(job.id, {
    status: job.status,
    summary: job.message,
    results: job.results,
    finishedAt,
  }).catch((err) => {
    console.warn('bulk campaign persist skipped:', err?.message || err);
  });
}

async function waitForOutboundLock(job) {
  while (!job.cancelRequested) {
    const lock = await acquireTenantOutboundLock(job.tenantId, 'bulk', { ttlMs: 180_000 });
    if (lock) return lock;
    job.message = 'Waiting for another WhatsApp send to finish…';
    const ok = await interruptibleSleep(job, 2000);
    if (!ok) return null;
  }
  return null;
}

async function runBulkJob(job) {
  let outboundLock = null;
  try {
    const sock = getTenantWhatsAppSock(job.tenantId);
    if (!sock) {
      job.status = 'failed';
      job.message = 'WhatsApp is disconnected. Link WhatsApp before sending.';
      cancelRemaining(job, 'WhatsApp disconnected');
      job.finishedAt = new Date().toISOString();
      await persistJob(job, { finished: true });
      return;
    }

    outboundLock = await waitForOutboundLock(job);
    if (!outboundLock) {
      if (job.cancelRequested) {
        job.status = 'stopped';
        job.message = 'Stopped before sending.';
        cancelRemaining(job);
      } else {
        job.status = 'failed';
        job.message = 'Could not start send — another WhatsApp send is in progress.';
        cancelRemaining(job, 'Outbound lock busy');
      }
      job.finishedAt = new Date().toISOString();
      await persistJob(job, { finished: true });
      return;
    }

    let sentSincePause = 0;
    for (let i = 0; i < job.results.length; i += 1) {
      if (job.cancelRequested) {
        job.status = 'stopped';
        job.message = 'Stopped. Remaining messages were not sent.';
        cancelRemaining(job);
        break;
      }

      const row = job.results[i];
      job.currentPhone = row.phone;
      job.message = `Sending to ${row.phone}…`;
      row.status = 'sending';
      row.at = new Date().toISOString();

      const tenant = await getTenantById(job.tenantId).catch(() => null);
      if (isMessageQuotaExceeded(tenant)) {
        row.status = 'failed';
        row.error = 'Monthly message quota reached';
        cancelRemaining(job, 'Monthly message quota reached');
        job.status = 'stopped';
        job.message = 'Stopped: monthly message quota reached.';
        break;
      }

      const liveSock = getTenantWhatsAppSock(job.tenantId);
      if (!liveSock) {
        row.status = 'failed';
        row.error = 'WhatsApp disconnected';
        cancelRemaining(job, 'WhatsApp disconnected');
        job.status = 'failed';
        job.message = 'WhatsApp disconnected during the campaign.';
        break;
      }

      const jid = toUserJid(row.phone, tenant);
      const text = applyBulkTemplate(job.template, row);
      if (!jid) {
        row.status = 'failed';
        row.error = 'Invalid WhatsApp number';
      } else if (!text) {
        row.status = 'failed';
        row.error = 'Message is empty after personalization';
      } else {
        try {
          await sendWithTyping(liveSock, jid, text);
          await recordTenantMessage({
            tenantId: job.tenantId,
            jid,
            source: 'bulk',
          }).catch(() => {});
          row.status = 'sent';
          row.error = null;
          sentSincePause += 1;
        } catch (err) {
          row.status = 'failed';
          row.error = sanitizeBulkError(redactSecrets(err?.message || err)) || 'Send failed';
          await logBulkMessageOutcome({
            tenantId: job.tenantId,
            phone: row.phone,
            jid,
            ok: false,
          }).catch(() => {});
          console.warn(`Bulk send failed ${job.tenantId} ${row.phone}:`, row.error);
        }
      }
      row.at = new Date().toISOString();
      if (outboundLock?.owner) {
        const ok = await renewTenantOutboundLock(job.tenantId, outboundLock.owner, { ttlMs: 180_000 });
        if (!ok) {
          outboundLock = await waitForOutboundLock(job);
          if (!outboundLock) break;
        }
      }
      await persistJob(job);

      const more = job.results.slice(i + 1).some((r) => r.status === 'queued');
      if (!more) continue;
      if (job.cancelRequested) continue;

      if (sentSincePause >= BULK_BATCH_SIZE && row.status === 'sent') {
        const pause = randomBetween(BATCH_PAUSE_MIN_MS, BATCH_PAUSE_MAX_MS);
        job.lastDelayMs = pause;
        job.message = `Batch pause ${Math.round(pause / 1000)}s after ${BULK_BATCH_SIZE} messages…`;
        sentSincePause = 0;
        const ok = await interruptibleSleep(job, pause);
        if (!ok) continue;
      } else {
        const delay = randomBetween(DELAY_MIN_MS, DELAY_MAX_MS);
        job.lastDelayMs = delay;
        job.message = `Waiting ${Math.round(delay / 1000)}s before the next number…`;
        await interruptibleSleep(job, delay);
      }
    }

    if (job.status === 'running') {
      job.status = 'completed';
      const sent = job.results.filter((r) => r.status === 'sent').length;
      const failed = job.results.filter((r) => r.status === 'failed').length;
      job.message = `Finished. Sent ${sent}, failed ${failed}.`;
    }
  } catch (err) {
    job.status = 'failed';
    job.message = sanitizeBulkError(redactSecrets(err?.message || err)) || 'Bulk send failed';
    cancelRemaining(job, job.message);
  } finally {
    if (outboundLock?.owner) {
      await releaseTenantOutboundLock(job.tenantId, outboundLock.owner).catch(() => {});
    }
    job.currentPhone = null;
    job.finishedAt = job.finishedAt || new Date().toISOString();
    await persistJob(job, { finished: true });
  }
}

export async function startBulkJob(tenantId, { recipients, template } = {}) {
  const id = String(tenantId || '');
  if (!id) throw new Error('Missing tenant');
  if (isBulkJobRunning(id)) {
    const error = new Error('A bulk campaign is already running for this workspace.');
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

  const tenantRow = await getTenantById(id).catch(() => null);
  const list = prepareRecipients(recipients, tenantRow);
  if (!list.length) {
    const error = new Error('Select at least one valid recipient.');
    error.status = 400;
    throw error;
  }
  const capped = Array.isArray(recipients) && recipients.length > list.length;
  const summary = capped
    ? `Starting (safety cap ${MAX_BULK_RECIPIENTS} recipients)…`
    : 'Starting campaign…';

  const saved = await createBulkCampaign({
    tenantId: id,
    summary,
    templatePreview: message,
    recipients: list,
  });

  const job = {
    id: saved.id,
    tenantId: id,
    template: message,
    status: 'running',
    message: summary,
    cancelRequested: false,
    currentPhone: null,
    lastDelayMs: null,
    startedAt: saved.startedAt || new Date().toISOString(),
    finishedAt: null,
    results: list.map((r) => ({
      phone: r.phone,
      name: r.name,
      status: 'queued',
      error: null,
      at: null,
    })),
  };
  jobs.set(id, job);
  setImmediate(() => {
    runBulkJob(job).catch(async (err) => {
      job.status = 'failed';
      job.message = sanitizeBulkError(redactSecrets(err?.message || err));
      job.finishedAt = new Date().toISOString();
      await persistJob(job, { finished: true });
    });
  });
  return publicJob(job);
}

export function stopBulkJob(tenantId) {
  const job = jobs.get(String(tenantId || ''));
  if (!job) {
    const error = new Error('No bulk campaign is running.');
    error.status = 404;
    throw error;
  }
  if (job.status !== 'running') {
    return publicJob(job);
  }
  job.cancelRequested = true;
  job.message = 'Stopping after the current message…';
  return publicJob(job);
}
