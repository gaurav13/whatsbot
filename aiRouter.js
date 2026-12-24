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
  resolveModelId,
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

function maskKeyTail(apiKey) {
  const raw = String(apiKey || '');
  if (!raw) return 'none';
  return `****${raw.slice(-4)}`;
}

function keyFingerprint(provider, apiKey) {
  return `${provider}:${String(apiKey || '').slice(-8)}`;
}

/** In-process skip list so a dead 401/429 key is not hammered on every inbound message. */
const skippedCandidates = new Map();

function inspectAiError(err) {
  const numericCode = Number(err?.code);
  const status =
    Number(err?.status || err?.statusCode || err?.response?.status) ||
    (Number.isFinite(numericCode) && numericCode > 0 ? numericCode : 0);
  const parts = [
    err?.message,
    err?.code,
    err?.error?.message,
    typeof err?.error === 'string' ? err.error : '',
  ];
  let blob = parts.filter(Boolean).join(' ');
  try {
    if (err?.error && typeof err.error === 'object') blob += ` ${JSON.stringify(err.error)}`;
    if (err?.response?.data) blob += ` ${JSON.stringify(err.response.data)}`;
  } catch {
    // ignore
  }
  const text = redactSecrets(blob);
  let parsed = {};
  const jsonStart = String(err?.message || '').trim().indexOf('{');
  if (jsonStart >= 0) {
    try {
      parsed = JSON.parse(String(err.message).slice(jsonStart));
    } catch {
      parsed = {};
    }
  }
  const nested = parsed?.error || parsed;
  const nestedStatus = Number(nested?.code || nested?.status) || 0;
  const combined = `${status} ${nestedStatus} ${text} ${JSON.stringify(nested || {})}`.toLowerCase();

  const billing =
    nestedStatus === 402 ||
    status === 402 ||
    /insufficient[_\s-]?balance|insufficient[_\s-]?quota|payment required|out of credits|\b402\b/.test(
      combined
    );
  const notFound =
    !billing &&
    (nestedStatus === 404 ||
      status === 404 ||
      /\b404\b|not_found|no longer available|does not exist|unknown model|invalid model|model[^\n]{0,80}not (found|supported|available)/.test(
        combined
      ));
  const invalidKey =
    !billing &&
    !notFound &&
    (nestedStatus === 401 ||
      nestedStatus === 403 ||
      status === 401 ||
      status === 403 ||
      /invalid api key|api key (is )?(invalid|not valid|revoked)|authentication fails|unauthenticated|permission[_\s]?denied|\b401\b|\b403\b/.test(
        combined
      ));
  const badRequest =
    !invalidKey &&
    !billing &&
    !notFound &&
    (nestedStatus === 400 ||
      status === 400 ||
      /invalid_argument|bad request/.test(combined));
  const quota =
    !billing &&
    (nestedStatus === 429 ||
      status === 429 ||
      /resource_exhausted|quota exceeded|rate[- ]limit|too many requests|\b429\b/.test(combined));
  const unavailable =
    nestedStatus === 503 ||
    status === 503 ||
    status === 502 ||
    status === 504 ||
    /unavailable|high demand|overloaded|503|502|504/.test(combined);
  const timeout = /timeout|etimedout|econnreset|fetch failed|network|aborted/i.test(combined);

  let kind = 'error';
  if (billing) kind = 'billing';
  else if (invalidKey) kind = 'invalid_key';
  else if (badRequest) kind = 'bad_request';
  else if (notFound) kind = 'not_found';
  else if (quota) kind = 'quota';
  else if (unavailable) kind = 'unavailable';
  else if (timeout) kind = 'timeout';

  const retryHint = String(nested?.message || text).match(/retry in [^.\n]+/i)?.[0] || '';
  const cleanMessage = redactSecrets(
    String(nested?.message || err?.error?.message || err?.message || 'AI request failed')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 260)
  );
  const httpStatus = nestedStatus || status || null;

  return {
    kind,
    status: httpStatus,
    message: cleanMessage,
    retryable: kind !== 'invalid_key' && kind !== 'billing',
    shouldSkipKey: kind !== 'bad_request' && kind !== 'not_found',
    skipMs:
      kind === 'bad_request' || kind === 'not_found'
        ? 0
        : kind === 'invalid_key'
          ? 6 * 60 * 60 * 1000
          : kind === 'billing'
            ? 30 * 60 * 1000
            : kind === 'quota'
              ? 30 * 60 * 1000
              : kind === 'unavailable'
                ? 45 * 1000
                : kind === 'timeout'
                  ? 20 * 1000
                  : 15 * 1000,
    summary: redactSecrets(
      [kind, httpStatus || '', retryHint, cleanMessage]
        .filter(Boolean)
        .join(' · ')
    ),
  };
}

function markCandidateSkipped(candidate, info) {
  if (info?.shouldSkipKey === false || !info?.skipMs) return;
  const fp = keyFingerprint(candidate.model.provider, candidate.apiKey);
  const until = Date.now() + (info.skipMs || 15_000);
  skippedCandidates.set(fp, {
    provider: candidate.model.provider,
    model: candidate.model.id,
    billingSource: candidate.billingSource,
    keyTail: maskKeyTail(candidate.apiKey),
    kind: info.kind,
    summary: info.summary,
    until,
  });
}

function skippedRecord(provider, apiKey) {
  const rec = skippedCandidates.get(keyFingerprint(provider, apiKey));
  if (!rec) return null;
  if (rec.until && Date.now() > rec.until) {
    skippedCandidates.delete(keyFingerprint(provider, apiKey));
    return null;
  }
  return rec;
}

export function listAiSkipWarnings() {
  const now = Date.now();
  return [...skippedCandidates.values()]
    .filter((rec) => !rec.until || rec.until > now)
    .map((rec) => ({
      provider: rec.provider,
      model: rec.model,
      billing_source: rec.billingSource,
      key_tail: rec.keyTail,
      reason: rec.kind,
      detail: rec.summary,
    }));
}

const GEMINI_TIMEOUT_MS = 20_000;
const GROQ_TIMEOUT_MS = 15_000;

async function withTimeout(promise, ms, label) {
  let timer;
  try {
    return await Promise.race([
      promise,
      new Promise((_, reject) => {
        timer = setTimeout(() => {
          const err = new Error(`${label} timed out after ${ms}ms`);
          err.code = 'ETIMEDOUT';
          reject(err);
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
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
  const timeoutMs = model.provider === 'groq' ? GROQ_TIMEOUT_MS : 25_000;
  const client = new OpenAI({
    apiKey,
    baseURL: baseUrl || undefined,
    timeout: timeoutMs,
    maxRetries: 0,
  });

  const resolvedId = resolveModelId(model.id) || model.id;
  const completion = await client.chat.completions.create({
    model: resolvedId,
    messages: [
      { role: 'system', content: systemInstruction },
      { role: 'user', content: userQuery },
    ],
    temperature: 0.4,
  });

  const text = (completion.choices?.[0]?.message?.content || '').trim();
  if (!text) {
    const empty = new Error(`${model.provider}/${resolvedId} returned an empty response`);
    empty.code = 'empty_response';
    throw empty;
  }

  return {
    text,
    usage: extractOpenAiUsage(completion),
    modelId: resolvedId,
  };
}

async function callAnthropic({ apiKey, model, systemInstruction, userQuery }) {
  requireKey('anthropic', apiKey);
  const client = new Anthropic({ apiKey, timeout: 40_000, maxRetries: 0 });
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

/** Gemini 3.x rejects thinkingBudget 0. Use the lowest thinking level instead. */
function geminiThinkingConfig(modelId) {
  const id = String(modelId || '').toLowerCase();
  if (/(^|\/)gemini-3/.test(id)) return { thinkingLevel: 'MINIMAL' };
  return { thinkingBudget: 0 };
}

function geminiRequestSummary(modelId, config, systemInstruction, userQuery) {
  return {
    apiVersion: 'v1beta',
    model: modelId,
    contentsChars: String(userQuery || '').length,
    systemInstructionChars: String(systemInstruction || '').length,
    config: {
      systemInstruction: systemInstruction ? 'set' : 'missing',
      thinkingConfig: config?.thinkingConfig || null,
    },
  };
}

function rawGeminiError(err) {
  const payload = err?.error || err?.response?.data || null;
  let text = '';
  try {
    text = payload ? JSON.stringify(payload) : String(err?.message || err || '');
  } catch {
    text = String(err?.message || err || '');
  }
  return redactSecrets(text).replace(/\s+/g, ' ').trim().slice(0, 700);
}

async function callGemini({ apiKey, model, systemInstruction, userQuery }) {
  requireKey('gemini', apiKey);
  const modelId = resolveModelId(model.id) || DEFAULT_MODEL_BY_PROVIDER.gemini;
  const config = {
    systemInstruction,
    thinkingConfig: geminiThinkingConfig(modelId),
  };
  const ai = new GoogleGenAI({
    apiKey,
    httpOptions: { timeout: GEMINI_TIMEOUT_MS, apiVersion: 'v1beta' },
  });

  if (String(process.env.GEMINI_DEBUG_REQUEST || '') === '1') {
    console.log(
      `🧪 Gemini request key=${maskKeyTail(apiKey)} ${JSON.stringify(geminiRequestSummary(modelId, config, systemInstruction, userQuery))}`
    );
  }

  let response;
  try {
    response = await withTimeout(
      ai.models.generateContent({
        model: modelId,
        contents: userQuery,
        config,
      }),
      GEMINI_TIMEOUT_MS,
      `gemini/${modelId}`
    );
  } catch (err) {
    const info = inspectAiError(err);
    console.warn(
      `⚠️ AI error provider=gemini model=${modelId} status=${info.status || 'n/a'} kind=${info.kind} key=${maskKeyTail(apiKey)} error=${info.message}`
    );
    console.warn(
      `⚠️ Gemini request key=${maskKeyTail(apiKey)} ${JSON.stringify(geminiRequestSummary(modelId, config, systemInstruction, userQuery))}`
    );
    console.warn(`⚠️ Gemini raw error key=${maskKeyTail(apiKey)} ${rawGeminiError(err)}`);
    throw err;
  }

  const text = (response.text || '').trim();
  if (!text) {
    const empty = new Error(`gemini/${modelId} returned an empty response`);
    empty.code = 'empty_response';
    throw empty;
  }
  return {
    text,
    usage: extractGeminiUsage(response),
    modelId,
  };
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

function catalogModel(provider, modelId) {
  const id = resolveModelId(modelId);
  if (!id) return null;
  return (
    MODEL_CATALOG.find((m) => m.id === id && (!provider || m.provider === provider)) ||
    MODEL_CATALOG.find((m) => m.id === id) ||
    (provider ? { id, provider, label: id, tier: 'custom' } : null)
  );
}

function defaultModelForProvider(provider, preferredModel) {
  if (preferredModel?.provider === provider) return preferredModel;
  return (
    catalogModel(provider, DEFAULT_MODEL_BY_PROVIDER[provider]) ||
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
    const dead = skippedRecord(model.provider, key);
    if (dead) return;
    const sig = `${model.provider}:${key.slice(-8)}`;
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
    skipped: listAiSkipWarnings(),
  };
}

function modelForTenant(tenantRow, master) {
  let provider = normalizeAiProvider(tenantRow?.ai_provider);
  let modelId = resolveModelId(tenantRow?.ai_model);

  if (provider === 'master') {
    provider = master.model?.provider || 'deepseek';
    if (!modelId) modelId = resolveModelId(master.model?.id) || DEFAULT_MODEL_BY_PROVIDER.deepseek;
  }

  return (
    catalogModel(provider, modelId) ||
    catalogModel(provider, DEFAULT_MODEL_BY_PROVIDER[provider]) ||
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
  options.tenantId = options.tenantId || options.tenant?.id || null;
  const chain = listAiCandidates(options.tenant || null, { ignoreQuota: false });
  const active = chain[0] || options.activeInfo || getActiveModelInfo();

  const candidates = chain.length
    ? chain
    : active?.model && (active.apiKey || active.providerConfig?.apiKey)
      ? [
          {
            model: active.model,
            apiKey: active.apiKey || active.providerConfig?.apiKey,
            providerConfig: active.providerConfig || {},
            billingSource: active.billingSource || 'platform',
          },
        ].filter((c) => c.apiKey && !skippedRecord(c.model.provider, c.apiKey))
      : [];

  if (!candidates.length) {
    const skips = listAiSkipWarnings();
    if (options.tenant && isQuotaBlocked(options.tenant) && !skips.length) {
      throw new QuotaExceededError(
        Number(options.tenant.token_quota) || 50000,
        Number(options.tenant.tokens_used) || 0
      );
    }
    const skipNote = skips.length
      ? ` Skipped: ${skips.map((s) => `${s.provider} ${s.key_tail} (${s.reason})`).join('; ')}.`
      : '';
    throw new Error(
      `No healthy AI key is available right now.${skipNote} Replace or clear the failed key in Setup / AI.`
    );
  }

  let lastError;
  for (let i = 0; i < candidates.length; i += 1) {
    const candidate = candidates[i];
    const { model, apiKey, providerConfig, billingSource } = candidate;
    options.billingSource = billingSource || null;
    console.log(
      `🧠 AI route provider=${model.provider} model=${model.id} billing=${billingSource || 'n/a'} key=${maskKeyTail(apiKey)}${i ? ` fallback=${i}` : ''}`
    );
    try {
      const result = await dispatchModel({
        model,
        apiKey,
        providerConfig,
        systemInstruction,
        userQuery,
      });
      const text = String(result?.text || '').trim();
      if (!text) {
        throw Object.assign(new Error(`${model.provider}/${model.id} returned an empty response`), {
          code: 'empty_response',
        });
      }
      await persistUsage(result, model, options);
      return text;
    } catch (err) {
      lastError = err;
      const info = inspectAiError(err);
      markCandidateSkipped(candidate, info);
      const next = candidates[i + 1];
      console.warn(
        `⚠️ AI fallback provider=${model.provider} model=${model.id} billing=${billingSource || 'n/a'} status=${info.status || 'n/a'} kind=${info.kind} key=${maskKeyTail(apiKey)} error=${info.message}` +
          (next ? ` → trying ${next.model.provider}/${next.model.id} key=${maskKeyTail(next.apiKey)}` : ' (no further keys)')
      );
      if (!next) break;
    }
  }

  if (lastError instanceof QuotaExceededError) throw lastError;
  const lastInfo = inspectAiError(lastError);
  const skips = listAiSkipWarnings();
  const skipNote = skips.length
    ? ` Failed keys: ${skips.map((s) => `${s.provider} ${s.key_tail} ${s.reason}: ${s.detail}`).join('; ')}.`
    : '';
  const hint =
    lastInfo.kind === 'invalid_key'
      ? 'Replace or clear the failed key in Setup / AI.'
      : lastInfo.kind === 'billing'
        ? 'The provider reported insufficient balance.'
        : lastInfo.kind === 'not_found'
          ? 'That model is not available. Update the model in Setup / AI.'
          : 'Try again in a moment.';
  throw new Error(redactSecrets(`${lastInfo.message || 'AI request failed'}.${skipNote} ${hint}`));
}

export function listSupportedModels() {
  return MODEL_CATALOG;
}

export function peekActiveAi() {
  const cfg = loadAiConfig();
  const activeId = resolveModelId(cfg.activeModel);
  const model = MODEL_CATALOG.find((m) => m.id === activeId);
  return {
    activeModel: model?.id || activeId || cfg.activeModel,
    activeProvider: model?.provider || null,
  };
}
