/** Workspace country, dial code, and timezone catalog. Default India for backward compatibility. */

export const DEFAULT_COUNTRY_CODE = 'IN';

export const COUNTRIES = [
  { code: 'IN', name: 'India', dial: '+91', timezone: 'Asia/Kolkata' },
  { code: 'JP', name: 'Japan', dial: '+81', timezone: 'Asia/Tokyo' },
  { code: 'AU', name: 'Australia', dial: '+61', timezone: 'Australia/Sydney' },
  { code: 'NZ', name: 'New Zealand', dial: '+64', timezone: 'Pacific/Auckland' },
  { code: 'SG', name: 'Singapore', dial: '+65', timezone: 'Asia/Singapore' },
  { code: 'MY', name: 'Malaysia', dial: '+60', timezone: 'Asia/Kuala_Lumpur' },
  { code: 'ID', name: 'Indonesia', dial: '+62', timezone: 'Asia/Jakarta' },
  { code: 'TH', name: 'Thailand', dial: '+66', timezone: 'Asia/Bangkok' },
  { code: 'PH', name: 'Philippines', dial: '+63', timezone: 'Asia/Manila' },
  { code: 'VN', name: 'Vietnam', dial: '+84', timezone: 'Asia/Ho_Chi_Minh' },
  { code: 'KR', name: 'South Korea', dial: '+82', timezone: 'Asia/Seoul' },
  { code: 'CN', name: 'China', dial: '+86', timezone: 'Asia/Shanghai' },
  { code: 'HK', name: 'Hong Kong', dial: '+852', timezone: 'Asia/Hong_Kong' },
  { code: 'TW', name: 'Taiwan', dial: '+886', timezone: 'Asia/Taipei' },
  { code: 'AE', name: 'United Arab Emirates', dial: '+971', timezone: 'Asia/Dubai' },
  { code: 'SA', name: 'Saudi Arabia', dial: '+966', timezone: 'Asia/Riyadh' },
  { code: 'QA', name: 'Qatar', dial: '+974', timezone: 'Asia/Qatar' },
  { code: 'KW', name: 'Kuwait', dial: '+965', timezone: 'Asia/Kuwait' },
  { code: 'BH', name: 'Bahrain', dial: '+973', timezone: 'Asia/Bahrain' },
  { code: 'OM', name: 'Oman', dial: '+968', timezone: 'Asia/Muscat' },
  { code: 'PK', name: 'Pakistan', dial: '+92', timezone: 'Asia/Karachi' },
  { code: 'BD', name: 'Bangladesh', dial: '+880', timezone: 'Asia/Dhaka' },
  { code: 'LK', name: 'Sri Lanka', dial: '+94', timezone: 'Asia/Colombo' },
  { code: 'NP', name: 'Nepal', dial: '+977', timezone: 'Asia/Kathmandu' },
  { code: 'GB', name: 'United Kingdom', dial: '+44', timezone: 'Europe/London' },
  { code: 'IE', name: 'Ireland', dial: '+353', timezone: 'Europe/Dublin' },
  { code: 'US', name: 'United States', dial: '+1', timezone: 'America/New_York' },
  { code: 'CA', name: 'Canada', dial: '+1', timezone: 'America/Toronto' },
  { code: 'DE', name: 'Germany', dial: '+49', timezone: 'Europe/Berlin' },
  { code: 'FR', name: 'France', dial: '+33', timezone: 'Europe/Paris' },
  { code: 'NL', name: 'Netherlands', dial: '+31', timezone: 'Europe/Amsterdam' },
  { code: 'ES', name: 'Spain', dial: '+34', timezone: 'Europe/Madrid' },
  { code: 'IT', name: 'Italy', dial: '+39', timezone: 'Europe/Rome' },
  { code: 'PT', name: 'Portugal', dial: '+351', timezone: 'Europe/Lisbon' },
  { code: 'CH', name: 'Switzerland', dial: '+41', timezone: 'Europe/Zurich' },
  { code: 'SE', name: 'Sweden', dial: '+46', timezone: 'Europe/Stockholm' },
  { code: 'NO', name: 'Norway', dial: '+47', timezone: 'Europe/Oslo' },
  { code: 'DK', name: 'Denmark', dial: '+45', timezone: 'Europe/Copenhagen' },
  { code: 'FI', name: 'Finland', dial: '+358', timezone: 'Europe/Helsinki' },
  { code: 'PL', name: 'Poland', dial: '+48', timezone: 'Europe/Warsaw' },
  { code: 'TR', name: 'Turkey', dial: '+90', timezone: 'Europe/Istanbul' },
  { code: 'IL', name: 'Israel', dial: '+972', timezone: 'Asia/Jerusalem' },
  { code: 'ZA', name: 'South Africa', dial: '+27', timezone: 'Africa/Johannesburg' },
  { code: 'NG', name: 'Nigeria', dial: '+234', timezone: 'Africa/Lagos' },
  { code: 'KE', name: 'Kenya', dial: '+254', timezone: 'Africa/Nairobi' },
  { code: 'EG', name: 'Egypt', dial: '+20', timezone: 'Africa/Cairo' },
  { code: 'BR', name: 'Brazil', dial: '+55', timezone: 'America/Sao_Paulo' },
  { code: 'MX', name: 'Mexico', dial: '+52', timezone: 'America/Mexico_City' },
];

const BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));

export const WORKSPACE_TIMEZONES = [
  ...new Set([
    ...COUNTRIES.map((c) => c.timezone),
    'Australia/Melbourne',
    'Australia/Brisbane',
    'Australia/Perth',
    'Australia/Adelaide',
    'America/Los_Angeles',
    'America/Chicago',
    'UTC',
  ]),
];

export function defaultCountry() {
  return { ...BY_CODE.get(DEFAULT_COUNTRY_CODE) };
}

function enrich(country) {
  const c = country || defaultCountry();
  const dialDigits = String(c.dial || '+91').replace(/\D/g, '') || '91';
  return {
    code: c.code || 'IN',
    name: c.name || 'India',
    dial: c.dial?.startsWith('+') ? c.dial : `+${dialDigits}`,
    dialDigits,
    timezone: c.timezone || 'Asia/Kolkata',
  };
}

export function resolveCountry(value) {
  const raw = String(value || '').trim();
  if (!raw) return enrich(defaultCountry());
  const upper = raw.toUpperCase();
  if (BY_CODE.has(upper)) return enrich(BY_CODE.get(upper));
  const digits = raw.replace(/\D/g, '');
  if (digits) {
    const match = COUNTRIES.find((c) => c.dial.replace(/\D/g, '') === digits);
    if (match) return enrich(match);
  }
  return enrich(defaultCountry());
}

export function tenantPhoneContext(tenant) {
  if (tenant && (tenant.country || tenant.country_code || tenant.dial_code || tenant.dialCode)) {
    const fromCode = resolveCountry(tenant.country || tenant.country_code);
    const dial = String(tenant.dial_code || tenant.dialCode || fromCode.dial);
    const dialDigits = dial.replace(/\D/g, '') || fromCode.dialDigits;
    return {
      ...fromCode,
      dial: dial.startsWith('+') ? dial : `+${dialDigits}`,
      dialDigits,
      timezone: tenant.timezone || fromCode.timezone,
    };
  }
  return enrich(defaultCountry());
}

/** E.164 digits without +. Uses workspace dial for local / leading-zero numbers only. */
export function normalizePhoneForCountry(raw, countryOrTenant) {
  const ctx = countryOrTenant?.dialDigits
    ? countryOrTenant
    : tenantPhoneContext(countryOrTenant);
  const dial = ctx.dialDigits || '91';
  let digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith(dial) && digits.length >= dial.length + 6) {
    if (digits.length > 15) return null;
    return digits;
  }
  if (digits.startsWith('0')) digits = digits.replace(/^0+/, '');
  if (!digits) return null;
  if (digits.length <= 10) digits = `${dial}${digits}`;
  if (digits.length < 8 || digits.length > 15) return null;
  return digits;
}

export function phoneVariantsForCountry(raw, countryOrTenant) {
  const ctx = countryOrTenant?.dialDigits
    ? countryOrTenant
    : tenantPhoneContext(countryOrTenant);
  const phone = normalizePhoneForCountry(raw, ctx);
  if (!phone) return [];
  const dial = ctx.dialDigits || '91';
  const variants = [phone];
  if (phone.startsWith(dial) && phone.length > dial.length) {
    variants.push(phone.slice(dial.length));
    variants.push(`0${phone.slice(dial.length)}`);
  }
  if (!phone.startsWith(dial) && phone.length <= 10) {
    variants.push(`${dial}${phone}`);
  }
  return [...new Set(variants.filter(Boolean))];
}

export function localeForTimezone(timeZone) {
  const tz = String(timeZone || '');
  if (tz.startsWith('Australia/') || tz.startsWith('Pacific/Auckland')) return 'en-AU';
  if (tz === 'Asia/Tokyo') return 'ja-JP';
  if (tz.startsWith('America/')) return 'en-US';
  if (tz.startsWith('Europe/London') || tz === 'Europe/Dublin') return 'en-GB';
  if (tz.startsWith('Europe/')) return 'en-GB';
  return 'en-IN';
}

export function formatZonedDate(value, timeZone) {
  if (!value) return '';
  const date = value instanceof Date ? value : new Date(value);
  if (!Number.isFinite(date.getTime())) return '';
  const tz = timeZone || 'Asia/Kolkata';
  try {
    return date.toLocaleString(localeForTimezone(tz), { timeZone: tz });
  } catch {
    return date.toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  }
}
