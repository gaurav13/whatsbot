/** Pure helpers for bulk daily caps, send window and completion estimates (workspace timezone). */

import { bulkSettingsFromRow, bulkDailyUsage } from './db.js';
import { zonedParts, zonedInstant, addDays, localDateString } from './reminderSchedule.js';

export function tenantBulkTimezone(tenant) {
  return tenant?.timezone || 'Asia/Kolkata';
}

export function bulkPolicy(tenant) {
  const s = bulkSettingsFromRow(tenant || {});
  return {
    warmLimit: s.warm_daily_limit,
    coldLimit: s.cold_daily_limit,
    windowStart: s.bulk_window_start_hour,
    windowEnd: s.bulk_window_end_hour,
    cooldownDays: s.bulk_cooldown_days,
    timezone: tenantBulkTimezone(tenant),
  };
}

export function bulkToday(tenant, now = new Date()) {
  return localDateString(now, tenantBulkTimezone(tenant));
}

export function inBulkWindow(policy, now = new Date()) {
  const p = zonedParts(now, policy.timezone);
  const minutes = p.hour * 60 + p.minute;
  return minutes >= policy.windowStart * 60 && minutes < policy.windowEnd * 60;
}

/** Window start later today (if not reached yet) or tomorrow. */
export function nextBulkWindowStart(policy, now = new Date(), { forceNextDay = false } = {}) {
  const p = zonedParts(now, policy.timezone);
  const beforeStart = p.hour < policy.windowStart;
  if (!forceNextDay && beforeStart) {
    return zonedInstant(policy.timezone, p.year, p.month, p.day, policy.windowStart, 0);
  }
  const next = addDays(p.year, p.month, p.day, 1);
  return zonedInstant(policy.timezone, next.year, next.month, next.day, policy.windowStart, 0);
}

export function bulkAllowanceToday(tenant, now = new Date()) {
  const policy = bulkPolicy(tenant);
  const usage = bulkDailyUsage(tenant, bulkToday(tenant, now));
  return {
    warmLimit: policy.warmLimit,
    coldLimit: policy.coldLimit,
    warmSent: usage.warm,
    coldSent: usage.cold,
    warmRemaining: Math.max(0, policy.warmLimit - usage.warm),
    coldRemaining: Math.max(0, policy.coldLimit - usage.cold),
  };
}

/**
 * Day-by-day simulation: warm drains first (at warmLimit/day), cold starts only once warm is done.
 * Today only counts if the send window has not closed yet.
 */
export function estimateBulkDays({ warm, cold, policy, allowance, now = new Date() }) {
  let remW = Math.max(0, Number(warm) || 0);
  let remC = Math.max(0, Number(cold) || 0);
  if (!remW && !remC) return { days: 0, warmDays: 0, coldDays: 0, startsToday: false };
  if ((remW && !policy.warmLimit) || (remC && !policy.coldLimit)) {
    return { days: null, warmDays: null, coldDays: null, startsToday: false };
  }
  const p = zonedParts(now, policy.timezone);
  const todayOpen = p.hour < policy.windowEnd;
  const startsToday = todayOpen && (remW ? allowance.warmRemaining > 0 : allowance.coldRemaining > 0);
  let first = todayOpen;
  let days = 0;
  let warmDays = 0;
  let coldDays = 0;
  while ((remW || remC) && days < 3650) {
    const allowW = first ? allowance.warmRemaining : policy.warmLimit;
    const allowC = first ? allowance.coldRemaining : policy.coldLimit;
    first = false;
    days += 1;
    if (remW) {
      const w = Math.min(remW, allowW);
      remW -= w;
      if (w) warmDays = days;
    }
    if (!remW && remC) {
      const c = Math.min(remC, allowC);
      remC -= c;
      if (c) coldDays += 1;
    }
  }
  return { days, warmDays, coldDays, startsToday };
}

export function formatHour(hour) {
  return `${String(hour).padStart(2, '0')}:00`;
}
