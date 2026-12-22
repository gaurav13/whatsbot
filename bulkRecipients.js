/** Phone normalize + CSV/paste parsing for Bulk Messaging (no sending). */

import { normalizePhoneForCountry, tenantPhoneContext } from './countries.js';

const MAX_ROWS = 5000;

export const BULK_SAMPLE_CSV = [
  'phone,name',
  '+919876543210,Ravi Kumar',
  '+819012345678,Yuki Tanaka',
  '+61412345678,Olivia Smith',
  '+447700900123,James Brown',
  '',
].join('\r\n');

const PHONE_HEADER_KEYS = [
  'phone',
  'mobile',
  'number',
  'whatsapp',
  'contact',
  'msisdn',
  'phone_number',
  'phonenumber',
  'whatsapp_number',
  'mobile_no',
  'mobile_number',
  'phone_no',
];
const NAME_HEADER_KEYS = ['name', 'customer', 'customer_name', 'full_name', 'fullname'];

export function normalizeBulkPhone(raw, countryOrTenant, options = {}) {
  return normalizePhoneForCountry(raw, countryOrTenant || tenantPhoneContext(null), options);
}

function headerKey(cell) {
  return String(cell || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

function splitCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',' || ch === ';' || ch === '\t') {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

function headerIndex(cells) {
  const keys = cells.map(headerKey);
  const phone = keys.findIndex((k) => PHONE_HEADER_KEYS.includes(k));
  const name = keys.findIndex((k) => NAME_HEADER_KEYS.includes(k));
  const looksLikeHeader = phone >= 0 || name >= 0;
  return looksLikeHeader ? { phone: phone >= 0 ? phone : 0, name: name >= 0 ? name : -1 } : null;
}

export function parseBulkCsv(text, countryOrTenant) {
  const raw = String(text || '').replace(/^\uFEFF/, '');
  const lines = raw.split(/\r?\n/).filter((line) => String(line).trim());
  const invalid = [];
  const seen = new Map();
  let duplicates = 0;
  let skippedEmpty = 0;

  if (!lines.length) {
    return {
      recipients: [],
      valid: 0,
      invalid: 0,
      duplicates: 0,
      skippedEmpty: 0,
      invalidRows: [],
    };
  }

  let start = 0;
  let cols = { phone: 0, name: 1 };
  const header = headerIndex(splitCsvLine(lines[0]));
  if (header) {
    cols = header;
    start = 1;
  }

  for (let i = start; i < lines.length && i < MAX_ROWS + start; i += 1) {
    const cells = splitCsvLine(lines[i]);
    const phoneRaw = cells[cols.phone] || '';
    const nameRaw = cols.name >= 0 ? cells[cols.name] || '' : cells.length > 1 ? cells[1] : '';
    if (!String(phoneRaw).trim()) {
      skippedEmpty += 1;
      continue;
    }
    const phone = normalizeBulkPhone(phoneRaw, countryOrTenant);
    if (!phone) {
      invalid.push({ row: i + 1, raw: phoneRaw, reason: 'Invalid phone' });
      continue;
    }
    if (seen.has(phone)) {
      duplicates += 1;
      const prev = seen.get(phone);
      if (!prev.name && nameRaw) prev.name = String(nameRaw).trim();
      continue;
    }
    seen.set(phone, {
      phone,
      name: String(nameRaw || '').trim(),
      source: 'csv',
    });
  }

  const recipients = [...seen.values()];
  return {
    recipients,
    valid: recipients.length,
    invalid: invalid.length,
    duplicates,
    skippedEmpty,
    invalidRows: invalid.slice(0, 50),
  };
}

export function parseBulkPaste(text, countryOrTenant) {
  const chunks = String(text || '')
    .split(/[\n,;]+/)
    .map((part) => part.trim())
    .filter(Boolean);
  const invalid = [];
  const seen = new Map();
  let duplicates = 0;
  let skippedEmpty = 0;

  for (const chunk of chunks.slice(0, MAX_ROWS)) {
    if (!chunk) {
      skippedEmpty += 1;
      continue;
    }
    const phone = normalizeBulkPhone(chunk, countryOrTenant);
    if (!phone) {
      invalid.push({ raw: chunk, reason: 'Invalid phone' });
      continue;
    }
    if (seen.has(phone)) {
      duplicates += 1;
      continue;
    }
    seen.set(phone, { phone, name: '', source: 'paste' });
  }

  const recipients = [...seen.values()];
  return {
    recipients,
    valid: recipients.length,
    invalid: invalid.length,
    duplicates,
    skippedEmpty,
    invalidRows: invalid.slice(0, 50),
  };
}

export function mergeSavedContacts({ chats = [], leads = [], countryOrTenant } = {}) {
  const map = new Map();

  const upsert = (phone, extra = {}) => {
    if (!phone) return;
    const prev = map.get(phone) || {
      phone,
      name: '',
      sources: [],
      lastAt: null,
      context: '',
    };
    if (extra.name && !prev.name) prev.name = String(extra.name).trim();
    if (extra.source && !prev.sources.includes(extra.source)) prev.sources.push(extra.source);
    if (extra.lastAt && (!prev.lastAt || new Date(extra.lastAt) > new Date(prev.lastAt))) {
      prev.lastAt = extra.lastAt;
    }
    if (extra.context && (!prev.context || extra.source === 'lead')) {
      prev.context = String(extra.context).slice(0, 140);
    }
    map.set(phone, prev);
  };

  for (const row of chats) {
    upsert(normalizeBulkPhone(row.phone || row.jid, countryOrTenant, { assumeInternational: true }), {
      source: 'chat',
      lastAt: row.last_at,
      context: 'Recent chat',
    });
  }
  for (const row of leads) {
    const details = row.lead_details && typeof row.lead_details === 'object' ? row.lead_details : {};
    const contextBits = [details.source, details.project, details.message].filter(Boolean);
    upsert(normalizeBulkPhone(row.customer_phone, countryOrTenant), {
      name: row.customer_name,
      source: 'lead',
      lastAt: row.created_at,
      context: contextBits.join(' · ') || 'Lead',
    });
  }

  return [...map.values()].sort((a, b) => {
    const ta = a.lastAt ? new Date(a.lastAt).getTime() : 0;
    const tb = b.lastAt ? new Date(b.lastAt).getTime() : 0;
    return tb - ta;
  });
}

function rawJidFromContact(item) {
  if (!item || typeof item !== 'object') return String(item || '');
  const id = item.remoteJid || item.id || item.jid || item.wuid || item.number || item.phone || '';
  if (id && typeof id === 'object') {
    return String(id._serialized || id.user || id.id || '');
  }
  return String(id);
}

export function isExcludedWhatsAppJid(jid) {
  const raw = String(jid || '').toLowerCase();
  if (!raw) return true;
  return (
    raw.endsWith('@g.us') ||
    raw.includes('@g.us') ||
    raw === 'status@broadcast' ||
    raw.includes('@broadcast') ||
    raw.includes('status@') ||
    raw.includes('@newsletter')
  );
}

export function normalizeWhatsAppFetchEntries(rawItems = [], countryOrTenant) {
  const map = new Map();
  for (const item of rawItems) {
    const jid = rawJidFromContact(item);
    if (isExcludedWhatsAppJid(jid)) continue;
    const phone = normalizeBulkPhone(
      jid.split('@')[0] || item?.phone || item?.number || '',
      countryOrTenant,
      { assumeInternational: true }
    );
    if (!phone) continue;
    const name = String(
      item?.pushName ||
        item?.pushname ||
        item?.notify ||
        item?.verifiedName ||
        item?.name ||
        item?.ownerName ||
        ''
    ).trim();
    const prev = map.get(phone);
    if (!prev) {
      map.set(phone, { phone, name, source: 'whatsapp' });
    } else if (name && !prev.name) {
      prev.name = name;
    }
  }
  return [...map.values()].sort((a, b) =>
    String(a.name || a.phone).localeCompare(String(b.name || b.phone))
  );
}
