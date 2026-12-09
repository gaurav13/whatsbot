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
