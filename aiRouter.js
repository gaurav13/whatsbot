import OpenAI from 'openai';
import Anthropic from '@anthropic-ai/sdk';
import { GoogleGenAI } from '@google/genai';
import {
  getActiveModelInfo,
  MODEL_CATALOG,
  loadAiConfig,
  normalizeAiProvider,
  DEFAULT_MODEL_BY_PROVIDER,
  AI_FALLBACK_ORDER,
} from './aiConfigStore.js';
import { redactSecrets } from './whatsappSend.js';
import {
  logTokenUsage,
  phoneFromJid,
  getTenantSecrets,
  incrementTenantTokens,
  QuotaExceededError,
} from './db.js';

function requireKey(provider, apiKey) {
  if (!apiKey?.trim()) {
    throw new Error(
      `Missing API key for provider "${provider}". Add it in http://localhost:3000/admin`
    );
  }
}

async function callOpenAiCompatible({
  apiKey,
  baseUrl,
  model,
  systemInstruction,
  userQuery,
}) {
  requireKey(model.provider, apiKey);
  const client = new OpenAI({
    apiKey,
    baseURL: baseUrl || undefined,
  });

  const completion = await client.chat.completions.create({
    model: model.id,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: userQuery },
    ],
    temperature: 0.4,
  });

  return {
    text: (completion.choices?.[0]?.message?.content || '').trim(),
    usage: extractOpenAiUsage(completion),
    modelId: model.id,
  };
}

async function callAnthropic({ apiKey, model, systemInstruction, userQuery }) {
  requireKey('anthropic', apiKey);
  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: model.id,
    max_tokens: 1024,
    system: systemInstruction,
    messages: [{ role: 'user', content: userQuery }],
  });

  const text = (response.content || [])
    .filter((part) => part.type === 'text')
    .map((part) => part.text)
    .join('\n')
    .trim();

  return {
    text,
    usage: {
      promptTokenCount: Number(response.usage?.input_tokens) || 0,
      candidatesTokenCount: Number(response.usage?.output_tokens) || 0,
      totalTokenCount:
        Number(response.usage?.input_tokens || 0) + Number(response.usage?.output_tokens || 0),
    },
    modelId: model.id,
  };
}

async function callGemini({ apiKey, model, systemInstruction, userQuery }) {
  requireKey('gemini', apiKey);
  const ai = new GoogleGenAI({ apiKey });

  const candidates = [
    model.id,
    'gemini-2.5-flash-lite',
    'gemini-3-flash-preview',
    'gemini-3.8-flash',
  ].filter((id, i, arr) => arr.indexOf(id) === i);

  let lastError;
  for (const modelId of candidates) {
    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: userQuery,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingBudget: 0 },
        },
      });
      const text = (response.text || '').trim();
      if (text) {
        return {
          text,
          usage: extractGeminiUsage(response),
          modelId,
        };
      }
    } catch (err) {
      lastError = err;
      const msg = redactSecrets(err?.message || err);
      const hardFail =
        msg.includes('API key') ||
        msg.includes('PERMISSION') ||
        msg.includes('401') ||
        msg.includes('403');
      if (hardFail) break;
    }
  }

  throw lastError || new Error('Gemini returned an empty response');
}

function extractGeminiUsage(response) {
  const meta =
    response?.usageMetadata ||
    response?.usage_metadata ||
    response?.response?.usageMetadata ||
    {};
  const promptTokenCount = Number(meta.promptTokenCount || meta.prompt_token_count) || 0;
  const candidatesTokenCount =
    Number(meta.candidatesTokenCount || meta.candidates_token_count) || 0;
  const totalTokenCount =
    Number(meta.totalTokenCount || meta.total_token_count) ||
    promptTokenCount + candidatesTokenCount;
  return { promptTokenCount, candidatesTokenCount, totalTokenCount };
}

function extractOpenAiUsage(completion) {
  const usage = completion?.usage || {};
  const promptTokenCount = Number(usage.prompt_tokens) || 0;
  const candidatesTokenCount = Number(usage.completion_tokens) || 0;
  const totalTokenCount = Number(usage.total_tokens) || promptTokenCount + candidatesTokenCount;
  return { promptTokenCount, candidatesTokenCount, totalTokenCount };
}

async function persistUsage(result, model, options = {}) {
  const usage = result?.usage;
  if (!usage) return;
  try {
    await logTokenUsage({
      jid: options.jid || null,
      phone: options.phone || phoneFromJid(options.jid),
      provider: model.provider,
      model: result.modelId || model.id,
      promptTokenCount: usage.promptTokenCount,
      candidatesTokenCount: usage.candidatesTokenCount,
      totalTokenCount: usage.totalTokenCount,
      source: options.source || 'whatsapp',
      tenantId: options.tenantId || options.tenant?.id || null,
      billingSource: options.billingSource || null,
    });
    if (options.billingSource === 'platform' && (options.tenantId || options.tenant?.id)) {
      await incrementTenantTokens(
        options.tenantId || options.tenant.id,
        usage.totalTokenCount
      );
    }
    console.log(
      `📊 Tokens ${model.provider}/${result.modelId || model.id} ` +
        `prompt=${usage.promptTokenCount} reply=${usage.candidatesTokenCount} ` +
        `total=${usage.totalTokenCount} phone=${options.phone || phoneFromJid(options.jid) || 'n/a'}`
    );
  } catch (err) {
    console.warn('token_usage log skipped:', redactSecrets(err?.message || err));
  }
}

function byokKeyForProvider(secrets, provider) {
  if (secrets?.providerKeys?.[provider]) return secrets.providerKeys[provider];
  if (provider === 'gemini') return secrets?.geminiApiKey || null;
  if (provider === 'groq') return secrets?.groqApiKey || null;
  return null;
}

function platformKeyForProvider(cfg, provider) {
  return String(cfg?.providers?.[provider]?.apiKey || '').trim();
}

function defaultModelForProvider(provider, preferredModel) {
  if (preferredModel?.provider === provider) return preferredModel;
  return (
    MODEL_CATALOG.find((m) => m.id === DEFAULT_MODEL_BY_PROVIDER[provider]) ||
    MODEL_CATALOG.find((m) => m.provider === provider) ||
    null
  );
}

function isQuotaBlocked(tenantRow) {
  if (!tenantRow) return false;
  const used = Number(tenantRow.tokens_used) || 0;
  const quota = Number(tenantRow.token_quota) || 50000;
  return used >= quota;
}

/**
 * Ordered candidates: preferred BYOK → preferred platform → other BYOK → other platform.
 * Platform-master keys are skipped when the tenant's token quota is exhausted (unless ignoreQuota).
 */
export function listAiCandidates(tenantRow, { ignoreQuota = false } = {}) {
  const master = getActiveModelInfo();
  const cfg = loadAiConfig();
  const secrets = getTenantSecrets(tenantRow);
  const quotaBlocked = !ignoreQuota && isQuotaBlocked(tenantRow);
  const preferredModel = modelForTenant(tenantRow, master);
  const preferred = preferredModel?.provider;
  const order = [
    preferred,
    ...AI_FALLBACK_ORDER.filter((p) => p && p !== preferred),
  ].filter(Boolean);

  const out = [];
  const seen = new Set();

  function add(model, apiKey, billingSource) {
    const key = String(apiKey || '').trim();
    if (!model?.id || !key) return;
    const sig = `${model.provider}:${model.id}:${billingSource}:${key.slice(-8)}`;
    if (seen.has(sig)) return;
    seen.add(sig);
    const providerCfg = cfg.providers[model.provider] || {};
    out.push({
      model,
      apiKey: key,
      providerConfig: { ...providerCfg, apiKey: key },
      billingSource,
    });
  }

  for (const provider of order) {
    const model = defaultModelForProvider(provider, preferredModel);
    add(model, byokKeyForProvider(secrets, provider), 'byok');
    if (!quotaBlocked) {
      add(model, platformKeyForProvider(cfg, provider), 'platform');
    }
  }

  if (!quotaBlocked && master.apiKey && master.model) {
    add(master.model, master.apiKey, 'platform');
  }

  return out;
}

export function describeTenantAi(tenantRow) {
  const preferredProvider = normalizeAiProvider(tenantRow?.ai_provider);
  const chain = listAiCandidates(tenantRow, { ignoreQuota: true });
  const usable = listAiCandidates(tenantRow, { ignoreQuota: false });
  const primary = usable[0] || chain[0] || null;
  const master = getActiveModelInfo();
  return {
    preferred_provider: preferredProvider,
    preferred_model: String(tenantRow?.ai_model || '').trim() || null,
    provider: primary?.model?.provider || master.model?.provider || null,
    model: primary?.model?.id || master.model?.id || null,
    model_label: primary?.model?.label || master.model?.label || null,
    billing_source: primary?.billingSource || null,
    using_byok: primary?.billingSource === 'byok',
    quota_blocked: isQuotaBlocked(tenantRow) && primary?.billingSource === 'platform',
    fallback_count: Math.max(0, usable.length - 1),
    fallbacks: usable.slice(1, 4).map((c) => ({
      provider: c.model.provider,
      model: c.model.id,
      billing_source: c.billingSource,
    })),
  };
}

function modelForTenant(tenantRow, master) {
  let provider = normalizeAiProvider(tenantRow?.ai_provider);
  let modelId = String(tenantRow?.ai_model || '').trim();

  if (provider === 'master') {
    provider = master.model?.provider || 'deepseek';
    if (!modelId) modelId = master.model?.id || DEFAULT_MODEL_BY_PROVIDER.deepseek;
  }

  return (
    MODEL_CATALOG.find((m) => m.id === modelId && m.provider === provider) ||
    MODEL_CATALOG.find((m) => m.id === modelId) ||
    MODEL_CATALOG.find((m) => m.id === DEFAULT_MODEL_BY_PROVIDER[provider]) ||
    MODEL_CATALOG.find((m) => m.provider === provider) ||
    master.model ||
    MODEL_CATALOG.find((m) => m.id === 'deepseek-chat')
  );
}

/**
 * Preferred tenant provider + per-provider BYOK, else platform key for that provider.
 */
export function resolveTenantAi(tenantRow) {
  const candidates = listAiCandidates(tenantRow, { ignoreQuota: false });
  if (candidates[0]) return candidates[0];
  if (isQuotaBlocked(tenantRow)) {
    const quota = Number(tenantRow.token_quota) || 50000;
    const used = Number(tenantRow.tokens_used) || 0;
    throw new QuotaExceededError(quota, used);
  }
  const model = modelForTenant(tenantRow, getActiveModelInfo());
  throw new Error(
    `No API key for "${model?.provider || 'ai'}". Add a tenant key on /dashboard or a master key in /admin/ai.`
  );
}

async function dispatchModel({ model, apiKey, providerConfig, systemInstruction, userQuery }) {
  switch (model.provider) {
    case 'openai':
      return callOpenAiCompatible({
        apiKey,
        baseUrl: providerConfig.baseUrl,
        model,
        systemInstruction,
        userQuery,
      });
    case 'groq':
      return callOpenAiCompatible({
        apiKey,
        baseUrl: providerConfig.baseUrl || 'https://api.groq.com/openai/v1',
        model,
        systemInstruction,
        userQuery,
      });
    case 'deepseek':
      return callOpenAiCompatible({
        apiKey,
        baseUrl: providerConfig.baseUrl || 'https://api.deepseek.com/v1',
        model,
        systemInstruction,
        userQuery,
      });
    case 'anthropic':
      return callAnthropic({ apiKey, model, systemInstruction, userQuery });
    case 'gemini':
      return callGemini({ apiKey, model, systemInstruction, userQuery });
    default:
      throw new Error(`Unsupported provider: ${model.provider}`);
  }
}

/**
 * Route a sales/chat prompt to the currently selected AI provider/model.
 * Designed so future multi-user sessions can pass per-tenant config later.
 */
export async function generateAiReply(userQuery, systemInstruction, options = {}) {
  const chain = options.tenant
    ? listAiCandidates(options.tenant, { ignoreQuota: false })
    : null;
  const active = chain?.[0] || options.activeInfo || getActiveModelInfo();
  options.tenantId = options.tenantId || options.tenant?.id || null;

  const candidates = chain?.length
    ? chain
    : active?.model && (active.apiKey || active.providerConfig?.apiKey)
      ? [
          {
            model: active.model,
            apiKey: active.apiKey || active.providerConfig?.apiKey,
            providerConfig: active.providerConfig || {},
            billingSource: active.billingSource || 'platform',
          },
        ]
      : [];

  if (!candidates.length) {
    if (options.tenant && isQuotaBlocked(options.tenant)) {
      throw new QuotaExceededError(
        Number(options.tenant.token_quota) || 50000,
        Number(options.tenant.tokens_used) || 0
      );
    }
    throw new Error('No active AI model configured');
  }

  let lastError;
  for (let i = 0; i < candidates.length; i += 1) {
    const { model, apiKey, providerConfig, billingSource } = candidates[i];
    options.billingSource = billingSource || null;
    console.log(
      `🧠 AI route provider=${model.provider} model=${model.id} billing=${billingSource || 'n/a'} key=${apiKey ? 'set' : 'missing'}${i ? ` fallback=${i}` : ''}`
    );
    try {
      const result = await dispatchModel({
        model,
        apiKey,
        providerConfig,
        systemInstruction,
        userQuery,
      });
      await persistUsage(result, model, options);
      return (
        result.text ||
        'Sorry, I could not generate a response right now. Please try again in a moment.'
      );
    } catch (err) {
      lastError = err;
      const next = candidates[i + 1];
      if (!next) break;
      console.warn(
        `⚠️ ${model.provider}/${model.id} failed (${redactSecrets(err?.message || err)}), falling back to ${next.model.provider}/${next.model.id}`
      );
    }
  }

  if (lastError instanceof QuotaExceededError) throw lastError;
  throw new Error(redactSecrets(lastError?.message || lastError || 'AI request failed'));
}

export function listSupportedModels() {
  return MODEL_CATALOG;
}

export function peekActiveAi() {
  const cfg = loadAiConfig();
  const model = MODEL_CATALOG.find((m) => m.id === cfg.activeModel);
  return {
    activeModel: cfg.activeModel,
    activeProvider: model?.provider || null,
  };
}
