import {
  isEvolutionEnabled,
  isEvolutionConnected,
  sendWhatsAppContent,
  sendPresence,
  jidToNumber,
  instanceNameForTenant,
} from './services/evolutionGateway.js';

const lastInboundAt = new Map();
const RATE_MIN_MS = 3500;
const botOutboundIds = new Set();
const botSendDepth = new Map();
/** JID → timestamp while a bot send's webhook echo may still arrive (ID mismatch). */
const botEchoUntil = new Map();
const BOT_ECHO_MS = 4_000;
const DISCONNECTED_TYPING_MS = 200;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export function typingDelayMs() {
  return 1500 + Math.floor(Math.random() * 501);
}

function isEvolutionSock(sock) {
  return Boolean(sock?.__evolution || (isEvolutionEnabled() && sock?.tenantId));
}

function sessionLooksConnected(sock) {
  if (isEvolutionSock(sock)) return isEvolutionConnected(sock.tenantId);
  return Boolean(sock?.user?.id);
}

function collectOutboundIds(sent) {
  const ids = new Set();
  const add = (value) => {
    const s = String(value || '').trim();
    if (!s || s.length < 6 || s.length > 128) return;
    if (s.startsWith('evo-')) return;
    ids.add(s);
  };
  add(sent?.key?.id);
  add(sent?.keyId);
  add(sent?.messageId);
  add(sent?.id);
  add(sent?.result?.key?.id);
  add(sent?.result?.keyId);
  add(sent?.result?.messageId);
  add(sent?.result?.id);
  add(sent?.data?.key?.id);
  add(sent?.data?.keyId);
  add(sent?.data?.id);
  return ids;
}

export function rememberBotMessage(sent, jid) {
  for (const id of collectOutboundIds(sent)) {
    botOutboundIds.add(id);
    setTimeout(() => botOutboundIds.delete(id), 120_000);
  }
  const key = String(jid || sent?.key?.remoteJid || '');
  if (key) {
    botEchoUntil.set(key, Date.now() + BOT_ECHO_MS);
    setTimeout(() => {
      if ((botEchoUntil.get(key) || 0) <= Date.now()) botEchoUntil.delete(key);
    }, BOT_ECHO_MS + 50);
  }
}

export function beginBotSend(jid) {
  const key = String(jid || '');
  botSendDepth.set(key, (botSendDepth.get(key) || 0) + 1);
}

export function endBotSend(jid) {
  const key = String(jid || '');
  const next = (botSendDepth.get(key) || 1) - 1;
  if (next <= 0) botSendDepth.delete(key);
  else botSendDepth.set(key, next);
}

export function isBotOriginated(msg, jid) {
  const key = String(jid || msg?.key?.remoteJid || '');
  const msgId = String(msg?.key?.id || msg?.id || '').trim();
  if (msgId && botOutboundIds.has(msgId)) return true;
  if ((botSendDepth.get(key) || 0) > 0) return true;
  const echoUntil = botEchoUntil.get(key) || 0;
  return Boolean(key && echoUntil && Date.now() < echoUntil);
}

function evolutionTenantId(sock) {
  if (sock?.__evolution && sock.tenantId) return sock.tenantId;
  return null;
}

async function dispatchSend(sock, jid, content, options) {
  const tenantId = evolutionTenantId(sock);
  if (tenantId || (isEvolutionEnabled() && sock?.tenantId)) {
    const id = tenantId || sock.tenantId;
    const result = await sendWhatsAppContent(id, jid, content);
    return {
      key: {
        id: result?.key?.id || result?.keyId || result?.id || `evo-${Date.now()}`,
        remoteJid: jid,
        fromMe: true,
      },
      result,
    };
  }
  return sock.sendMessage(jid, content, options);
}

export function wrapSocketSend(sock) {
  if (sock.__botSendWrapped) return sock;
  const original = sock.sendMessage.bind(sock);
  sock.sendMessage = async function sendMessageWrapped(jid, content, options) {
    beginBotSend(jid);
    try {
      const sent = await original(jid, content, options);
      rememberBotMessage(sent, jid);
      return sent;
    } finally {
      endBotSend(jid);
    }
  };
  sock.__botSendWrapped = true;
  return sock;
}

/**
 * Show WhatsApp "typing…" before an outbound reply, then send.
 * Evolution's sendPresence(composing, delay) blocks for `delay`, holds the
 * indicator, then auto-pauses — so we must NOT sleep again afterward or the
 * dots disappear before the message leaves. Presence failures never block delivery.
 */
export async function withComposing(sock, jid, sendFn) {
  const typingMs = typingDelayMs();
  const evo = isEvolutionSock(sock);
  const connected = sessionLooksConnected(sock);
  /** Evolution already auto-paused after a successful composing call. */
  let evolutionHeldTyping = false;
  let baileysComposing = false;

  if (!connected) {
    await sleep(DISCONNECTED_TYPING_MS);
  } else {
    try {
      if (evo) {
        await sendPresence(
          instanceNameForTenant(sock.tenantId),
          jidToNumber(jid),
          'composing',
          typingMs
        );
        evolutionHeldTyping = true;
      } else {
        await sock.presenceSubscribe(jid);
        await sock.sendPresenceUpdate('composing', jid);
        baileysComposing = true;
        await sleep(typingMs);
      }
    } catch (err) {
      console.warn(
        `⚠️ Typing presence failed: ${String(err?.message || err).slice(0, 220)}`
      );
      // Keep a short natural pause so replies do not feel instantaneous.
      await sleep(Math.min(typingMs, evo ? typingMs : 800));
    }
  }

  try {
    return await sendFn();
  } finally {
    if (baileysComposing) {
      try {
        await sock.sendPresenceUpdate('paused', jid);
      } catch (err) {
        console.warn(
          `⚠️ Typing pause failed: ${String(err?.message || err).slice(0, 160)}`
        );
      }
    } else if (evo && !evolutionHeldTyping && connected) {
      // Presence never started (or failed early) — best-effort clear, never block.
      try {
        await sendPresence(instanceNameForTenant(sock.tenantId), jidToNumber(jid), 'paused', 0);
      } catch {
        // ignore
      }
    }
  }
}

export async function sendWithTyping(sock, jid, text) {
  return withComposing(sock, jid, async () => {
    beginBotSend(jid);
    try {
      const sent = await dispatchSend(sock, jid, { text });
      rememberBotMessage(sent, jid);
      return sent;
    } finally {
      endBotSend(jid);
    }
  });
}

/**
 * Drop inbound floods: at most one processed message per JID every ~3.5s.
 * Returns false when the message should be ignored.
 */
export function allowInboundMessage(jid) {
  const key = String(jid || '');
  if (!key) return false;
  const now = Date.now();
  const prev = lastInboundAt.get(key) || 0;
  if (now - prev < RATE_MIN_MS) return false;
  lastInboundAt.set(key, now);
  return true;
}

export function redactSecrets(input) {
  let text = '';
  if (input == null) return '';
  if (typeof input === 'string') text = input;
  else if (input instanceof Error) text = input.message || String(input);
  else {
    try {
      text = JSON.stringify(input);
    } catch {
      text = String(input);
    }
  }

  return text
    .replace(/AIza[0-9A-Za-z\-_]{8,}/g, 'AIza***')
    .replace(/\bsk-[A-Za-z0-9]{8,}/g, 'sk-***')
    .replace(/\bgsk_[A-Za-z0-9]{8,}/g, 'gsk-***')
    .replace(/\bxai-[A-Za-z0-9]{8,}/g, 'xai-***')
    .replace(/(api[_-]?key|authorization|bearer)(["'\s:=]+)[^\s"',]+/gi, '$1$2***');
}
