/** Timezone-aware reminder slot / next_remind_at helpers (Asia/Kolkata default). */

export const DEFAULT_REMINDER_TZ = 'Asia/Kolkata';
export const DEFAULT_REMINDER_TEMPLATE =
  'Hi {name}, this is a reminder that ₹{remaining} is pending (due {due_date}). Please pay at your earliest convenience.';
export const SEND_HOUR = 9;

function pad(n) {
  return String(n).padStart(2, '0');
}

export function zonedParts(date, timeZone = DEFAULT_REMINDER_TZ) {
  const tz = timeZone || DEFAULT_REMINDER_TZ;
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const map = {};
  for (const part of dtf.formatToParts(date)) {
    if (part.type !== 'literal') map[part.type] = part.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    hour: Number(map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
    timeZone: tz,
  };
}

export function localDateString(date = new Date(), timeZone = DEFAULT_REMINDER_TZ) {
  const p = zonedParts(date, timeZone);
  return `${p.year}-${pad(p.month)}-${pad(p.day)}`;
}

export function lastDayOfMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function clampDayOfMonth(year, month, day) {
  const d = Math.max(1, Math.min(31, Number(day) || 1));
  return Math.min(d, lastDayOfMonth(year, month));
}

export function zonedInstant(timeZone, year, month, day, hour = SEND_HOUR, minute = 0, second = 0) {
  const tz = timeZone || DEFAULT_REMINDER_TZ;
  const utcGuess = Date.UTC(year, month - 1, day, hour, minute, second);
  const p = zonedParts(new Date(utcGuess), tz);
  const asUtcOfParts = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return new Date(utcGuess - (asUtcOfParts - utcGuess));
}

export function inQuietHours(date = new Date(), timeZone = DEFAULT_REMINDER_TZ) {
  const hour = zonedParts(date, timeZone).hour;
  return hour >= 21 || hour < 8;
}

export function nextSendWindowStart(date = new Date(), timeZone = DEFAULT_REMINDER_TZ) {
  const tz = timeZone || DEFAULT_REMINDER_TZ;
  const p = zonedParts(date, tz);
  if (p.hour >= 21) {
    const next = addDays(p.year, p.month, p.day, 1);
    return zonedInstant(tz, next.year, next.month, next.day, SEND_HOUR, 0);
  }
  if (p.hour < 8) {
    return zonedInstant(tz, p.year, p.month, p.day, SEND_HOUR, 0);
  }
  return date;
}

export function addDays(year, month, day, n) {
  const dt = new Date(Date.UTC(year, month - 1, day + n));
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1, day: dt.getUTCDate() };
}

export function addMonths(year, month, n) {
  const dt = new Date(Date.UTC(year, month - 1 + n, 1));
  return { year: dt.getUTCFullYear(), month: dt.getUTCMonth() + 1 };
}

export function currentPeriod(now = new Date(), timeZone = DEFAULT_REMINDER_TZ) {
  const p = zonedParts(now, timeZone);
  const start = `${p.year}-${pad(p.month)}-01`;
  const endDay = lastDayOfMonth(p.year, p.month);
  const end = `${p.year}-${pad(p.month)}-${pad(endDay)}`;
  return { year: p.year, month: p.month, start, end };
}

export function dueDateForDayOfMonth(now, timeZone, dayOfMonth) {
  const p = zonedParts(now, timeZone);
  const day = clampDayOfMonth(p.year, p.month, dayOfMonth);
  return `${p.year}-${pad(p.month)}-${pad(day)}`;
}

export function parseYmd(value) {
  const raw = String(value || '').slice(0, 10);
  const m = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!m) return null;
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]), ymd: raw };
}

/** Blank / missing → null. Invalid non-empty value throws. */
export function parseOptionalDueDate(value) {
  if (value === undefined || value === null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const parsed = parseYmd(raw);
  if (!parsed) throw new Error('Due date must be a valid date or left blank.');
  return parsed.ymd;
}

export function formatDueDateValue(value) {
  if (!value) return '';
  if (typeof value === 'string') {
    const parsed = parseYmd(value);
    return parsed ? parsed.ymd : '';
  }
  const dt = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
}

/** Account override when set; otherwise the cycle/computed due date. */
export function resolveReminderDueDate(account, cycleDueDate) {
  return formatDueDateValue(account?.due_date) || formatDueDateValue(cycleDueDate) || '';
}

function atNine(timeZone, ymd) {
  const d = parseYmd(ymd);
  if (!d) return new Date();
  return zonedInstant(timeZone, d.year, d.month, d.day, SEND_HOUR, 0);
}

export function computeInitialRemindAt(account, dueYmd, now = new Date()) {
  const tz = account.timezone || DEFAULT_REMINDER_TZ;
  let at = atNine(tz, dueYmd);
  if (at.getTime() < now.getTime()) {
    if (inQuietHours(now, tz)) at = nextSendWindowStart(now, tz);
    else at = now;
  } else if (inQuietHours(at, tz)) {
    at = nextSendWindowStart(at, tz);
  }
  return at;
}

export function computeNextRemindAt(account, { now = new Date(), afterSuccessfulSend = false, failedSameDay = false } = {}) {
  const tz = account.timezone || DEFAULT_REMINDER_TZ;
  const p = zonedParts(now, tz);
  if (failedSameDay) {
    const next = addDays(p.year, p.month, p.day, 1);
    return zonedInstant(tz, next.year, next.month, next.day, SEND_HOUR, 0);
  }
  if (account.schedule_kind === 'interval_days') {
    const days = Math.max(1, Number(account.interval_days) || 1);
    const next = addDays(p.year, p.month, p.day, afterSuccessfulSend ? days : 0);
    let at = zonedInstant(tz, next.year, next.month, next.day, SEND_HOUR, 0);
    if (!afterSuccessfulSend && at.getTime() < now.getTime()) {
      at = inQuietHours(now, tz) ? nextSendWindowStart(now, tz) : now;
    }
    return at;
  }
  const targetDay = Number(account.day_of_month) || 1;
  let year = p.year;
  let month = p.month;
  if (afterSuccessfulSend) {
    const n = addMonths(year, month, 1);
    year = n.year;
    month = n.month;
  }
  const day = clampDayOfMonth(year, month, targetDay);
  let at = zonedInstant(tz, year, month, day, SEND_HOUR, 0);
  if (!afterSuccessfulSend && at.getTime() < now.getTime()) {
    const n = addMonths(year, month, 1);
    const d2 = clampDayOfMonth(n.year, n.month, targetDay);
    at = zonedInstant(tz, n.year, n.month, d2, SEND_HOUR, 0);
  }
  return at;
}

export function formatMoney(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '0.00';
  return n.toFixed(2);
}

export function applyReminderTemplate(template, { name, amount, remaining, dueDate, period } = {}) {
  let text = String(template || DEFAULT_REMINDER_TEMPLATE);
  const replacements = {
    name: String(name || '').trim(),
    amount: formatMoney(amount),
    remaining: formatMoney(remaining),
    due_date: String(dueDate || '').slice(0, 10),
    period: String(period || '').trim(),
  };
  text = text.replace(/\{\s*(name|amount|remaining|due_date|period)\s*\}/gi, (_, key) => {
    const val = replacements[String(key).toLowerCase()] || '';
    return val;
  });
  if (!replacements.name) {
    text = text.replace(/\s*,\s*/g, ', ');
  }
  return text.replace(/[ \t]{2,}/g, ' ').replace(/\s+([!?.,])/g, '$1').trim();
}
