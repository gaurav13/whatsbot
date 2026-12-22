import { normalizePhoneForCountry } from './countries.js';

export const BUSINESS_CATEGORIES = [
  { id: 'real_estate', label: 'Real Estate & Property' },
  { id: 'it_software', label: 'IT & Software Agency' },
  { id: 'ecommerce', label: 'E-Commerce & Retail Store' },
  { id: 'healthcare', label: 'Healthcare & Clinic / Doctor' },
  { id: 'gym', label: 'Gym & Fitness Center' },
  { id: 'restaurant', label: 'Restaurant & Food Delivery' },
  { id: 'education', label: 'Education & Coaching Classes' },
  { id: 'travel', label: 'Tour & Travels' },
  { id: 'general', label: 'Other / General Business' },
];

export const PLAN_PACKAGES = [
  {
    id: 'trial',
    shortLabel: 'Starter (Trial)',
    label: 'Starter — 7 days free trial (50 messages, no setup fee)',
    summary: '7-day free trial with 50 messages included. No setup fee or card required to start.',
  },
  {
    id: 'growth',
    shortLabel: 'Growth',
    label: 'Growth — ₹999/mo + ₹5,000 one-time setup (1,000 messages/mo)',
    summary: '1,000 messages/month at ₹999/mo, plus a one-time ₹5,000 setup & installation fee at initial onboarding.',
  },
  {
    id: 'business',
    shortLabel: 'Business',
    label: 'Business — ₹2,499/mo + ₹5,000 one-time setup (4,000 messages/mo)',
    summary: '4,000 messages/month at ₹2,499/mo (custom limits available), plus a one-time ₹5,000 setup & installation fee at initial onboarding.',
  },
];

export function normalizePlanPackage(value) {
  const id = String(value || '').trim().toLowerCase();
  if (id === 'starter') return 'trial';
  if (PLAN_PACKAGES.some((p) => p.id === id)) return id;
  return 'trial';
}

export function normalizeBusinessCategory(value) {
  const id = String(value || '').trim();
  if (BUSINESS_CATEGORIES.some((c) => c.id === id)) return id;
  return 'general';
}

export function businessTypeFromCategory(category) {
  return normalizeBusinessCategory(category) === 'real_estate' ? 'real_estate' : 'it_services';
}

export function categoryLabel(id) {
  return BUSINESS_CATEGORIES.find((c) => c.id === id)?.label || id || 'General';
}

export function normalizeTenantPhone(phone, countryOrTenant) {
  if (countryOrTenant) {
    return normalizePhoneForCountry(phone, countryOrTenant) || String(phone || '').replace(/\D/g, '');
  }
  return String(phone || '').replace(/\D/g, '');
}

export function assertValidPhone(phone, countryOrTenant) {
  const digits = countryOrTenant
    ? normalizePhoneForCountry(phone, countryOrTenant)
    : String(phone || '').replace(/\D/g, '');
  if (!digits || digits.length < 8 || digits.length > 15) {
    throw new Error('A valid phone number is required, including country code (e.g. +91, +81, +61).');
  }
  return digits;
}

export function normalizeOptionalEmail(email) {
  const value = String(email || '').trim().toLowerCase();
  if (!value) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
    throw new Error('Enter a valid email address, or leave it blank.');
  }
  return value;
}
