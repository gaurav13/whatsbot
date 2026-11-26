import { normalizeBusinessCategory } from './tenantCatalog.js';

export const MAX_SERVICES = 20;

function button(number, label, keywords, reply, link = '') {
  return {
    id: `opt_${number}`,
    number,
    label,
    keywords,
    reply,
    link,
  };
}

export const QUICK_REPLY_PRESETS = {
  real_estate: {
    id: 'real_estate',
    label: 'Real Estate & Property',
    welcome_extra: '',
    buttons: [
      button(
        1,
        'Price & Config',
        ['price', 'pricing', 'cost', 'config', 'configuration', 'bhk', 'rate'],
        'Here are our current configurations and starting prices.\n\nEdit this text in your dashboard to add your actual rates, unit sizes, and payment plans.',
        ''
      ),
      button(
        2,
        'Amenities',
        ['amenities', 'amenity', 'club', 'pool', 'lifestyle', 'gym', 'park'],
        'Here is a snapshot of lifestyle amenities.\n\nEdit this reply with your clubhouse, pool, parking, and other highlights.',
        ''
      ),
      button(
        3,
        'Floor Plans',
        ['floor', 'floors', 'plan', 'plans', 'layout', 'brochure'],
        'We can share floor plans and a brochure.\n\nAdd a Google Drive / website link below so customers can open it in one tap.',
        ''
      ),
      button(
        4,
        'Site Visit',
        ['visit', 'site visit', 'tour', 'booking', 'schedule', 'appointment'],
        'We would love to host you for a site visit.\n\nReply with your name, phone, and a preferred date/time, and our team will confirm.',
        ''
      ),
    ],
  },
  it_software: {
    id: 'it_software',
    label: 'IT & Software Agency',
    welcome_extra: '',
    buttons: [
      button(1, 'Services', ['services', 'service', 'what do you do', 'offer'], 'We build websites, WhatsApp automation, and digital growth systems.\n\nEdit this list to match what you actually sell.'),
      button(2, 'Pricing', ['price', 'pricing', 'cost', 'packages', 'quote'], 'Packages start from a monthly retainer. Share your requirement and we will send a quote.\n\nReplace this with your real packages.'),
      button(3, 'Portfolio', ['portfolio', 'work', 'case study', 'examples'], 'Here are recent projects we can share.\n\nPaste a portfolio URL in the link field.'),
      button(4, 'Book a Call', ['call', 'meeting', 'demo', 'book', 'contact'], 'Tell us your name, company, and a time that works. We will schedule a call.'),
    ],
  },
  ecommerce: {
    id: 'ecommerce',
    label: 'E-Commerce & Retail',
    welcome_extra: '',
    buttons: [
      button(1, 'Shop / Catalog', ['shop', 'catalog', 'products', 'store'], 'Browse our latest products here.\n\nAdd your store URL in the link field.'),
      button(2, 'Offers', ['offer', 'offers', 'discount', 'sale', 'deal'], 'Current offers:\n\nEdit this with today’s discounts or coupon codes.'),
      button(3, 'Order Status', ['order', 'status', 'track', 'delivery', 'shipping'], 'Please send your order ID or phone number used at checkout. We will check the status.'),
      button(4, 'Support', ['support', 'help', 'return', 'refund', 'complaint'], 'How can we help? Share a short description of the issue and we will assist.'),
    ],
  },
  healthcare: {
    id: 'healthcare',
    label: 'Healthcare & Clinic',
    welcome_extra: '',
    buttons: [
      button(1, 'Services', ['service', 'services', 'treatment', 'doctor'], 'We offer consultations and listed treatments.\n\nEdit this with your specialties.'),
      button(2, 'Timings', ['time', 'timing', 'hours', 'open', 'closed'], 'Clinic hours:\nMon–Sat, 9:00 AM – 7:00 PM\n\nUpdate this to your real schedule.'),
      button(3, 'Book Appointment', ['appointment', 'book', 'booking', 'slot'], 'Share your name, phone, and a preferred date/time. We will confirm the slot.'),
      button(4, 'Location', ['location', 'address', 'map', 'where'], 'Here is how to reach us.\n\nAdd Google Maps in the link field.'),
    ],
  },
  gym: {
    id: 'gym',
    label: 'Gym & Fitness',
    welcome_extra: '',
    buttons: [
      button(1, 'Memberships', ['membership', 'join', 'plans', 'fees', 'price'], 'Membership plans:\n\nEdit this with monthly / quarterly / annual fees.'),
      button(2, 'Timings', ['time', 'timing', 'hours', 'open'], 'Open daily 6:00 AM – 10:00 PM.\n\nUpdate to your hours.'),
      button(3, 'Classes', ['class', 'classes', 'pt', 'trainer', 'yoga', 'zumba'], 'Group classes and PT slots are available.\n\nList your weekly class timetable here.'),
      button(4, 'Free Trial', ['trial', 'demo', 'visit', 'tour'], 'We offer a complimentary trial session. Share your name and a preferred time.'),
    ],
  },
  restaurant: {
    id: 'restaurant',
    label: 'Restaurant & Food',
    welcome_extra: '',
    buttons: [
      button(1, 'Menu', ['menu', 'food', 'dishes'], 'Here is our menu.\n\nAdd a menu PDF or website link.'),
      button(2, 'Today’s Specials', ['special', 'specials', 'today', 'offer'], 'Today’s specials:\n\nUpdate this daily if you like.'),
      button(3, 'Reservations', ['book', 'booking', 'table', 'reserve', 'reservation'], 'Share date, time, and party size. We will confirm your table.'),
      button(4, 'Location / Hours', ['location', 'address', 'hours', 'open', 'where'], 'Find us and our opening hours here.\n\nAdd Maps in the link field.'),
    ],
  },
  education: {
    id: 'education',
    label: 'Education & Coaching',
    welcome_extra: '',
    buttons: [
      button(1, 'Courses', ['course', 'courses', 'class', 'program'], 'Courses we offer:\n\nList batches and subjects here.'),
      button(2, 'Fees', ['fee', 'fees', 'price', 'pricing', 'admission'], 'Fee details:\n\nAdd your actual fee structure.'),
      button(3, 'Timings', ['time', 'timing', 'batch', 'schedule'], 'Batch timings:\n\nUpdate with morning / evening slots.'),
      button(4, 'Enquire / Admit', ['enquire', 'inquiry', 'admission', 'join', 'enroll'], 'Share student name, class/course, and a phone number. We will call you back.'),
    ],
  },
  travel: {
    id: 'travel',
    label: 'Tour & Travels',
    welcome_extra: '',
    buttons: [
      button(1, 'Packages', ['package', 'packages', 'tour', 'tours', 'trip'], 'Popular packages:\n\nEdit with destinations and durations.'),
      button(2, 'Pricing', ['price', 'pricing', 'cost', 'quote'], 'Prices depend on dates and group size. Share destination + travel dates for a quote.'),
      button(3, 'Itinerary', ['itinerary', 'plan', 'schedule', 'days'], 'Sample itinerary:\n\nAdd a day-wise plan or a brochure link.'),
      button(4, 'Book / Enquiry', ['book', 'booking', 'enquiry', 'inquiry'], 'Share names, destination, dates, and a phone number. We will confirm availability.'),
    ],
  },
  general: {
    id: 'general',
    label: 'General Business',
    welcome_extra: '',
    buttons: [
      button(1, 'About Us', ['about', 'who', 'company'], 'A short introduction to our business.\n\nReplace this with who you are and who you serve.'),
      button(2, 'Services', ['service', 'services', 'offer', 'what do you do'], 'What we offer:\n\nList 3–5 services in plain language.'),
      button(3, 'Pricing', ['price', 'pricing', 'cost', 'quote'], 'Pricing overview:\n\nAdd starting prices or “ask for a quote”.'),
      button(4, 'Contact', ['contact', 'call', 'phone', 'whatsapp', 'address'], 'How to reach us:\n\nAdd phone, hours, and an optional map link.'),
    ],
  },
};

export function getQuickReplyPreset(category) {
  const id = normalizeBusinessCategory(category);
  return QUICK_REPLY_PRESETS[id] || QUICK_REPLY_PRESETS.general;
}

export function emptyService(number = 1) {
  return {
    id: `opt_${number}`,
    number,
    label: '',
    keywords: [],
    reply: '',
    link: '',
  };
}

export function emptyQuickReplies(category = 'general') {
  return {
    enabled: false,
    preset: normalizeBusinessCategory(category),
    welcome_extra: '',
    buttons: [emptyService(1)],
  };
}

function asKeywords(value) {
  if (Array.isArray(value)) {
    return value
      .map((k) => String(k || '').toLowerCase().trim())
      .filter(Boolean)
      .slice(0, 12);
  }
  return String(value || '')
    .split(/[,|]/)
    .map((k) => k.toLowerCase().trim())
    .filter(Boolean)
    .slice(0, 12);
}

export function normalizeQuickReplies(raw, category = 'general') {
  const src = raw && typeof raw === 'object' ? raw : {};
  const buttonsIn = Array.isArray(src.buttons) ? src.buttons : [];
  const mapped = buttonsIn
    .map((row, index) => {
      const n = index + 1;
      const label = String(row?.label || row?.title || '').trim().slice(0, 60);
      const reply = String(row?.reply || row?.text || '').trim().slice(0, 4000);
      const link = String(row?.link || row?.url || '').trim().slice(0, 500);
      const keywords = asKeywords(row?.keywords || row?.aliases);
      if (!label && !reply && !link && !keywords.length) return null;
      return {
        id: String(row?.id || `opt_${n}`).slice(0, 40),
        number: n,
        label,
        keywords,
        reply,
        link,
      };
    })
    .filter(Boolean)
    .slice(0, MAX_SERVICES)
    .map((row, index) => ({ ...row, number: index + 1, id: row.id || `opt_${index + 1}` }));

  return {
    enabled: Boolean(src.enabled),
    preset: normalizeBusinessCategory(src.preset || category),
    welcome_extra: String(src.welcome_extra || src.welcomeExtra || '').trim().slice(0, 400),
    buttons: mapped.length ? mapped : [emptyService(1)],
  };
}

export function activeQuickReplyButtons(config) {
  return (config?.buttons || []).filter((b) => b.label && b.reply);
}

export const SCHEDULE_MEETING_ID = 'schedule_meeting';
export const SCHEDULE_MEETING_LABEL = '📅 *Schedule a Meeting*';
export const SCHEDULE_MEETING_PROMPT =
  'Please share your *Name* and *Preferred Date/Time* to schedule your meeting.\n\nExample: *Priya, tomorrow 4pm*';

export function usesTenantWelcomeMenu(tenant) {
  return Boolean(tenant && !tenant.is_platform);
}

export function isQuickRepliesEnabled(tenant) {
  if (!usesTenantWelcomeMenu(tenant)) return false;
  const cfg = normalizeQuickReplies(tenant.quick_replies, tenant.business_category);
  return cfg.enabled && activeQuickReplyButtons(cfg).length > 0;
}

export function meetingMenuEntry(number) {
  return {
    id: SCHEDULE_MEETING_ID,
    number,
    label: 'Schedule a Meeting',
    display: `${number}) ${SCHEDULE_MEETING_LABEL}`,
    keywords: [
      'schedule a meeting',
      'schedule meeting',
      'book a meeting',
      'book meeting',
      'book a call',
      'meeting',
      'appointment',
    ],
    isMeeting: true,
  };
}

export function tenantMenuEntries(tenant) {
  const cfg = normalizeQuickReplies(tenant?.quick_replies, tenant?.business_category);
  const services = activeQuickReplyButtons(cfg);
  const numbered = services.map((b, i) => ({
    ...b,
    number: i + 1,
    isMeeting: false,
    display: `${i + 1}) ${b.label}`,
  }));
  const meeting = meetingMenuEntry(numbered.length + 1);
  return [...numbered, meeting];
}

export function compactBusinessSummary(tenant, maxWords = 20) {
  const words = String(tenant?.business_description || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (!words.length) return '';
  const sliced = words.slice(0, maxWords);
  return sliced.join(' ') + (words.length > maxWords ? '…' : '');
}

export function formatNumberPrompt(count) {
  const n = Number(count) || 0;
  if (n <= 0) return 'Reply with a number to choose an option.';
  const nums = Array.from({ length: n }, (_, i) => String(i + 1));
  let list;
  if (nums.length === 1) list = nums[0];
  else if (nums.length === 2) list = `${nums[0]} or ${nums[1]}`;
  else list = `${nums.slice(0, -1).join(', ')}, or ${nums[nums.length - 1]}`;
  return `Reply with *${list}* to get details or book a meeting.`;
}

export function formatQuickReplyMenu(tenant, config = null) {
  const entries = tenantMenuEntries(tenant);
  const extra = normalizeQuickReplies(tenant?.quick_replies || config, tenant?.business_category)
    .welcome_extra;
  return [
    extra,
    '',
    ...entries.map((e) => e.display || `${e.number}) ${e.label}`),
    '',
    formatNumberPrompt(entries.length),
  ]
    .filter((line) => line !== '')
    .join('\n')
    .replace(/\n{3,}/g, '\n\n');
}

export function formatQuickReplyAnswer(button) {
  if (!button) return '';
  if (button.isMeeting) return SCHEDULE_MEETING_PROMPT;
  const link = button.link ? `\n\n🔗 ${button.link}` : '';
  return `${button.reply}${link}\n\nReply *menu* to see all services again.`.trim();
}

export function formatCompactWelcome(tenant) {
  const name = String(tenant?.business_name || 'us').trim() || 'us';
  const summary = compactBusinessSummary(tenant, 20);
  const intro = summary
    ? `👋 Welcome to *${name}*!\n${summary}`
    : `👋 Welcome to *${name}*!`;
  return `${intro}\n\n${formatQuickReplyMenu(tenant)}`;
}

export function formatWelcomeWithQuickReplies(_welcome, tenant) {
  return formatCompactWelcome(tenant);
}

function normalizeChatText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[!?.]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function isGreeting(text) {
  return /^(hi|hello|hey)$/i.test(normalizeChatText(text));
}

function isMenuRequest(text) {
  return /^(menu|options|option|0|help|services)$/i.test(normalizeChatText(text));
}

export function matchQuickReply(input, config, { selectedId = null, tenant = null } = {}) {
  const entries = tenant
    ? tenantMenuEntries(tenant)
    : [
        ...activeQuickReplyButtons(normalizeQuickReplies(config)),
        meetingMenuEntry(activeQuickReplyButtons(normalizeQuickReplies(config)).length + 1),
      ];
  if (!entries.length) return null;

  const id = String(selectedId || '').trim();
  if (id) {
    const byId = entries.find(
      (b) => b.id === id || `opt_${b.number}` === id || id === SCHEDULE_MEETING_ID
    );
    if (byId) return { type: byId.isMeeting ? 'meeting' : 'button', button: byId };
  }

  const raw = String(input || '').trim();
  if (!raw) return null;
  if (isGreeting(raw)) return { type: 'menu' };

  let normalized = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  const emojiDigits = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
  for (let i = 0; i < emojiDigits.length; i += 1) {
    const emoji = emojiDigits[i];
    if (normalized.startsWith(emoji)) {
      normalized = String(i + 1) + normalized.slice(emoji.length).trim();
      break;
    }
  }

  const num = normalized.match(/^(\d{1,2})(?:[\).:\-\s]|$)(.*)$/);
  if (num) {
    const n = Number(num[1]);
    const rest = String(num[2] || '').trim();
    const button = entries.find((b) => b.number === n);
    if (button && (!rest || rest.length < 24)) {
      return { type: button.isMeeting ? 'meeting' : 'button', button };
    }
  }

  for (const button of entries) {
    const label = String(button.label || '')
      .replace(/📅/g, '')
      .replace(/\*/g, '')
      .toLowerCase()
      .trim();
    if (label && (normalized === label || normalized.includes(label))) {
      return { type: button.isMeeting ? 'meeting' : 'button', button };
    }
    for (const kw of button.keywords || []) {
      if (!kw) continue;
      if (kw.length <= 2) {
        if (normalized === kw) return { type: button.isMeeting ? 'meeting' : 'button', button };
        continue;
      }
      if (normalized === kw || normalized.includes(kw)) {
        return { type: button.isMeeting ? 'meeting' : 'button', button };
      }
      if (normalized.length >= 3 && kw.includes(normalized)) {
        return { type: button.isMeeting ? 'meeting' : 'button', button };
      }
    }
  }

  if (isMenuRequest(raw)) return { type: 'menu' };
  return null;
}

export function quickReplyMenuOptions(tenant) {
  return tenantMenuEntries(tenant).map((b) => ({
    index: b.number,
    id: String(b.number),
    title: `${b.number} ${b.label.replace(/\*/g, '')}`,
    description: b.label,
  }));
}

export function listQuickReplyPresetSummaries() {
  return Object.values(QUICK_REPLY_PRESETS).map((p) => ({
    id: p.id,
    label: p.label,
    buttons: p.buttons.map((b) => b.label),
  }));
}
