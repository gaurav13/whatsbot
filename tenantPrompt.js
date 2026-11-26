import {
  buildDemoSystemInstruction,
  getDemoWelcomePreview,
  answerDemoChat,
  getActiveDemoProfile,
} from './demoProfiles.js';
import { generateAiReply } from './aiRouter.js';
import {
  usesTenantWelcomeMenu,
  formatCompactWelcome,
  formatQuickReplyAnswer,
  matchQuickReply,
  quickReplyMenuOptions,
  compactBusinessSummary,
  SCHEDULE_MEETING_PROMPT,
} from './quickReplies.js';

const DESC_LIMIT = 8000;
const KNOWLEDGE_LIMIT = 24000;

export function hasTenantKnowledge(tenant) {
  return Boolean(
    String(tenant?.business_description || '').trim() ||
      String(tenant?.knowledge_text || '').trim()
  );
}

export function tenantWelcomeMessage(tenant) {
  const name = String(tenant?.business_name || 'us').trim() || 'us';
  const summary = compactBusinessSummary(tenant, 20);
  if (summary) return `👋 Welcome to *${name}*!\n${summary}`;
  return `👋 Welcome to *${name}*!`;
}

function tenantProfileId(tenant) {
  return tenant?.business_type === 'real_estate' ? 'vilasa' : 'gsai';
}

/**
 * Prefer the tenant's self-serve description + FAQ/file text.
 * Platform / empty profiles keep the existing Vilasa / GS AI templates.
 */
export async function buildTenantSystemInstruction(tenant) {
  if (tenant?.is_platform) {
    return buildDemoSystemInstruction(getActiveDemoProfile().id);
  }
  if (!hasTenantKnowledge(tenant)) {
    return buildDemoSystemInstruction(tenantProfileId(tenant));
  }

  const name = String(tenant.business_name || 'this business').trim();
  const description =
    String(tenant.business_description || '').trim().slice(0, DESC_LIMIT) ||
    '(none provided)';
  const knowledge =
    String(tenant.knowledge_text || '').trim().slice(0, KNOWLEDGE_LIMIT) ||
    '(none provided)';

  const systemInstruction = [
    `You are the WhatsApp assistant for ${name}.`,
    'Answer ONLY using the business description and knowledge below.',
    'Stay on-brand for this client. Do not use any other company template, prices, or facts.',
    'If the answer is not in the knowledge, say you do not have that information and offer to connect them with the business.',
    'Be concise, professional, and WhatsApp-friendly. Do not invent prices, policies, or contact details.',
    '',
    `Business name: ${name}`,
    `Profile type: ${tenant.business_type || 'custom'}`,
    '',
    '===== BUSINESS DESCRIPTION =====',
    description,
    '===== END BUSINESS DESCRIPTION =====',
    '',
    '===== BUSINESS KNOWLEDGE / FAQ =====',
    knowledge,
    '===== END BUSINESS KNOWLEDGE =====',
  ].join('\n');

  return {
    profile: {
      id: 'tenant',
      label: name,
      type: tenant.business_type || 'custom',
    },
    systemInstruction,
    knowledgeSource: tenant.knowledge_file_path || 'tenant-profile',
  };
}

export async function previewTenantChat(tenant, question = '') {
  const profileId = tenantProfileId(tenant);
  const custom = hasTenantKnowledge(tenant);
  const qrOn = usesTenantWelcomeMenu(tenant);
  let welcome = tenantWelcomeMessage(tenant);
  let menuOptions = [];
  if (qrOn) {
    welcome = formatCompactWelcome(tenant);
    menuOptions = quickReplyMenuOptions(tenant);
  } else if (!custom) {
    const preview = await getDemoWelcomePreview(profileId);
    welcome = preview.welcomeText || welcome;
    menuOptions = preview.menuOptions || [];
    if (preview.menuTitle) {
      welcome = [
        preview.welcomeText,
        preview.menuTitle ? `*${preview.menuTitle}*` : '',
        (preview.menuOptions || [])
          .map((o) => `${o.index}) ${o.title}${o.description ? ' — ' + o.description : ''}`)
          .join('\n'),
        preview.hint || '',
      ]
        .filter(Boolean)
        .join('\n\n');
    }
  }

  const q = String(question || '').trim();
  if (!q) {
    return {
      welcome,
      reply: welcome,
      mode: 'welcome',
      customKnowledge: custom,
      menuOptions,
      profileLabel: tenant?.business_name || 'Your business',
    };
  }

  if (qrOn) {
    const hit = matchQuickReply(q, tenant.quick_replies, { tenant });
    if (hit?.type === 'menu') {
      return {
        welcome,
        reply: formatCompactWelcome(tenant),
        mode: 'quick-menu',
        customKnowledge: custom,
        menuOptions,
        profileLabel: tenant?.business_name || 'Your business',
      };
    }
    if (hit?.type === 'meeting') {
      return {
        welcome,
        reply: SCHEDULE_MEETING_PROMPT,
        mode: 'schedule-meeting',
        customKnowledge: custom,
        menuOptions,
        profileLabel: tenant?.business_name || 'Your business',
      };
    }
    if (hit?.type === 'button') {
      return {
        welcome,
        reply: formatQuickReplyAnswer(hit.button),
        mode: 'quick-reply',
        customKnowledge: custom,
        menuOptions,
        profileLabel: tenant?.business_name || 'Your business',
      };
    }
  }

  if (!custom) {
    const demo = await answerDemoChat(q, profileId);
    return {
      welcome,
      reply: demo.reply,
      mode: demo.mode || 'ai',
      customKnowledge: false,
      menuOptions,
      profileLabel: demo.profile?.label || tenant?.business_name,
      knowledgeSource: demo.knowledgeSource,
    };
  }

  const built = await buildTenantSystemInstruction(tenant);
  const reply = await generateAiReply(q, built.systemInstruction, {
    jid: `preview-${tenant.id}`,
    phone: 'preview',
    source: 'tenant-preview',
    tenant,
    tenantId: tenant.id,
  });
  return {
    welcome,
    reply,
    mode: 'ai',
    customKnowledge: true,
    menuOptions,
    profileLabel: tenant.business_name,
    knowledgeSource: built.knowledgeSource,
  };
}
