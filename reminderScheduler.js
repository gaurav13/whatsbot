import {
  ensureCurrentRecurringCycles,
  recoverStaleReminderClaims,
  claimDueReminderCycles,
  getReminderCycleWithAccount,
  getTenantById,
  isRemindersEnabled,
  isMessageQuotaExceeded,
  isTenantPhoneMuted,
  recordTenantMessage,
  acquireTenantOutboundLock,
  renewTenantOutboundLock,
  releaseTenantOutboundLock,
  clearReminderClaim,
  setCycleNextRemindAt,
  insertReminderSendLog,
  finishReminderSendLog,
  markReminderCycleSent,
} from './db.js';
import { getTenantWhatsAppSock, isTenantWhatsAppConnected } from './bulkSender.js';
import { sendWithTyping, redactSecrets } from './whatsappSend.js';
import { toUserJid } from './leadCapture.js';
import { normalizeStoredPhone } from './countries.js';
import {
  applyReminderTemplate,
  computeNextRemindAt,
  inQuietHours,
  localDateString,
  nextSendWindowStart,
  resolveReminderDueDate,
} from './reminderSchedule.js';

const TICK_MS = 60_000;
const LOCK_TTL_MS = 120_000;
let timer = null;
let ticking = false;
const workerId = `reminder:${process.pid}`;

function backoff(date, ms) {
  return new Date(date.getTime() + ms);
}

async function processCycle(cycleRow) {
  const loaded = await getReminderCycleWithAccount(cycleRow.tenant_id, cycleRow.id);
  if (!loaded) {
    await clearReminderClaim(cycleRow.id);
    return;
  }
  const account = loaded.account;
  const tenant = await getTenantById(loaded.tenant_id);
  const now = new Date();
  const tz = account?.timezone || tenant?.timezone || 'Asia/Kolkata';

  const skipAndRelease = async (reason, nextAt) => {
    await setCycleNextRemindAt(loaded.id, nextAt ?? null);
  };

  if (!['pending', 'partial'].includes(loaded.status)) {
    await skipAndRelease('closed', null);
    return;
  }
  if (!isRemindersEnabled(tenant) || !account?.is_active) {
    await skipAndRelease('disabled', null);
    return;
  }
  const cap = Number(account.max_reminders_per_cycle) || 0;
  if (cap <= 0 || Number(loaded.reminders_sent_count) >= cap) {
    await skipAndRelease('cap', null);
    return;
  }

  if (account.skip_if_muted !== false) {
    const muted = await isTenantPhoneMuted(loaded.tenant_id, account.phone, tenant);
    if (muted) {
      await skipAndRelease('muted', backoff(now, 24 * 60 * 60 * 1000));
      return;
    }
  }

  if (isMessageQuotaExceeded(tenant)) {
    await skipAndRelease('quota', backoff(now, 6 * 60 * 60 * 1000));
    return;
  }

  if (!isTenantWhatsAppConnected(loaded.tenant_id)) {
    await skipAndRelease('offline', backoff(now, 15 * 60 * 1000));
    return;
  }

  if (inQuietHours(now, tz)) {
    await skipAndRelease('quiet_hours', nextSendWindowStart(now, tz));
    return;
  }

  const lock = await acquireTenantOutboundLock(loaded.tenant_id, 'reminder', {
    ttlMs: LOCK_TTL_MS,
  });
  if (!lock) {
    await skipAndRelease('outbound_busy', backoff(now, 30 * 1000));
    return;
  }

  const slot = localDateString(now, tz);
  try {
    const liveTenant = await getTenantById(loaded.tenant_id);
    const live = await getReminderCycleWithAccount(loaded.tenant_id, loaded.id);
    if (
      !live ||
      !['pending', 'partial'].includes(live.status) ||
      !isRemindersEnabled(liveTenant)
    ) {
      await skipAndRelease('paid_or_closed', null);
      return;
    }

    const sock = getTenantWhatsAppSock(loaded.tenant_id);
    if (!sock) {
      await skipAndRelease('offline', backoff(now, 15 * 60 * 1000));
      return;
    }

    const period =
      live.period_start && live.period_end
        ? `${String(live.period_start).slice(0, 10)}–${String(live.period_end).slice(0, 10)}`
        : '';
    const text = applyReminderTemplate(account.template, {
      name: account.name,
      amount: live.total_amount,
      remaining: live.remaining_amount,
      dueDate: resolveReminderDueDate(account, live.due_date),
      period,
    });
    const storedPhone = normalizeStoredPhone(account.phone, tenant);
    const jid = storedPhone ? toUserJid(`${storedPhone}@s.whatsapp.net`) : null;
    if (!jid || !text) {
      await insertReminderSendLog({
        tenantId: loaded.tenant_id,
        accountId: account.id,
        cycleId: loaded.id,
        scheduledSlot: slot,
        status: 'skipped',
        skipReason: !jid ? 'invalid_phone' : 'empty_template',
        messagePreview: text || null,
      });
      await skipAndRelease('invalid', computeNextRemindAt(account, { now, failedSameDay: true }));
      return;
    }

    const inserted = await insertReminderSendLog({
      tenantId: loaded.tenant_id,
      accountId: account.id,
      cycleId: loaded.id,
      scheduledSlot: slot,
      status: 'queued',
      messagePreview: text.slice(0, 500),
    });
    if (!inserted.inserted) {
      await skipAndRelease('already_slotted', computeNextRemindAt(account, { now, failedSameDay: true }));
      return;
    }

    const again = await getReminderCycleWithAccount(loaded.tenant_id, loaded.id);
    if (!again || !['pending', 'partial'].includes(again.status)) {
      await finishReminderSendLog(inserted.row.id, {
        status: 'skipped',
        skipReason: 'paid_before_send',
      });
      await skipAndRelease('paid_before_send', null);
      return;
    }

    await renewTenantOutboundLock(loaded.tenant_id, lock.owner, { ttlMs: LOCK_TTL_MS });
    try {
      await sendWithTyping(sock, jid, text);
      await recordTenantMessage({
        tenantId: loaded.tenant_id,
        jid,
        source: 'reminder',
      }).catch(() => {});
      await finishReminderSendLog(inserted.row.id, { status: 'sent' });
      await markReminderCycleSent(loaded.id, account, new Date());
    } catch (err) {
      const message = redactSecrets(err?.message || err) || 'Send failed';
      await finishReminderSendLog(inserted.row.id, { status: 'failed', error: message });
      await skipAndRelease('failed', computeNextRemindAt(account, { now, failedSameDay: true }));
      console.warn(`Reminder send failed ${loaded.tenant_id} ${account.phone}:`, message);
    }
  } finally {
    await releaseTenantOutboundLock(loaded.tenant_id, lock.owner);
  }
}

async function tick() {
  if (ticking) return;
  ticking = true;
  try {
    await ensureCurrentRecurringCycles();
    const due = await claimDueReminderCycles({ limit: 20, workerId });
    for (const cycle of due) {
      try {
        await processCycle(cycle);
      } catch (err) {
        console.warn('Reminder cycle failed:', err?.message || err);
        await clearReminderClaim(cycle.id).catch(() => {});
      }
    }
  } catch (err) {
    console.warn('Reminder tick skipped:', err?.message || err);
  } finally {
    ticking = false;
  }
}

export function startReminderScheduler() {
  if (timer) return timer;
  recoverStaleReminderClaims()
    .then((n) => {
      if (n.logs || n.cycles) {
        console.log(`📅 Reminder stale claims recovered: logs=${n.logs} cycles=${n.cycles}`);
      }
    })
    .catch((err) => console.warn('Reminder recovery skipped:', err?.message || err));
  tick().catch((err) => console.warn('Reminder tick (boot) skipped:', err?.message || err));
  timer = setInterval(() => {
    tick().catch((err) => console.warn('Reminder tick skipped:', err?.message || err));
  }, TICK_MS);
  if (typeof timer.unref === 'function') timer.unref();
  console.log('📅 Reminder scheduler started (every 60s + on boot)');
  return timer;
}
