import { TENANT_AI_PROVIDERS, MODEL_CATALOG } from './aiConfigStore.js';
import { BUSINESS_CATEGORIES } from './tenantCatalog.js';
import { COUNTRIES, WORKSPACE_TIMEZONES } from './countries.js';
import { SLIM_SCROLLBAR_CSS } from './uiScrollbar.js';

function selectHtml(className, options, selected) {
  const opts = options
    .map((o) => {
      const sel = String(o.id) === String(selected || '') ? ' selected' : '';
      return `<option value="${o.id}"${sel}>${o.label}</option>`;
    })
    .join('');
  return `<select class="${className}">${opts}</select>`;
}

export function superAdminDashboardHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Super Admin — Tenants</title>
  <style>
    ${SLIM_SCROLLBAR_CSS}
    :root { --bg:#0f1720; --card:#17212b; --text:#e8eef4; --muted:#93a4b5; --line:#2a3b4c; --accent:#2563eb; --ok:#25d366; --warn:#f5c542; --danger:#ff8e9a; }
    * { box-sizing: border-box; }
    body { margin:0; font-family:"Segoe UI",system-ui,sans-serif; background:radial-gradient(circle at top right,#1e3a5f 0%,transparent 40%),var(--bg); color:var(--text); min-height:100vh; padding:24px 16px 48px; }
    .wrap { max-width:1180px; margin:0 auto; }
    a { color:#8fd3ff; }
    h1 { margin:0 0 6px; font-size:1.45rem; }
    .sub { color:var(--muted); margin:0 0 16px; }
    .nav { display:flex; gap:14px; flex-wrap:wrap; margin-bottom:16px; font-size:.92rem; }
    .toolbar { display:flex; align-items:center; gap:12px; margin-bottom:14px; }
    .msg { color:var(--warn); min-height:1.2em; font-size:.9rem; }
    .tenants { display:flex; flex-direction:column; gap:12px; }
    .tenant {
      background:#121b25;
      border:1px solid var(--line);
      border-radius:14px;
      padding:14px 16px 12px;
    }
    .tenant-grid {
      display:grid;
      grid-template-columns: minmax(160px,1.4fr) minmax(110px,.8fr) minmax(160px,1.1fr) minmax(120px,.8fr) minmax(150px,1fr) minmax(150px,1fr);
      gap:12px 14px;
      align-items:start;
    }
    .col-label { display:block; color:var(--muted); font-size:.72rem; font-weight:650; letter-spacing:.02em; text-transform:uppercase; margin-bottom:6px; }
    .badge { display:inline-block; padding:3px 8px; border-radius:999px; font-size:.75rem; background:#243142; }
    .badge.ok { color:var(--ok); }
    .badge.warn { color:var(--warn); }
    .badge.err { color:var(--danger); }
    .badge.byok { color:#8fd3ff; }
    .biz { font-weight:650; font-size:.98rem; }
    .email { color:var(--muted); font-size:.8rem; line-height:1.4; word-break:break-word; }
    .stat { font-variant-numeric:tabular-nums; }
    .field-row { display:flex; flex-wrap:wrap; gap:6px; align-items:center; margin-top:4px; }
    .field-row label { color:var(--muted); font-size:.75rem; min-width:36px; }
    input.mini, select, input.ai-key, input.expires {
      width:100%;
      max-width:100%;
      border:1px solid var(--line);
      background:#0e1620;
      color:var(--text);
      border-radius:8px;
      padding:7px 8px;
      font:inherit;
      font-size:.82rem;
    }
    input.mini { width:88px; max-width:100%; }
    select.ai-provider, select.ai-model, input.ai-key { display:block; margin:4px 0 0; }
    select.tenant-plan { display:block; margin:6px 0 4px; }
    .actions {
      display:flex;
      flex-wrap:wrap;
      gap:8px;
      margin-top:12px;
      padding-top:12px;
      border-top:1px solid var(--line);
    }
    .actions button {
      appearance:none;
      border:0;
      border-radius:9px;
      padding:8px 12px;
      font:inherit;
      font-size:.8rem;
      font-weight:650;
      cursor:pointer;
      color:#fff;
      background:#2563eb;
    }
    button.secondary { background:#243142; }
    button.danger { background:#7f1d1d; }
    .toolbar button { appearance:none; border:0; border-radius:9px; padding:8px 12px; font:inherit; font-size:.8rem; font-weight:650; cursor:pointer; color:#fff; background:#243142; }
    .empty { color:var(--muted); padding:18px 4px; }
    .feat-count { display:inline-block; margin-left:6px; min-width:1.25em; padding:1px 7px; border-radius:999px; background:#1d4ed8; font-size:.72rem; }
    .modal { position:fixed; inset:0; background:rgba(4,10,18,.72); display:grid; place-items:center; padding:16px; z-index:40; }
    .modal[hidden] { display:none !important; }
    .modal-card { width:min(480px,100%); background:#121b25; border:1px solid var(--line); border-radius:16px; padding:18px 18px 14px; }
    .modal-card h2 { margin:0 0 4px; font-size:1.1rem; }
    .feat-row { display:flex; gap:12px; justify-content:space-between; align-items:center; padding:12px 0; border-bottom:1px solid var(--line); }
    .feat-row:last-of-type { border-bottom:0; }
    .feat-row button { appearance:none; border:0; border-radius:9px; padding:8px 12px; font:inherit; font-size:.8rem; font-weight:650; cursor:pointer; color:#fff; white-space:nowrap; }
    .feat-row button.feat-enable { background:#2563eb; }
    .feat-row button.feat-disable { background:#059669; }
    @media (max-width: 960px) {
      .tenant-grid { grid-template-columns: 1fr 1fr; }
    }
    @media (max-width: 640px) {
      .tenant-grid { grid-template-columns: 1fr; }
    }
  </style>
</head>
<body>
  <div class="wrap">
    <div class="nav">
      <a href="/">QR Login</a>
      <a href="/admin/dashboard">Tenants</a>
      <a href="/admin/ai">AI Settings</a>
      <a href="/knowledge">Knowledge</a>
      <a href="/demo">Website Demo</a>
      <a href="/logout">Logout</a>
    </div>
    <h1>Super Admin — Tenants</h1>
    <p class="sub">Live WhatsApp sessions, API key type, token burn, quota, and account controls.</p>
    <div class="toolbar">
      <button id="reloadBtn" class="secondary" type="button">Refresh</button>
      <div class="msg" id="msg"></div>
    </div>
    <div class="tenants" id="rows"><div class="empty">Loading…</div></div>
  </div>
  <div class="modal" id="featuresModal" hidden>
    <div class="modal-card" id="featuresCard">
      <h2>Features — <span id="featuresBiz">Tenant</span></h2>
      <p class="sub">Add-on tools for this workspace. They stay off until you enable them.</p>
      <div class="feat-row">
        <div>
          <strong>Setup / AI</strong>
          <div class="email">Business profile, knowledge base, and reply-engine credentials on the client dashboard.</div>
        </div>
        <button type="button" id="featSetupBtn" class="feat-enable">Enable Setup / AI</button>
      </div>
      <div class="feat-row">
        <div>
          <strong>Bulk Sender</strong>
          <div class="email">CSV, saved chats, and campaign sending on the client dashboard.</div>
        </div>
        <button type="button" id="featBulkBtn" class="feat-enable">Enable Bulk Sender</button>
      </div>
      <div class="feat-row">
        <div>
          <strong>WhatsApp Numbers Box</strong>
          <div class="email">Lets this client fetch and browse WhatsApp numbers. Dashboard UI comes in a later step.</div>
        </div>
        <button type="button" id="featFetchBtn" class="feat-enable">Enable WhatsApp Numbers Box</button>
      </div>
      <div class="feat-row">
        <div>
          <strong>Bot Off Numbers</strong>
          <div class="email">Lets this client pick numbers that should not get automated bot replies.</div>
        </div>
        <button type="button" id="featMuteBtn" class="feat-enable">Enable Bot Off Numbers</button>
      </div>
      <div class="feat-row">
        <div>
          <strong>Leads &amp; Logs</strong>
          <div class="email">Captured WhatsApp leads and the export table on the client dashboard.</div>
        </div>
        <button type="button" id="featLeadsBtn" class="feat-enable">Enable Leads &amp; Logs</button>
      </div>
      <div class="feat-row">
        <div>
          <strong>Monthly / Udhaar Reminders</strong>
          <div class="email">Payment reminders and paid/pending tracking. Dashboard tab comes in a later step.</div>
        </div>
        <button type="button" id="featRemindersBtn" class="feat-enable">Enable Reminders</button>
      </div>
      <div class="actions" style="border:0;padding-top:8px;margin-top:4px">
        <button class="secondary" type="button" id="featuresCloseBtn">Close</button>
      </div>
    </div>
  </div>
  <script>
    const msg = document.getElementById('msg');
    let lastTenants = [];
    let featuresId = null;

    function featureCount(t) {
      return (t.setup_ai_enabled === true ? 1 : 0) +
        (t.bulk_enabled === true ? 1 : 0) +
        (t.whatsapp_fetch_enabled === true ? 1 : 0) +
        (t.bot_mute_enabled === true ? 1 : 0) +
        (t.leads_enabled === true ? 1 : 0) +
        (t.reminders_enabled === true ? 1 : 0);
    }

    function tenantById(id) {
      return lastTenants.find((t) => String(t.id) === String(id));
    }

    function fillFeaturesModal(t) {
      if (!t) return;
      document.getElementById('featuresBiz').textContent = t.business_name || 'Tenant';
      const bulkBtn = document.getElementById('featBulkBtn');
      const fetchBtn = document.getElementById('featFetchBtn');
      bulkBtn.textContent = t.bulk_enabled ? 'Disable Bulk Sender' : 'Enable Bulk Sender';
      bulkBtn.className = t.bulk_enabled ? 'feat-disable' : 'feat-enable';
      fetchBtn.textContent = t.whatsapp_fetch_enabled ? 'Disable WhatsApp Numbers Box' : 'Enable WhatsApp Numbers Box';
      fetchBtn.className = t.whatsapp_fetch_enabled ? 'feat-disable' : 'feat-enable';
      const setupBtn = document.getElementById('featSetupBtn');
      setupBtn.textContent = t.setup_ai_enabled ? 'Disable Setup / AI' : 'Enable Setup / AI';
      setupBtn.className = t.setup_ai_enabled ? 'feat-disable' : 'feat-enable';
      const muteBtn = document.getElementById('featMuteBtn');
      muteBtn.textContent = t.bot_mute_enabled ? 'Disable Bot Off Numbers' : 'Enable Bot Off Numbers';
      muteBtn.className = t.bot_mute_enabled ? 'feat-disable' : 'feat-enable';
      const leadsBtn = document.getElementById('featLeadsBtn');
      leadsBtn.textContent = t.leads_enabled ? 'Disable Leads & Logs' : 'Enable Leads & Logs';
      leadsBtn.className = t.leads_enabled ? 'feat-disable' : 'feat-enable';
      const remBtn = document.getElementById('featRemindersBtn');
      remBtn.textContent = t.reminders_enabled ? 'Disable Reminders' : 'Enable Reminders';
      remBtn.className = t.reminders_enabled ? 'feat-disable' : 'feat-enable';
    }

    function openFeatures(id) {
      const t = tenantById(id);
      if (!t) return;
      featuresId = id;
      fillFeaturesModal(t);
      document.getElementById('featuresModal').hidden = false;
    }

    function closeFeatures() {
      featuresId = null;
      document.getElementById('featuresModal').hidden = true;
    }
    const TENANT_AI_PROVIDERS = ${JSON.stringify(TENANT_AI_PROVIDERS)};
    const MODEL_CATALOG = ${JSON.stringify(MODEL_CATALOG)};
    const CATEGORY_LABELS = ${JSON.stringify(
      Object.fromEntries(BUSINESS_CATEGORIES.map((c) => [c.id, c.label]))
    )};
    const COUNTRY_OPTS = ${JSON.stringify(COUNTRIES.map((c) => ({ id: c.code, label: `${c.name} (${c.dial})` })))};
    const TZ_OPTS = ${JSON.stringify(WORKSPACE_TIMEZONES.map((tz) => ({ id: tz, label: tz })))};
    const PLAN_OPTS = [
      { id: 'trial', label: 'Starter (Trial)' },
      { id: 'growth', label: 'Growth — ₹999/mo' },
      { id: 'business', label: 'Business — ₹2,499/mo' }
    ];
    const PLAN_MSG_DEFAULTS = { trial: 50, growth: 1000, business: 4000 };

    function badge(text, cls) {
      return '<span class="badge ' + (cls || '') + '">' + text + '</span>';
    }

    function selectHtml(className, options, selected) {
      return '<select class="' + className + '">' + options.map(function (o) {
        return '<option value="' + o.id + '"' + (String(o.id) === String(selected || '') ? ' selected' : '') + '>' + o.label + '</option>';
      }).join('') + '</select>';
    }

    function categoryLabel(id) {
      return CATEGORY_LABELS[id] || id || 'General';
    }

    async function loadTenants() {
      const body = document.getElementById('rows');
      try {
      const res = await fetch('/api/admin/tenants', { cache: 'no-store' });
      if (res.status === 401) return location.href = '/operator';
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || ('HTTP ' + res.status));
      const tenants = data.tenants || [];
      lastTenants = tenants;
      if (featuresId) fillFeaturesModal(tenantById(featuresId));
      if (!tenants.length) {
        body.innerHTML = '<div class="empty">No tenants yet.</div>';
        return;
      }
      body.innerHTML = tenants.map((t) => {
        const wa = t.linked_whatsapp || '—';
        const waPending = t.whatsapp_enabled !== true && !t.is_platform;
        const waAccess = waPending
          ? badge('Pending QR activation', 'warn')
          : badge('QR activated', 'ok');
        const waStatus = t.session_status === 'connected'
          ? badge('Connected', 'ok')
          : t.session_status === 'pending_activation'
            ? badge('Pending activation', 'warn')
          : badge(t.session_status || 'Disconnected', t.session_status === 'disabled' ? 'err' : 'warn');
        const key = t.api_key_type === 'BYOK' ? badge('BYOK', 'byok') : badge('Master key', 'warn');
        const modelOptions = [{ id: '', label: 'Provider default' }].concat(
          MODEL_CATALOG.filter((m) => ['deepseek', 'groq', 'gemini', 'anthropic'].includes(m.provider))
            .map((m) => ({ id: m.id, label: m.label }))
        );
        const featsOn = featureCount(t);
        const expired = t.plan_expires_at && new Date(t.plan_expires_at).getTime() < Date.now();
        const acct = !t.is_active || expired
          ? badge(expired ? 'Expired' : 'Disabled', 'err')
          : badge('Enabled', 'ok');
        const expiresVal = t.plan_expires_at ? new Date(t.plan_expires_at).toISOString().slice(0, 16) : '';
        const resetLabel = t.quota_reset_at ? new Date(t.quota_reset_at).toLocaleDateString() : '—';
        return '<article class="tenant" data-id="' + t.id + '">' +
          '<div class="tenant-grid">' +
            '<div><span class="col-label">Business</span><div class="biz">' + (t.business_name || '') + (t.is_platform ? ' · platform' : '') + '</div>' +
            '<div class="email">' + (t.phone || '') + (t.email ? '<br>' + t.email : '') + '<br>' +
            (t.business_category ? categoryLabel(t.business_category) : (t.business_type || '')) + '<br>' +
            (t.dial_code || '+91') + ' · ' + (t.timezone || 'Asia/Kolkata') + '</div>' +
            selectHtml('tenant-country', COUNTRY_OPTS, t.country || 'IN') +
            selectHtml('tenant-tz', TZ_OPTS, t.timezone || 'Asia/Kolkata') +
            '</div>' +
            '<div><span class="col-label">WhatsApp</span>' + wa + '<br>' + waAccess + '<br>' + waStatus + '</div>' +
            '<div><span class="col-label">AI</span>' + key +
            selectHtml('ai-provider', TENANT_AI_PROVIDERS, t.ai_provider || 'deepseek') +
            selectHtml('ai-model', modelOptions, t.ai_model || '') +
            '<input class="ai-key" type="password" placeholder="' +
              (t.has_custom_api_key ? 'Key on file — paste to replace' : 'Optional BYOK key') +
              '" /></div>' +
            '<div><span class="col-label">Usage</span><div class="stat"><strong>' + (t.total_tokens || 0) + '</strong> total</div>' +
            '<div class="email">Prompt ' + (t.prompt_tokens || 0) + '<br>Reply ' + (t.reply_tokens || 0) + '<br>' + (t.usage_calls || 0) + ' calls</div></div>' +
            '<div><span class="col-label">Quotas</span>' +
            '<div class="field-row"><label>Tok</label><input class="mini quota" type="number" min="0" value="' + t.token_quota + '" />' +
            '<label>Used</label><input class="mini used" type="number" min="0" value="' + t.tokens_used + '" /></div>' +
            '<div class="field-row"><label>Msg</label><input class="mini msg-quota" type="number" min="0" value="' + (t.message_quota || 0) + '" />' +
            '<label>Used</label><input class="mini msg-used" type="number" min="0" value="' + (t.messages_used || 0) + '" /></div>' +
            '<div class="email">Left ' + t.remaining + ' tok · ' + (t.messages_remaining || 0) + ' msg</div>' +
            '<div class="field-row" title="Bulk daily caps: warm (has chatted before, recommended 40–50) and cold (new numbers, recommended 10)">' +
            '<label>Warm/d</label><input class="mini bulk-warm" type="number" min="0" max="50" value="' + (t.warm_daily_limit ?? 45) + '" />' +
            '<label>Cold/d</label><input class="mini bulk-cold" type="number" min="0" max="20" value="' + (t.cold_daily_limit ?? 10) + '" /></div>' +
            '<div class="field-row" title="Bulk send window (local hours in the workspace timezone) and cool-down days before the same number can be bulk-messaged again">' +
            '<label>Window</label><input class="mini bulk-win-start" type="number" min="0" max="23" style="width:56px" value="' + (t.bulk_window_start_hour ?? 10) + '" />' +
            '<input class="mini bulk-win-end" type="number" min="1" max="24" style="width:56px" value="' + (t.bulk_window_end_hour ?? 18) + '" />' +
            '<label>Cool-down</label><input class="mini bulk-cooldown" type="number" min="0" max="365" style="width:56px" value="' + (t.bulk_cooldown_days ?? 7) + '" /></div></div>' +
            '<div><span class="col-label">Plan</span>' + acct +
            selectHtml('tenant-plan', PLAN_OPTS, t.requested_plan || 'trial') +
            '<div class="email plan-quota-hint"></div>' +
            (featsOn ? badge(featsOn + ' feature' + (featsOn === 1 ? '' : 's') + ' on', 'ok') : '') +
            '<input class="expires" type="datetime-local" value="' + expiresVal + '" style="margin-top:6px" />' +
            '<div class="email">Reset ' + resetLabel + '</div></div>' +
          '</div>' +
          '<div class="actions">' +
            '<button type="button" data-act="opendash">Open Dashboard</button>' +
            '<button type="button" data-act="features">Features' +
              (featsOn ? '<span class="feat-count">' + featsOn + '</span>' : '') + '</button>' +
            '<button type="button" data-act="save">Save</button>' +
            '<button class="secondary" type="button" data-act="renew">+30 Days Renew</button>' +
            '<button class="secondary" type="button" data-act="reset">Reset used</button>' +
            '<button class="secondary" type="button" data-act="toggle">' + (t.is_active && !expired ? 'Disable' : 'Enable') + '</button>' +
            (t.is_platform
              ? ''
              : '<button type="button" data-act="activatewa">' + (waPending ? 'Activate WhatsApp' : 'Deactivate WhatsApp') + '</button>') +
            '<button class="danger" type="button" data-act="disconnect">Disconnect WA</button>' +
            '<button class="danger" type="button" data-act="resetwa">Reset Session &amp; Re-link</button>' +
            (t.is_platform
              ? ''
              : '<button class="danger" type="button" data-act="delete">Delete tenant</button>') +
          '</div></article>';
      }).join('');

      body.querySelectorAll('button').forEach((btn) => {
        btn.onclick = () => act(btn);
      });
      body.querySelectorAll('.tenant').forEach((card) => {
        const planSel = card.querySelector('.tenant-plan');
        const msgInput = card.querySelector('.msg-quota');
        const hint = card.querySelector('.plan-quota-hint');
        if (!planSel || !msgInput) return;
        msgInput.addEventListener('input', () => { msgInput.dataset.edited = '1'; });
        planSel.addEventListener('change', () => {
          const suggested = PLAN_MSG_DEFAULTS[planSel.value];
          if (!suggested) return;
          if (msgInput.dataset.edited === '1') {
            hint.textContent = 'Suggested ' + suggested.toLocaleString() + ' msgs/mo — Msg kept as you typed.';
            return;
          }
          msgInput.value = suggested;
          hint.textContent = 'Msg set to ' + suggested.toLocaleString() + ' (plan default). Edit before Save to override.';
        });
      });
      } catch (err) {
        console.error('Failed to load tenants', err);
        body.innerHTML = '<div class="empty">Could not load tenants: ' + (err.message || err) + '</div>';
        msg.textContent = err.message || String(err);
      }
    }

    async function act(btn) {
      const card = btn.closest('.tenant');
      const id = card.dataset.id;
      const act = btn.dataset.act;
      msg.textContent = 'Saving…';
      try {
        let res;
        if (act === 'features') {
          msg.textContent = '';
          openFeatures(id);
          return;
        } else if (act === 'opendash') {
          res = await fetch('/api/admin/tenants/' + id + '/impersonate', { method: 'POST' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Could not open dashboard');
          window.location.href = data.redirect || '/dashboard';
          return;
        } else if (act === 'save') {
          res = await fetch('/api/admin/tenants/' + id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token_quota: Number(card.querySelector('.quota').value),
              tokens_used: Number(card.querySelector('.used').value),
              message_quota: Number(card.querySelector('.msg-quota').value),
              messages_used: Number(card.querySelector('.msg-used').value),
              plan_expires_at: card.querySelector('.expires').value || null,
              ai_provider: card.querySelector('.ai-provider').value,
              ai_model: card.querySelector('.ai-model').value,
              custom_api_key: card.querySelector('.ai-key').value,
              country: card.querySelector('.tenant-country') && card.querySelector('.tenant-country').value,
              timezone: card.querySelector('.tenant-tz') && card.querySelector('.tenant-tz').value,
              plan: card.querySelector('.tenant-plan') && card.querySelector('.tenant-plan').value,
              warm_daily_limit: Number(card.querySelector('.bulk-warm').value),
              cold_daily_limit: Number(card.querySelector('.bulk-cold').value),
              bulk_window_start_hour: Number(card.querySelector('.bulk-win-start').value),
              bulk_window_end_hour: Number(card.querySelector('.bulk-win-end').value),
              bulk_cooldown_days: Number(card.querySelector('.bulk-cooldown').value)
            })
          });
        } else if (act === 'renew') {
          res = await fetch('/api/admin/tenants/' + id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ renew_days: 30, is_active: true })
          });
        } else if (act === 'reset') {
          res = await fetch('/api/admin/tenants/' + id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ tokens_used: 0, messages_used: 0 })
          });
        } else if (act === 'toggle') {
          const disable = btn.textContent.includes('Disable');
          res = await fetch('/api/admin/tenants/' + id, {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ is_active: !disable })
          });
        } else if (act === 'activatewa') {
          const deactivate = btn.textContent.includes('Deactivate');
          res = await fetch('/api/admin/tenants/' + id + '/whatsapp-access', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: !deactivate })
          });
        } else if (act === 'disconnect') {
          res = await fetch('/api/admin/tenants/' + id + '/disconnect', { method: 'POST' });
        } else if (act === 'resetwa') {
          if (!confirm('Wipe this tenant’s WhatsApp keys and show a fresh QR? The phone must scan again.')) {
            msg.textContent = '';
            return;
          }
          res = await fetch('/api/admin/tenants/' + id + '/reset-whatsapp', { method: 'POST' });
        } else if (act === 'delete') {
          const name = (card.querySelector('.biz')?.textContent || 'this tenant').trim();
          if (!confirm('Delete ' + name + '? This cannot be undone. WhatsApp session, leads, and usage for this tenant will be removed.')) {
            msg.textContent = '';
            return;
          }
          res = await fetch('/api/admin/tenants/' + id, { method: 'DELETE' });
        }
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Request failed');
        msg.textContent = act === 'delete' ? 'Tenant deleted' : 'Updated';
        await loadTenants();
      } catch (err) {
        msg.textContent = err.message;
      }
    }

    async function toggleFeature(kind) {
      if (!featuresId) return;
      const t = tenantById(featuresId);
      if (!t) return;
      const flags = {
        setup: t.setup_ai_enabled,
        bulk: t.bulk_enabled,
        fetch: t.whatsapp_fetch_enabled,
        mute: t.bot_mute_enabled,
        leads: t.leads_enabled,
        reminders: t.reminders_enabled
      };
      const paths = {
        setup: '/setup-ai-access',
        bulk: '/bulk-access',
        fetch: '/whatsapp-fetch-access',
        mute: '/bot-mute-access',
        leads: '/leads-access',
        reminders: '/reminders-access'
      };
      const enabling = !flags[kind];
      const path = paths[kind];
      if (!path) return;
      msg.textContent = 'Saving…';
      try {
        const res = await fetch('/api/admin/tenants/' + featuresId + path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ enabled: enabling })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Request failed');
        msg.textContent = 'Updated';
        await loadTenants();
      } catch (err) {
        msg.textContent = err.message;
      }
    }

    document.getElementById('featSetupBtn').onclick = () => toggleFeature('setup');
    document.getElementById('featBulkBtn').onclick = () => toggleFeature('bulk');
    document.getElementById('featFetchBtn').onclick = () => toggleFeature('fetch');
    document.getElementById('featMuteBtn').onclick = () => toggleFeature('mute');
    document.getElementById('featLeadsBtn').onclick = () => toggleFeature('leads');
    document.getElementById('featRemindersBtn').onclick = () => toggleFeature('reminders');
    document.getElementById('featuresCloseBtn').onclick = closeFeatures;
    document.getElementById('featuresModal').onclick = (e) => {
      if (e.target.id === 'featuresModal') closeFeatures();
    };
    document.getElementById('reloadBtn').onclick = loadTenants;
    loadTenants();
    setInterval(loadTenants, 15000);
  </script>
</body>
</html>`;
}