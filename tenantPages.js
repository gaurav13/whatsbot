import { TENANT_AI_PROVIDERS, TENANT_KEY_PROVIDERS, MODEL_CATALOG } from './aiConfigStore.js';
import { BUSINESS_CATEGORIES, PLAN_PACKAGES, normalizePlanPackage } from './tenantCatalog.js';
import { COUNTRIES, WORKSPACE_TIMEZONES } from './countries.js';
import { SLIM_SCROLLBAR_CSS } from './uiScrollbar.js';

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const shell = (title, body) => `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${escapeHtml(title)}</title>
  <style>
    ${SLIM_SCROLLBAR_CSS}
    :root { --bg:#0f1720; --card:#17212b; --text:#e8eef4; --muted:#93a4b5; --line:#2a3b4c; --accent:#2563eb; --ok:#25d366; --danger:#ff8e9a; }
    * { box-sizing: border-box; }
    body { margin:0; font-family:"Segoe UI",system-ui,sans-serif; background:radial-gradient(circle at top,#1d3a2b 0%,transparent 42%),var(--bg); color:var(--text); min-height:100vh; }
    a { color:#8fd3ff; }
    .wrap { max-width:960px; margin:0 auto; padding:28px 16px 48px; }
    .card { background:#121b25; border:1px solid var(--line); border-radius:16px; padding:22px; margin-bottom:16px; }
    .narrow { max-width:440px; margin:8vh auto; }
    h1 { margin:0 0 8px; font-size:1.4rem; }
    .sub { color:var(--muted); margin:0 0 18px; }
    label { display:block; font-size:.85rem; color:var(--muted); margin:10px 0 6px; }
    .phone-field { display:flex; gap:8px; align-items:stretch; }
    .phone-field input { flex:1; min-width:0; }
    .dial-prefix {
      display:inline-flex; align-items:center; justify-content:center;
      min-width:58px; padding:0 10px; border:1px solid var(--line); border-radius:10px;
      background:#182433; color:#dbeafe; font-weight:700; font-variant-numeric:tabular-nums;
    }
    input, select, textarea { width:100%; border:1px solid var(--line); background:#0e1620; color:var(--text); border-radius:10px; padding:11px 12px; font:inherit; }
    textarea { min-height:120px; resize:vertical; }
    button { appearance:none; border:0; border-radius:10px; padding:10px 14px; font:inherit; font-weight:650; cursor:pointer; color:#fff; background:linear-gradient(180deg,#3b82f6,var(--accent)); }
    button.secondary { background:#243142; }
    .error { background:#3a1c24; color:var(--danger); padding:10px 12px; border-radius:10px; margin-bottom:12px; }
    .ok { color:var(--ok); }
    .row { display:flex; gap:10px; flex-wrap:wrap; margin-top:12px; }
    .nav { display:flex; gap:14px; flex-wrap:wrap; margin-bottom:16px; }
    .summary-bar { display:flex; justify-content:space-between; gap:16px; flex-wrap:wrap; align-items:flex-start; margin-bottom:4px; }
    .summary-bar h1 { margin:0 0 4px; }
    .summary-bar .sub { margin:0; }
    .tabs { display:flex; gap:6px; flex-wrap:wrap; margin:14px 0 18px; padding:5px; background:#121b25; border:1px solid var(--line); border-radius:14px; }
    .tabs button { background:#182433; color:var(--muted); box-shadow:none; padding:9px 14px; }
    .tabs button.active { background:linear-gradient(180deg,#3b82f6,var(--accent)); color:#fff; }
    .tab-panel[hidden] { display:none !important; }
    .qr { width:280px; height:280px; background:#0e1620; border-radius:12px; display:grid; place-items:center; overflow:hidden; }
    .qr img { width:100%; height:100%; object-fit:contain; }
    .meta { color:var(--muted); font-size:.9rem; }
    .banner { padding:12px 14px; border-radius:12px; margin:0 0 12px; font-size:.95rem; line-height:1.45; }
    .banner.warn { background:#3a3018; color:#fbbf24; }
    .banner.ok { background:#163226; color:#86efac; }
    .banner.admin { background:#1e3a5f; color:#dbeafe; display:flex; gap:12px; align-items:center; justify-content:space-between; flex-wrap:wrap; }
    .pill { display:inline-block; margin-left:8px; padding:3px 10px; border-radius:999px; font-size:.75rem; font-weight:700; vertical-align:middle; }
    .pill.warn { background:#3a3018; color:#fbbf24; }
    .pill.ok { background:#163226; color:#86efac; }
    table { width:100%; border-collapse:collapse; font-size:.9rem; }
    th, td { text-align:left; padding:8px 6px; border-bottom:1px solid var(--line); vertical-align:top; }
    th { color:var(--muted); font-weight:600; }
    .table-wrap { overflow-x:auto; max-height:420px; overflow-y:auto; }
    .phone { background:#075e54; border-radius:22px; padding:12px 10px 16px; margin-top:10px; }
    .phone-bar { color:#d1fae5; font-size:.82rem; font-weight:650; padding:6px 10px 12px; display:flex; justify-content:space-between; }
    .chat { background:#0b141a; border-radius:14px; padding:12px; min-height:220px; max-height:340px; overflow:auto; }
    .bubble { max-width:92%; margin:8px 0; padding:8px 11px; border-radius:12px; font-size:.9rem; line-height:1.4; white-space:pre-wrap; }
    .bubble.user { margin-left:auto; background:#005c4b; color:#e7fff6; border-bottom-right-radius:4px; }
    .bubble.ai { background:#1f2c34; color:#eef6fb; border-bottom-left-radius:4px; }
    .chips { display:flex; flex-wrap:wrap; gap:8px; margin-top:10px; }
    .chip { border:1px solid var(--line); background:#182433; color:var(--text); border-radius:999px; padding:7px 12px; font-size:.85rem; cursor:pointer; }
    .qr-row { display:grid; grid-template-columns: 1fr 1fr; gap:10px; }
    @media (max-width:720px) { .qr-row { grid-template-columns: 1fr; } }
    .toggle { display:flex; align-items:center; gap:10px; color:var(--text); font-weight:650; margin:8px 0 14px; }
    .toggle input { width:auto; }
    .opt-card { border:1px solid var(--line); border-radius:12px; padding:12px; margin-bottom:10px; background:#0e1620; min-width:0; max-width:100%; }
    .opt-card h3 { margin:0 0 8px; font-size:.95rem; color:#9fd4ff; }
    .pick-list { max-height:180px; overflow-x:hidden; overflow-y:auto; border:1px solid var(--line); border-radius:12px; padding:8px 10px; background:#0e1620; min-width:0; max-width:100%; }
    #bulkContactsList { min-width:0; max-width:100%; overflow-x:hidden; }
    #muteWaNumbersList { max-height:150px; }
    .bulk-grid { display:grid; grid-template-columns: minmax(0, 1.15fr) minmax(0, .85fr); gap:12px; align-items:start; margin-bottom:12px; max-width:100%; min-width:0; }
    @media (max-width:720px) { .bulk-grid { grid-template-columns: minmax(0, 1fr); } }
    .subtabs { display:flex; flex-wrap:wrap; gap:6px; margin:0 0 10px; }
    .subtabs button { background:#182433; color:var(--muted); box-shadow:none; padding:7px 11px; font-size:.82rem; }
    .subtabs button.active { background:var(--accent); color:#fff; }
    .src-panel { min-width:0; max-width:100%; }
    .src-panel[hidden] { display:none !important; }
    #bulkSelectedList { max-height:240px; overflow-x:hidden; overflow-y:auto; min-width:0; max-width:100%; }
    .pick-item { display:flex; gap:10px; align-items:flex-start; padding:8px 2px; border-bottom:1px solid #223344; font-size:.9rem; min-width:0; max-width:100%; }
    .pick-item:last-child { border-bottom:0; }
    .pick-item input { width:auto; flex:0 0 auto; margin-top:3px; }
    .pick-item > span { flex:1 1 auto; min-width:0; max-width:100%; overflow-wrap:anywhere; word-break:break-word; }
    .pick-item strong, .pick-item .sub { display:block; min-width:0; max-width:100%; overflow-wrap:anywhere; word-break:break-word; }
    .pick-item .sub { margin:2px 0 0; font-size:.8rem; }
    .sel-item { display:flex; justify-content:space-between; gap:10px; align-items:center; padding:8px 0; border-bottom:1px solid var(--line); font-size:.92rem; }
    .sel-item button { padding:6px 10px; font-size:.8rem; background:#3a2430; }
    .bulk-stats { display:flex; flex-wrap:wrap; gap:10px; margin:10px 0; }
    .bulk-stat { background:#0e1620; border:1px solid var(--line); border-radius:10px; padding:8px 12px; min-width:90px; }
    .bulk-stat strong { display:block; font-size:1.1rem; }
    .log-list { max-height:220px; overflow:auto; border:1px solid var(--line); border-radius:12px; padding:8px 10px; background:#0e1620; font-size:.85rem; }
    .log-ok { color:var(--ok); }
    .log-err { color:var(--danger); }
    details.hist { border:1px solid var(--line); border-radius:12px; padding:10px 12px; margin:8px 0; background:#0e1620; }
    details.hist summary { cursor:pointer; font-weight:650; }
    .rem-stats { display:flex; flex-wrap:wrap; gap:10px; margin:0 0 14px; }
    .rem-stat { flex:1 1 140px; min-width:0; max-width:100%; }
    .rem-actions { display:flex; flex-wrap:wrap; gap:6px; }
    .rem-actions button { padding:6px 9px; font-size:.75rem; }
    .pill.partial { background:#1e3a5f; color:#93c5fd; }
    .pill.idle { background:#243142; color:var(--muted); }
    .modal { position:fixed; inset:0; background:rgba(4,10,18,.72); display:grid; place-items:center; padding:16px; z-index:40; }
    .modal[hidden] { display:none !important; }
    .modal-card { width:min(560px,100%); max-height:90vh; overflow-x:hidden; overflow-y:auto; background:#121b25; border:1px solid var(--line); border-radius:16px; padding:18px; min-width:0; }
    .modal-card h2 { margin:0 0 8px; font-size:1.08rem; }
    #remTableWrap { min-width:0; max-width:100%; }
    #remTable td, #remTable th { overflow-wrap:anywhere; word-break:break-word; }
    #remPreview { white-space:pre-wrap; min-height:0; overflow-wrap:anywhere; word-break:break-word; }
    .rem-due-row { display:flex; gap:8px; align-items:center; min-width:0; max-width:100%; }
    .rem-due-row input[type=date] { flex:1 1 auto; min-width:0; max-width:100%; }
    .rem-due-row button { flex:0 0 auto; }
    #panel-setup { min-width:0; max-width:100%; overflow-x:hidden; }
    .ai-key-grid { display:grid; gap:10px; min-width:0; max-width:100%; margin:10px 0 4px; }
    .ai-key-row { min-width:0; max-width:100%; }
    .ai-key-head { display:flex; align-items:center; justify-content:space-between; gap:8px; min-width:0; max-width:100%; margin:0 0 8px; }
    .ai-key-head h3 { margin:0; min-width:0; flex:1 1 auto; overflow-wrap:anywhere; word-break:break-word; }
    .ai-key-help { flex:0 0 auto; width:22px; height:22px; display:inline-grid; place-items:center; border-radius:999px; border:1px solid var(--line); color:#9fd4ff; text-decoration:none; font-size:.78rem; font-weight:800; line-height:1; background:#182433; }
    .ai-key-help:hover, .ai-key-help:focus { border-color:#9fd4ff; color:#dbeafe; outline:none; }
    .ai-key-row .row { margin-top:8px; }
    .ai-key-row input { min-width:0; max-width:100%; }
    .ai-active { min-width:0; overflow-wrap:anywhere; word-break:break-word; }
    #remWaPickWrap { min-width:0; max-width:100%; margin:8px 0 4px; }
    #remWaList { max-height:140px; overflow-x:hidden; overflow-y:auto; min-width:0; max-width:100%; }
    .rem-wa-item { width:100%; text-align:left; background:#182433; padding:8px 10px; font-size:.85rem; font-weight:500; margin:0 0 6px; max-width:100%; overflow-wrap:anywhere; word-break:break-word; }
    .rem-wa-item .sub { margin:2px 0 0; }
  </style>
</head>
<body>${body}</body>
</html>`;

export function tenantLoginPage(errorMessage = '') {
  const error = errorMessage ? `<div class="error">${escapeHtml(errorMessage)}</div>` : '';
  return shell(
    'Client Login — WBOT',
    `<div class="wrap narrow"><div class="card">
      <h1>Client login</h1>
      <p class="sub">Sign in to connect WhatsApp and manage your AI keys.</p>
      ${error}
      <form method="post" action="/login">
        <label>Phone or email</label>
        <input name="login" required placeholder="Phone number or email" autocomplete="username" />
        <label>Password</label><input name="password" type="password" required />
        <div class="row"><button type="submit">Sign in</button></div>
      </form>
      <p class="meta" style="margin-top:14px">New to wbot? <a href="/register"><strong>Sign up / Create account</strong></a></p>
      <p class="meta" style="margin-top:6px"><a href="/">← Home</a> · Platform operator? <a href="/operator">Operator login</a></p>
    </div></div>`
  );
}

export function tenantRegisterPage(errorMessage = '', selectedPlan = 'trial') {
  const error = errorMessage ? `<div class="error">${escapeHtml(errorMessage)}</div>` : '';
  const initialPlan = normalizePlanPackage(selectedPlan);
  const initialPlanMeta = PLAN_PACKAGES.find((p) => p.id === initialPlan) || PLAN_PACKAGES[0];
  return shell(
    'Register — WBOT',
    `<div class="wrap narrow"><div class="card">
      <h1>Create your workspace</h1>
      <p class="sub">Each business gets an isolated workspace. You can sign in and set up your bot immediately; WhatsApp QR linking stays pending until an administrator activates it.</p>
      ${error}
      <form method="post" action="/register">
        <label>Business name</label>
        <input name="business_name" required placeholder="Vilasa Homes" />
        <label>Country</label>
        <select name="country" id="regCountry" required>
          ${COUNTRIES.map(
            (c) =>
              `<option value="${escapeHtml(c.code)}" data-dial="${escapeHtml(c.dial)}" data-tz="${escapeHtml(c.timezone)}"${
                c.code === 'IN' ? ' selected' : ''
              }>${escapeHtml(c.name)} (${escapeHtml(c.dial)})</option>`
          ).join('')}
        </select>
        <input type="hidden" name="timezone" id="regTimezone" value="Asia/Kolkata" />
        <label>Phone number</label>
        <div class="phone-field">
          <span class="dial-prefix" id="regDial">+91</span>
          <input name="phone" id="regPhone" type="tel" required placeholder="9876543210" inputmode="tel" autocomplete="tel" />
        </div>
        <p class="meta" id="regPhoneHint">Use your local number. We will store it as +91 … Include the country code if the number is not from this country.</p>
        <label>Email (optional)</label>
        <input name="email" type="email" placeholder="you@business.com" />
        <label>Password</label>
        <input name="password" type="password" minlength="8" required />
        <label>Business category</label>
        <select name="business_category" required>
          ${BUSINESS_CATEGORIES.map(
            (c) =>
              `<option value="${escapeHtml(c.id)}"${c.id === 'general' ? ' selected' : ''}>${escapeHtml(c.label)}</option>`
          ).join('')}
        </select>
        <label>Plan / Package</label>
        <select name="plan" id="regPlan" required>
          ${PLAN_PACKAGES.map(
            (p) =>
              `<option value="${escapeHtml(p.id)}" data-summary="${escapeHtml(p.summary)}"${
                p.id === initialPlan ? ' selected' : ''
              }>${escapeHtml(p.label)}</option>`
          ).join('')}
        </select>
        <p class="meta" id="regPlanHint">${escapeHtml(initialPlanMeta.summary)}</p>
        <div class="row"><button type="submit">Create account</button></div>
      </form>
      <p class="meta" style="margin-top:14px">Already have an account? <a href="/login"><strong>Login</strong></a> · <a href="/">← Home</a></p>
    </div></div>
    <script>
      (function () {
        var sel = document.getElementById('regCountry');
        var dial = document.getElementById('regDial');
        var tz = document.getElementById('regTimezone');
        var hint = document.getElementById('regPhoneHint');
        var phone = document.getElementById('regPhone');
        function sync() {
          var opt = sel.options[sel.selectedIndex];
          var code = opt.getAttribute('data-dial') || '+91';
          dial.textContent = code;
          tz.value = opt.getAttribute('data-tz') || 'Asia/Kolkata';
          hint.textContent = 'Use your local number. We will store it as ' + code +
            ' … Include a full international number if it is not from ' + opt.textContent.split(' (')[0] + '.';
          phone.placeholder = code === '+61' ? '412345678' : code === '+81' ? '9012345678' : '9876543210';
        }
        sel.onchange = sync;
        sync();

        var planSel = document.getElementById('regPlan');
        var planHint = document.getElementById('regPlanHint');
        function syncPlan() {
          var opt = planSel.options[planSel.selectedIndex];
          if (opt && planHint) planHint.textContent = opt.getAttribute('data-summary') || '';
        }
        try {
          var qPlan = (new URLSearchParams(window.location.search).get('plan') || '').trim().toLowerCase();
          if (qPlan === 'starter') qPlan = 'trial';
          if (qPlan === 'trial' || qPlan === 'growth' || qPlan === 'business') {
            planSel.value = qPlan;
          }
        } catch (e) {}
        planSel.onchange = syncPlan;
        syncPlan();
      })();
    </script>`
  );
}

export function tenantDashboardPage() {
  return shell(
    'Dashboard — WBOT',
    `<div class="wrap">
      <div class="nav"><a href="/dashboard">Dashboard</a><a href="/logout" id="logoutLink">Logout</a></div>
      <div class="banner admin" id="adminViewBanner" hidden>
        <span id="adminViewText">Viewing as a client</span>
        <a href="/admin/exit-dashboard"><button type="button">Back to Admin</button></a>
      </div>
      <div class="summary-bar">
        <div>
          <h1><span id="biz">Your workspace</span> <span class="pill warn" id="waAccessPill">Checking…</span></h1>
          <p class="sub" id="meta">Loading…</p>
        </div>
        <p class="meta" id="summaryQuota" style="margin:6px 0 0;max-width:420px;text-align:right"></p>
      </div>
      <nav class="tabs" id="dashTabs">
        <button type="button" data-tab="whatsapp" id="tabWhatsapp" class="active">WhatsApp</button>
        <button type="button" data-tab="setup" id="tabSetup" hidden>Setup / AI</button>
        <button type="button" data-tab="bulk" id="tabBulk" hidden>Bulk Messaging</button>
        <button type="button" data-tab="mute" id="tabMute" hidden>Bot Off Numbers</button>
        <button type="button" data-tab="reminders" id="tabReminders" hidden>Reminders &amp; Udhaar</button>
        <button type="button" data-tab="leads" id="tabLeads" hidden>Leads &amp; Logs</button>
      </nav>

      <div class="tab-panel" id="panel-setup" hidden>
      <div class="card">
        <h2 style="margin:0 0 10px;font-size:1.05rem">Business &amp; API keys</h2>
        <label>Business name</label><input id="businessName" />
        <label>Country</label>
        <select id="workspaceCountry">
          ${COUNTRIES.map(
            (c) => `<option value="${escapeHtml(c.code)}">${escapeHtml(c.name)} (${escapeHtml(c.dial)})</option>`
          ).join('')}
        </select>
        <label>Timezone</label>
        <select id="workspaceTimezone">
          ${WORKSPACE_TIMEZONES.map((tz) => `<option value="${escapeHtml(tz)}">${escapeHtml(tz)}</option>`).join('')}
        </select>
        <p class="meta" id="workspaceDialHint">Phone numbers use this country’s dial code unless you type a full international number.</p>
        <label>Phone number</label><input id="phone" type="tel" required />
        <label>Email (optional)</label><input id="email" type="email" />
        <label>Business category</label>
        <select id="businessCategory">
          ${BUSINESS_CATEGORIES.map(
            (c) => `<option value="${escapeHtml(c.id)}">${escapeHtml(c.label)}</option>`
          ).join('')}
        </select>
        <div class="banner ok ai-active" id="aiActiveBanner">Checking which AI is active…</div>
        <label>Default provider</label>
        <select id="aiProvider">
          ${TENANT_AI_PROVIDERS.map((p) => `<option value="${p.id}">${escapeHtml(p.label)}</option>`).join('')}
        </select>
        <p class="meta">WhatsApp replies use this provider first. If that key fails or hits a limit, other saved keys are tried automatically.</p>
        <label>AI model</label>
        <select id="aiModel">
          <option value="">Provider default</option>
        </select>
        <p class="meta" id="aiModelHint"></p>
        <h3 style="margin:16px 0 6px;font-size:.95rem;color:#9fd4ff">Provider keys (optional BYOK)</h3>
        <p class="meta">Save a key per provider. Clearing one slot does not remove the others. Leave a field as dots to keep the saved key.</p>
        <div class="ai-key-grid" id="aiKeyGrid">
          ${TENANT_KEY_PROVIDERS.map((p) => {
            const help = p.keyUrl
              ? `<a class="ai-key-help" href="${escapeHtml(p.keyUrl)}" target="_blank" rel="noopener noreferrer" title="Get API key" aria-label="Get ${escapeHtml(p.label)} API key">?</a>`
              : '';
            return `<div class="opt-card ai-key-row" data-provider="${escapeHtml(p.id)}">
            <div class="ai-key-head"><h3>${escapeHtml(p.label)}</h3>${help}</div>
            <p class="meta" id="keyStatus-${escapeHtml(p.id)}">No tenant key</p>
            <input id="keyInput-${escapeHtml(p.id)}" type="password" autocomplete="off" placeholder="Paste ${escapeHtml(p.label)} API key" />
            <div class="row">
              <button type="button" class="secondary ai-key-clear" data-provider="${escapeHtml(p.id)}">Clear this key</button>
            </div>
          </div>`;
          }).join('')}
        </div>
        <p class="meta" id="keyMeta"></p>
        <p class="meta" id="quotaMeta"></p>
        <label>Owner alert WhatsApp number</label>
        <input id="alertPhone" placeholder="e.g. 9876543210 — new leads are sent here instantly" />
        <p class="meta">If blank, alerts go to the WhatsApp account linked in step 3.</p>
        <div class="row"><button id="saveBtn" type="button">Save settings</button></div>
        <p class="meta" id="saveStatus"></p>
      </div>

      <div class="card">
        <h2 style="margin:0 0 10px;font-size:1.05rem">Knowledge base &amp; business profile</h2>
        <p class="meta">The bot answers using this description and FAQ (or an uploaded PDF / Word / text file) instead of a global template.</p>
        <label>Business description / custom instructions</label>
        <textarea id="businessDescription" placeholder="Who you are, what you sell, tone of voice, what the bot should never do…"></textarea>
        <label>FAQ &amp; business details</label>
        <textarea id="knowledgeText" placeholder="Paste FAQs, pricing notes, hours, locations…"></textarea>
        <label>Upload knowledge file (.pdf, .docx, .txt)</label>
        <input id="knowledgeFile" type="file" accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" />
        <p class="meta" id="knowledgeFileMeta"></p>
        <div class="row"><button id="saveKbBtn" type="button">Save knowledge base</button></div>
        <p class="meta" id="kbStatus"></p>
      </div>

      <div class="card">
        <h2 style="margin:0 0 10px;font-size:1.05rem">Services menu</h2>
        <p class="meta">When someone says <strong>Hi</strong>, WhatsApp sends your welcome plus a numbered list of services. They reply <strong>1, 2, 3…</strong> (or a keyword) to get that service’s details. Add as many services as you need.</p>
        <label class="toggle"><input id="qrEnabled" type="checkbox" /> Show the services list after the welcome message</label>
        <div class="row">
          <button id="qrLoadPresetBtn" class="secondary" type="button">Use template for my category</button>
        </div>
        <p class="meta" id="qrPresetHint"></p>
        <div id="qrButtons"></div>
        <div class="row">
          <button id="qrAddBtn" class="secondary" type="button">+ Add Service</button>
        </div>
        <label>Short hint under the list (optional)</label>
        <input id="qrWelcomeExtra" placeholder="Optional extra line under the service list" />
        <div class="row">
          <button id="qrSaveBtn" type="button">Save services</button>
        </div>
        <p class="meta" id="qrStatus"></p>
      </div>

      <div class="card">
        <h2 style="margin:0 0 10px;font-size:1.05rem">Preview customer replies</h2>
        <p class="meta" id="previewHint">See the same style of WhatsApp message your customers will get — welcome first, then try a question.</p>
        <div class="phone">
          <div class="phone-bar"><span id="previewPhoneName">Your WhatsApp assistant</span><span>preview</span></div>
          <div class="chat" id="previewLog"></div>
        </div>
        <div class="chips" id="previewChips"></div>
        <label for="previewQuestion">Try a customer question</label>
        <textarea id="previewQuestion" placeholder="e.g. tell me about your location" style="min-height:70px"></textarea>
        <div class="row">
          <button id="previewAskBtn" type="button">Ask demo AI</button>
          <button id="previewClearBtn" class="secondary" type="button">Clear chat</button>
        </div>
        <p class="meta" id="previewStatus"></p>
      </div>
      </div>

      <div class="tab-panel" id="panel-whatsapp">
      <div class="card">
        <h2 style="margin:0 0 10px;font-size:1.05rem">Link WhatsApp</h2>
        <div class="banner warn" id="waPendingBanner" hidden>Your WhatsApp QR / connection is pending admin activation. You can use the dashboard, but scanning a QR is blocked until an administrator activates this workspace.</div>
        <p class="meta" id="waStatus">Checking connection…</p>
        <div class="qr" id="qrBox">QR appears here after you start a session</div>
        <div class="row" id="waActions">
          <button id="startBtn" type="button">Start / refresh QR</button>
          <button id="logoutWaBtn" class="secondary" type="button">Reset session &amp; new QR</button>
        </div>
      </div>
      </div>

      <div class="tab-panel" id="panel-bulk" hidden>
      <div class="card" id="bulkCard">
        <h2 style="margin:0 0 10px;font-size:1.05rem">Bulk Messaging</h2>
        <p class="meta">Pick recipients, write a message, and the campaign sends itself over the following days: people who have chatted with you first, new numbers last, within daily limits and your send window. Up to <span id="bulkMaxLabel">1,000</span> recipients per campaign.</p>

        <div class="bulk-grid">
        <div class="opt-card">
          <h3>Add recipients</h3>
          <div class="subtabs" id="bulkSrcTabs">
            <button type="button" data-src="saved" class="active">Saved chats</button>
            <button type="button" data-src="wa" id="bulkSrcWaTab" hidden>WhatsApp numbers</button>
            <button type="button" data-src="csv">CSV</button>
            <button type="button" data-src="paste">Paste</button>
          </div>
          <div class="src-panel" id="bulkSrc-saved">
            <p class="meta" id="bulkContactsMeta">Loading saved numbers…</p>
            <div class="row" style="margin-top:0">
              <button id="bulkSelectAllBtn" class="secondary" type="button">Select all</button>
              <button id="bulkClearSavedBtn" class="secondary" type="button">Clear</button>
              <button id="bulkRefreshContactsBtn" class="secondary" type="button">Refresh</button>
            </div>
            <div class="pick-list" id="bulkContactsList" style="margin-top:10px"></div>
          </div>
          <div class="src-panel" id="bulkWaNumbersCard" hidden>
            <p class="meta" id="bulkWaNumbersMeta">Loading numbers from WhatsApp…</p>
            <input id="bulkWaFilter" placeholder="Search name or phone" style="margin:8px 0" />
            <div class="pick-list" id="bulkWaNumbersList"></div>
          </div>
          <div class="src-panel" id="bulkSrc-csv" hidden>
            <p class="meta">Use a <code>phone</code> column (optional <code>name</code>). Extra columns are ignored.</p>
            <p class="meta">Always include <code>+</code> and the country code (e.g. <code>+919876543210</code>, <code>+819012345678</code>). In Excel, format the phone column as <strong>Text</strong> so numbers don't turn into <code>9.19E+11</code>.</p>
            <div class="row" style="margin-top:0">
              <button id="bulkSampleCsvBtn" class="secondary" type="button">Download Sample CSV</button>
            </div>
            <input id="bulkCsvFile" type="file" accept=".csv,text/csv" />
            <p class="meta" id="bulkCsvStatus"></p>
          </div>
          <div class="src-panel" id="bulkSrc-paste" hidden>
            <textarea id="bulkPaste" placeholder="+919876543210, +6581234567&#10;one number per line or comma-separated" style="min-height:80px"></textarea>
            <div class="row">
              <button id="bulkPasteBtn" class="secondary" type="button">Add pasted numbers</button>
            </div>
            <p class="meta" id="bulkPasteStatus"></p>
          </div>
        </div>

        <div class="opt-card">
          <h3>Selected recipients <span class="pill ok" id="bulkSelectedCount">0</span></h3>
          <p class="meta" id="bulkSelectedEmpty">No numbers selected yet.</p>
          <div id="bulkSelectedList"></div>
        </div>
        </div>

        <div class="opt-card" id="bulkPlanCard" hidden>
          <h3>Campaign plan</h3>
          <div class="bulk-stats">
            <div class="bulk-stat">Warm <strong id="bulkPlanWarm">0</strong></div>
            <div class="bulk-stat">Cold <strong id="bulkPlanCold">0</strong></div>
            <div class="bulk-stat">Skipped <strong id="bulkPlanSkipped">0</strong></div>
            <div class="bulk-stat">Est. days <strong id="bulkPlanDays">—</strong></div>
          </div>
          <p class="meta" id="bulkPlanDetail"></p>
          <p class="meta" id="bulkPlanToday"></p>
          <p class="meta" id="bulkPlanQuota" style="color:#f5c542" hidden></p>
          <p class="meta" style="margin-top:8px">⚠️ Messages go out through your linked WhatsApp (QR / linked device). Bulk sending this way always carries a risk of the number being restricted or banned. For heavy outreach to new contacts, use the official WhatsApp Business API.</p>
        </div>

        <div class="opt-card">
          <h3>Message</h3>
          <p class="meta">Use <code>{name}</code> to insert the contact name. If a number has no name, that placeholder is removed cleanly.</p>
          <textarea id="bulkMessage" placeholder="Hi {name}, this is a quick update from our team." style="min-height:90px"></textarea>
          <div class="row">
            <button id="bulkSendBtn" type="button">Send Bulk Messages</button>
            <button id="bulkResumeBtn" class="secondary" type="button" hidden>Resume Now</button>
            <button id="bulkStopBtn" class="secondary" type="button" hidden>Stop Campaign</button>
          </div>
          <p class="meta" id="bulkSendHint">Warm contacts (people who chatted with you) go first, then new (cold) numbers, within daily limits and your send window. Each send waits 5–12 seconds, with a 45–60 second pause after every 15 messages. The campaign continues by itself day after day, including after server restarts.</p>
          <p class="meta" id="bulkSendStatus"></p>
          <div class="bulk-stats" id="bulkStats" hidden>
            <div class="bulk-stat">Total <strong id="bulkStatTotal">0</strong></div>
            <div class="bulk-stat">Sent <strong id="bulkStatSent">0</strong></div>
            <div class="bulk-stat">Failed <strong id="bulkStatFailed">0</strong></div>
            <div class="bulk-stat">Skipped <strong id="bulkStatSkipped">0</strong></div>
            <div class="bulk-stat">Remaining <strong id="bulkStatRemain">0</strong></div>
          </div>
          <p class="meta" id="bulkStatBuckets" hidden></p>
          <div class="log-list" id="bulkResultLog" hidden></div>
        </div>

        <div class="opt-card">
          <h3>Campaign history</h3>
          <p class="meta" id="bulkHistoryMeta">Past campaigns are saved even if you refresh or restart the server.</p>
          <div id="bulkHistoryList"></div>
        </div>
      </div>
      </div>

      <div class="tab-panel" id="panel-mute" hidden>
      <div class="card">
        <h2 style="margin:0 0 10px;font-size:1.05rem">Bot Off Numbers</h2>
        <p class="meta">Selected numbers will <strong>not</strong> receive automated bot replies. Incoming chats from these numbers stay silent from the AI — you can still message them yourself or include them in Bulk Messaging.</p>
        <p class="meta" id="muteStatus"></p>
        <div class="bulk-grid">
          <div>
            <div class="opt-card">
              <h3>Turn the bot off for a number</h3>
              <label>Paste numbers (one per line, or comma-separated)</label>
              <textarea id="mutePaste" placeholder="9876543210&#10;919876543210" style="min-height:88px"></textarea>
              <div class="row">
                <button id="muteAddPasteBtn" type="button">Add pasted numbers</button>
              </div>
              <label>Pick from known chats and leads</label>
              <div class="pick-list" id="muteSuggestList"><p class="meta">Loading…</p></div>
              <div class="row">
                <button id="muteAddSelectedBtn" class="secondary" type="button">Add checked numbers</button>
              </div>
            </div>
            <div class="opt-card" id="muteWaNumbersCard">
              <h3>Pick from WhatsApp</h3>
              <p class="meta">Contacts and chats from the linked WhatsApp account. Groups and broadcasts are excluded.</p>
              <p class="meta" id="muteWaNumbersMeta">Loading WhatsApp contacts…</p>
              <input id="muteWaFilter" placeholder="Search name or phone" style="margin:8px 0" />
              <div class="pick-list" id="muteWaNumbersList"></div>
              <div class="row">
                <button id="muteAddWaBtn" class="secondary" type="button">Add checked WhatsApp contacts</button>
                <button id="muteRefreshWaBtn" class="secondary" type="button">Refresh</button>
              </div>
            </div>
          </div>
          <div>
            <div class="opt-card">
              <h3>Bot is currently off for</h3>
              <p class="meta" id="muteCount">0 numbers</p>
              <div id="muteList"></div>
            </div>
          </div>
        </div>
      </div>
      </div>

      <div class="tab-panel" id="panel-reminders" hidden>
      <div class="card">
        <h2 style="margin:0 0 10px;font-size:1.05rem">Reminders &amp; Udhaar</h2>
        <p class="meta">Track monthly dues and running balances. Marking a cycle <strong>Paid</strong> stops reminders for that due immediately.</p>
        <div class="banner warn" id="remOfflineBanner" hidden>WhatsApp is disconnected. Reminders are waiting and will send after you link WhatsApp.</div>
        <div class="rem-stats">
          <div class="bulk-stat rem-stat">Accounts <strong id="remStatAccounts">0</strong></div>
          <div class="bulk-stat rem-stat">Pending / partial <strong id="remStatOpen">0</strong></div>
          <div class="bulk-stat rem-stat">Remaining due <strong id="remStatRemaining">₹0</strong></div>
          <div class="bulk-stat rem-stat">Waiting to send <strong id="remStatDue">0</strong></div>
        </div>
        <div class="row" style="margin-top:0">
          <button id="remAddBtn" type="button">Add account</button>
          <button id="remRefreshBtn" class="secondary" type="button">Refresh</button>
        </div>
        <p class="meta" id="remStatus"></p>
        <div class="table-wrap" id="remTableWrap" style="margin-top:12px">
          <table id="remTable">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Type</th>
                <th>Remaining</th>
                <th>Status</th>
                <th>Next reminder</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody id="remBody">
              <tr><td colspan="6" class="meta">Loading…</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      </div>
      <div class="modal" id="remModal" hidden>
        <div class="modal-card">
          <h2 id="remModalTitle">Add reminder account</h2>
          <p class="meta" id="remModalStatus"></p>
          <label>Customer name</label>
          <input id="remName" placeholder="Ravi Kumar" />
          <label>WhatsApp number</label>
          <input id="remPhone" type="tel" placeholder="9876543210" />
          <div class="opt-card" id="remWaPickWrap" hidden>
            <h3>Pick from WhatsApp</h3>
            <p class="meta" id="remWaMeta">Search a saved contact or chat, then check the number below before saving.</p>
            <input id="remWaFilter" placeholder="Search name or phone" />
            <div class="pick-list" id="remWaList"></div>
          </div>
          <label>Type</label>
          <select id="remType">
            <option value="recurring">Recurring monthly</option>
            <option value="udhaar">Udhaar / running balance</option>
          </select>
          <label id="remAmountLabel">Monthly installment (₹)</label>
          <input id="remAmount" type="number" min="0.01" step="0.01" placeholder="2000" />
          <div id="remDayWrap">
            <label>Remind on this day of each month (1–31)</label>
            <input id="remDay" type="number" min="1" max="31" value="8" />
          </div>
          <div id="remIntervalWrap" hidden>
            <label>Remind every N days while unpaid</label>
            <input id="remInterval" type="number" min="1" max="90" value="3" />
          </div>
          <label>Due date (optional)</label>
          <div class="rem-due-row">
            <input id="remDueDate" type="date" />
            <button id="remDueClear" class="secondary" type="button">Clear</button>
          </div>
          <p class="meta">Used in {due_date} in the message. Leave blank to keep the usual computed due date.</p>
          <label>Message template</label>
          <textarea id="remTemplate" style="min-height:88px">Hi {name}, this is a reminder that ₹{remaining} is pending (due {due_date}). Please pay at your earliest convenience.</textarea>
          <p class="meta">Placeholders: {name} {amount} {remaining} {due_date} {period}</p>
          <div class="opt-card" style="margin-top:8px">
            <h3>Preview</h3>
            <p class="meta" id="remPreview"></p>
          </div>
          <label>Max reminders per cycle</label>
          <input id="remMax" type="number" min="0" max="60" value="8" />
          <label class="toggle"><input id="remSkipMuted" type="checkbox" checked /> Skip numbers on Bot Off list</label>
          <div class="row">
            <button id="remSaveBtn" type="button">Save account</button>
            <button id="remModalClose" class="secondary" type="button">Cancel</button>
          </div>
        </div>
      </div>
      <div class="modal" id="remPayModal" hidden>
        <div class="modal-card">
          <h2 id="remPayTitle">Record payment</h2>
          <p class="meta" id="remPayHint"></p>
          <label>Amount (₹)</label>
          <input id="remPayAmount" type="number" min="0.01" step="0.01" />
          <label>Method (optional)</label>
          <input id="remPayMethod" placeholder="UPI, cash, bank…" />
          <label>Note (optional)</label>
          <input id="remPayNote" placeholder="Short note" />
          <p class="meta" id="remPayStatus"></p>
          <div class="row">
            <button id="remPaySave" type="button">Save</button>
            <button id="remPayClose" class="secondary" type="button">Cancel</button>
          </div>
        </div>
      </div>
      <div class="modal" id="remHistModal" hidden>
        <div class="modal-card">
          <h2 id="remHistTitle">History</h2>
          <p class="meta" id="remHistMeta"></p>
          <div id="remHistBody"></div>
          <div class="row">
            <button id="remHistClose" class="secondary" type="button">Close</button>
          </div>
        </div>
      </div>

      <div class="tab-panel" id="panel-leads" hidden>
      <div class="card">
        <h2 style="margin:0 0 10px;font-size:1.05rem">Leads</h2>
        <p class="meta">Captured when a visitor finishes a booking flow or shares a name and phone number.</p>
        <div class="row">
          <button id="refreshLeadsBtn" class="secondary" type="button">Refresh</button>
          <a class="meta" id="exportLeadsLink" href="/api/tenant/leads/export" style="align-self:center">Download CSV</a>
        </div>
        <div class="table-wrap" style="margin-top:12px">
          <table>
            <thead>
              <tr>
                <th>When</th>
                <th>Name</th>
                <th>Phone</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody id="leadsBody">
              <tr><td colspan="4" class="meta">Loading…</td></tr>
            </tbody>
          </table>
        </div>
      </div>
      </div>
    </div>
    <script>
      let currentDashTab = 'whatsapp';
      function fallbackDashTab() {
        return 'whatsapp';
      }
      function showDashTab(id) {
        const allowed = ['setup', 'whatsapp', 'bulk', 'mute', 'reminders', 'leads'];
        let tab = allowed.includes(id) ? id : fallbackDashTab();
        if (tab === 'setup' && document.getElementById('tabSetup')?.hidden) tab = fallbackDashTab();
        if (tab === 'bulk' && document.getElementById('tabBulk')?.hidden) tab = fallbackDashTab();
        if (tab === 'mute' && document.getElementById('tabMute')?.hidden) tab = fallbackDashTab();
        if (tab === 'reminders' && document.getElementById('tabReminders')?.hidden) tab = fallbackDashTab();
        if (tab === 'leads' && document.getElementById('tabLeads')?.hidden) tab = fallbackDashTab();
        currentDashTab = tab;
        document.querySelectorAll('.tab-panel').forEach((panel) => {
          panel.hidden = panel.id !== 'panel-' + tab;
        });
        document.querySelectorAll('#dashTabs button').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.tab === tab);
        });
        try { history.replaceState(null, '', '#' + tab); } catch (e) {}
        if (tab === 'reminders') loadReminders();
      }
      document.getElementById('dashTabs').onclick = (e) => {
        const btn = e.target.closest('button[data-tab]');
        if (!btn || btn.hidden) return;
        showDashTab(btn.dataset.tab);
      };

      function htmlEsc(value) {
        return String(value == null ? '' : value)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }
      const AI_MODELS = ${JSON.stringify(MODEL_CATALOG)};
      const AI_KEY_PROVIDERS = ${JSON.stringify(TENANT_KEY_PROVIDERS.map((p) => p.id))};
      const COUNTRY_META = ${JSON.stringify(COUNTRIES)};
      function formatWorkspaceTime(value) {
        if (!value) return '';
        var tz = window.__workspaceTz || 'Asia/Kolkata';
        try { return new Date(value).toLocaleString(undefined, { timeZone: tz }); }
        catch (e) { return new Date(value).toLocaleString(); }
      }

      function fillAiModels(provider, selected) {
        const sel = document.getElementById('aiModel');
        if (!sel) return;
        const list = provider === 'master'
          ? AI_MODELS
          : AI_MODELS.filter((m) => m.provider === provider);
        const current = selected || sel.value || '';
        sel.innerHTML = '<option value="">Provider default</option>' + list.map((m) =>
          '<option value="' + htmlEsc(m.id) + '"' + (m.id === current ? ' selected' : '') + '>' + htmlEsc(m.label) + '</option>'
        ).join('');
        if (current && ![...sel.options].some((o) => o.value === current)) {
          sel.value = '';
        }
        const hint = document.getElementById('aiModelHint');
        if (hint) {
          hint.textContent = provider === 'master'
            ? 'Model list is the full admin catalog. Leave “Provider default” to use the admin active model.'
            : 'Only models for this provider are listed. Leave “Provider default” for the usual model.';
        }
      }

      function fillAiActiveBanner(effective, tenant) {
        const el = document.getElementById('aiActiveBanner');
        if (!el) return;
        if (!effective || !effective.provider) {
          el.className = 'banner warn ai-active';
          el.textContent = 'No AI key is ready. Add a provider key below or ask admin to set a platform key.';
          return;
        }
        const who = effective.using_byok ? 'your key' : 'platform key';
        const extra = effective.fallback_count
          ? ' If it fails, ' + effective.fallback_count + ' other key' + (effective.fallback_count === 1 ? '' : 's') + ' can be tried automatically.'
          : '';
        const pref = tenant && tenant.ai_provider === 'master' ? 'Platform default · ' : 'Default provider · ';
        el.className = 'banner ok ai-active';
        el.textContent = 'Currently using ' + (effective.model_label || effective.model || effective.provider) +
          ' (' + who + '). ' + pref + (effective.preferred_provider || '') + '.' + extra;
        const skips = effective.skipped || [];
        if (skips.length) {
          el.className = 'banner warn ai-active';
          el.textContent += ' Skipping: ' + skips.map((s) =>
            (s.provider || '') + ' ' + (s.key_tail || '') + ' (' + (s.reason || 'failed') + ')'
          ).join('; ') + '. Replace or clear that key below.';
        }
      }

      function fillProviderKeySlots(t) {
        const slots = t.provider_keys || {};
        AI_KEY_PROVIDERS.forEach((id) => {
          const input = document.getElementById('keyInput-' + id);
          const status = document.getElementById('keyStatus-' + id);
          if (!input || !status) return;
          const slot = slots[id] || {};
          input.dataset.clear = '0';
          if (slot.hasKey) {
            input.value = '••••••••••••';
            input.dataset.unchanged = '1';
            status.textContent = 'Key on file: ' + (slot.masked || '••••') + ' — leave dots to keep it.';
            status.className = 'meta ok';
          } else {
            input.value = '';
            input.dataset.unchanged = '0';
            status.textContent = 'No tenant key — platform key is used if this provider is selected.';
            status.className = 'meta';
          }
        });
      }
      async function loadMe() {
        const res = await fetch('/api/tenant/me');
        if (res.status === 401) return location.href = '/login';
        const data = await res.json();
        const t = data.tenant;
        document.getElementById('biz').textContent = t.business_name;
        const adminBanner = document.getElementById('adminViewBanner');
        const adminText = document.getElementById('adminViewText');
        if (data.impersonating) {
          adminBanner.hidden = false;
          const who = t.business_name + (t.email ? ' · ' + t.email : t.phone ? ' · ' + t.phone : '');
          adminText.textContent = 'Viewing as ' + who + ' (admin)';
          const logoutLink = document.getElementById('logoutLink');
          if (logoutLink) {
            logoutLink.textContent = 'Admin panel';
            logoutLink.href = '/admin/exit-dashboard';
          }
        } else {
          adminBanner.hidden = true;
        }
        document.getElementById('meta').textContent =
          (t.phone || '') + (t.email ? ' · ' + t.email : '') + ' · ' + (t.business_category || t.business_type);
        document.getElementById('businessName').value = t.business_name;
        document.getElementById('phone').value = t.phone || '';
        document.getElementById('workspaceCountry').value = t.country || 'IN';
        var tzSel = document.getElementById('workspaceTimezone');
        if (t.timezone && ![...tzSel.options].some(function (o) { return o.value === t.timezone; })) {
          var extra = document.createElement('option');
          extra.value = t.timezone;
          extra.textContent = t.timezone;
          tzSel.appendChild(extra);
        }
        tzSel.value = t.timezone || 'Asia/Kolkata';
        window.__workspaceTz = t.timezone || 'Asia/Kolkata';
        document.getElementById('workspaceDialHint').textContent =
          'Local numbers are stored with ' + (t.dial_code || '+91') +
          '. Type a full +country number for other regions.';
        document.getElementById('email').value = t.email || '';
        document.getElementById('businessCategory').value = t.business_category || 'general';
        document.getElementById('aiProvider').value = t.ai_provider || 'deepseek';
        fillAiModels(t.ai_provider || 'deepseek', t.ai_model || '');
        fillProviderKeySlots(t);
        fillAiActiveBanner(data.effective_ai, t);
        document.getElementById('keyMeta').textContent =
          t.ai_provider === 'master'
            ? 'Default is the admin platform model until a reply needs a fallback key.'
            : 'Default provider is ' + (t.ai_provider || 'deepseek') + '. Other saved keys are fallbacks only.';
        const planName = t.requested_plan === 'business'
          ? 'Business'
          : t.requested_plan === 'growth'
            ? 'Growth'
            : 'Starter (Trial)';
        const quotaLine =
          'Plan: ' + planName +
          ' · Messages used: ' + (t.messages_used || 0) + ' / ' + (t.message_quota || 0) +
          ' · Platform tokens: ' + t.tokens_used + ' / ' + t.token_quota +
          (t.plan_expires_at ? ' · Plan expires ' + new Date(t.plan_expires_at).toLocaleDateString() : '') +
          (t.is_active === false ? ' · Account inactive' : '') +
          (t.whatsapp_enabled ? ' · WhatsApp: activated' : ' · WhatsApp: pending admin activation');
        document.getElementById('quotaMeta').textContent = quotaLine;
        document.getElementById('summaryQuota').textContent = quotaLine;
        const pill = document.getElementById('waAccessPill');
        const pending = t.whatsapp_enabled !== true && !t.is_platform;
        pill.textContent = pending ? 'WhatsApp pending activation' : 'WhatsApp activated';
        pill.className = 'pill ' + (pending ? 'warn' : 'ok');
        const banner = document.getElementById('waPendingBanner');
        const actions = document.getElementById('waActions');
        if (pending) {
          banner.hidden = false;
          actions.hidden = true;
        } else {
          banner.hidden = true;
          actions.hidden = false;
        }
        document.getElementById('businessDescription').value = t.business_description || '';
        document.getElementById('knowledgeText').value = t.knowledge_text || '';
        document.getElementById('knowledgeFileMeta').textContent = t.knowledge_file_path
          ? ('Last uploaded file: ' + t.knowledge_file_path)
          : 'No file uploaded yet';
        document.getElementById('alertPhone').value = t.alert_phone || '';
        fillQuickReplies(t.quick_replies, t.business_category);
        const asAdmin = Boolean(data.impersonating || data.viewing_as_admin);
        const tabBulk = document.getElementById('tabBulk');
        const waNumbersCard = document.getElementById('bulkWaNumbersCard');
        const tabSetup = document.getElementById('tabSetup');
        const setupOn = asAdmin || t.setup_ai_enabled === true;
        tabSetup.hidden = !setupOn;
        if (!setupOn && currentDashTab === 'setup') showDashTab('whatsapp');
        const tabLeads = document.getElementById('tabLeads');
        const leadsOn = asAdmin || t.leads_enabled === true;
        tabLeads.hidden = !leadsOn;
        if (leadsOn) {
          loadLeads();
        } else if (currentDashTab === 'leads') {
          showDashTab('whatsapp');
        }
        tabBulk.hidden = t.bulk_enabled !== true;
        if (t.bulk_enabled === true) {
          setupBulkUi();
          loadBulkContacts();
          const waTab = document.getElementById('bulkSrcWaTab');
          if (t.whatsapp_fetch_enabled === true) {
            if (waTab) waTab.hidden = false;
            loadBulkWaNumbers();
          } else {
            if (waTab) waTab.hidden = true;
            waNumbersCard.hidden = true;
            if (currentBulkSrc === 'wa') showBulkSrc('saved');
          }
        } else {
          const waTab = document.getElementById('bulkSrcWaTab');
          if (waTab) waTab.hidden = true;
          waNumbersCard.hidden = true;
          if (currentDashTab === 'bulk') showDashTab('whatsapp');
        }
        const tabMute = document.getElementById('tabMute');
        const muteWaCard = document.getElementById('muteWaNumbersCard');
        const muteOn = asAdmin || t.bot_mute_enabled === true;
        tabMute.hidden = !muteOn;
        if (!muteOn) {
          muteWaCard.hidden = true;
          if (currentDashTab === 'mute') showDashTab('whatsapp');
        } else {
          muteWaCard.hidden = false;
          loadMuted();
          loadMuteWaNumbers();
        }
        remWaFetchEnabled = t.whatsapp_fetch_enabled === true;
        const tabReminders = document.getElementById('tabReminders');
        tabReminders.hidden = t.reminders_enabled !== true;
        if (t.reminders_enabled === true) {
          loadReminders();
        } else if (currentDashTab === 'reminders') {
          showDashTab('whatsapp');
        }
        const hashTab = (location.hash || '').replace(/^#/, '');
        showDashTab(hashTab || currentDashTab || 'whatsapp');
      }

      const QR_MAX = 20;

      function defaultQrButtons() {
        return [{ id: 'opt_1', number: 1, label: '', keywords: [], reply: '', link: '' }];
      }

      function fillQuickReplies(cfg, category) {
        const data = cfg && typeof cfg === 'object' ? cfg : {};
        const buttons = Array.isArray(data.buttons) && data.buttons.length
          ? data.buttons
          : defaultQrButtons();
        document.getElementById('qrEnabled').checked = Boolean(data.enabled);
        document.getElementById('qrWelcomeExtra').value = data.welcome_extra || '';
        renderQrServices(buttons);
        document.getElementById('qrPresetHint').textContent =
          'Category: ' + (category || 'general') +
          '. “Use template” fills starter services you can edit. Use + Add Service for more. Empty name or details are skipped on WhatsApp.';
      }

      function renderQrServices(buttons) {
        const host = document.getElementById('qrButtons');
        const rows = (buttons && buttons.length ? buttons : defaultQrButtons()).slice(0, QR_MAX);
        host.innerHTML = rows.map((row, i) => {
          const n = i + 1;
          const kws = Array.isArray(row.keywords) ? row.keywords.join(', ') : (row.keywords || '');
          const removeBtn = rows.length > 1
            ? '<button type="button" class="secondary" data-qr-remove="' + i + '">Remove</button>'
            : '';
          return '<div class="opt-card">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:8px">' +
            '<h3 style="margin:0">Service ' + n + '</h3>' + removeBtn +
            '</div>' +
            '<div class="qr-row">' +
            '<div><label>Service name</label><input data-qr="label" value="' +
            htmlEsc(row.label || '') + '" placeholder="e.g. Price &amp; Config" /></div>' +
            '<div><label>Keywords (comma separated)</label><input data-qr="keywords" value="' +
            htmlEsc(kws) + '" placeholder="price, cost, rates" /></div>' +
            '</div>' +
            '<label>Details / reply</label><textarea data-qr="reply" style="min-height:80px" placeholder="What WhatsApp should send for this service">' +
            htmlEsc(row.reply || '') + '</textarea>' +
            '<label>Optional link</label><input data-qr="link" value="' +
            htmlEsc(row.link || '') + '" placeholder="https://…" />' +
            '</div>';
        }).join('');
        host.querySelectorAll('[data-qr-remove]').forEach((btn) => {
          btn.onclick = () => {
            const next = collectQuickReplies().buttons;
            next.splice(Number(btn.getAttribute('data-qr-remove')), 1);
            renderQrServices(next.length ? next : defaultQrButtons());
          };
        });
      }

      function collectQuickReplies() {
        const cards = [...document.querySelectorAll('#qrButtons .opt-card')];
        const buttons = (cards.length ? cards : []).map((card, i) => {
          const n = i + 1;
          const label = card.querySelector('[data-qr="label"]')?.value || '';
          const keywords = card.querySelector('[data-qr="keywords"]')?.value || '';
          const reply = card.querySelector('[data-qr="reply"]')?.value || '';
          const link = card.querySelector('[data-qr="link"]')?.value || '';
          return {
            id: 'opt_' + n,
            number: n,
            label: label.trim(),
            keywords: keywords.split(/[,|]/).map((k) => k.trim()).filter(Boolean),
            reply: reply.trim(),
            link: link.trim()
          };
        });
        return {
          enabled: document.getElementById('qrEnabled').checked,
          welcome_extra: document.getElementById('qrWelcomeExtra').value.trim(),
          buttons: buttons.length ? buttons : defaultQrButtons()
        };
      }

      document.getElementById('qrLoadPresetBtn').onclick = async () => {
        const category = document.getElementById('businessCategory').value;
        const res = await fetch('/api/tenant/quick-reply-presets?category=' + encodeURIComponent(category));
        const data = await res.json();
        if (!res.ok) {
          document.getElementById('qrStatus').textContent = data.error || 'Could not load template';
          return;
        }
        const preset = data.preset;
        fillQuickReplies({
          enabled: true,
          preset: preset.id,
          welcome_extra: preset.welcome_extra,
          buttons: preset.buttons
        }, category);
        document.getElementById('qrStatus').textContent =
          'Loaded “' + (preset.label || category) + '” template — edit the text, then Save.';
        document.getElementById('qrStatus').className = 'meta ok';
      };

      document.getElementById('qrAddBtn').onclick = () => {
        const next = collectQuickReplies().buttons;
        if (next.length >= QR_MAX) {
          document.getElementById('qrStatus').textContent = 'You can add up to ' + QR_MAX + ' services.';
          return;
        }
        next.push({ id: 'opt_' + (next.length + 1), number: next.length + 1, label: '', keywords: [], reply: '', link: '' });
        renderQrServices(next);
      };

      document.getElementById('qrSaveBtn').onclick = async () => {
        const status = document.getElementById('qrStatus');
        status.textContent = 'Saving…';
        const res = await fetch('/api/tenant/quick-replies', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ quick_replies: collectQuickReplies() })
        });
        const data = await res.json();
        status.textContent = res.ok ? 'Services saved. Preview below will use them.' : (data.error || 'Save failed');
        status.className = 'meta ' + (res.ok ? 'ok' : '');
        if (res.ok) loadWelcomePreview();
      };

      document.querySelectorAll('#aiKeyGrid input[type=password]').forEach((input) => {
        input.addEventListener('input', () => {
          input.dataset.unchanged = '0';
          input.dataset.clear = '0';
        });
      });

      async function pollQr() {
        const res = await fetch('/api/tenant/qr.json');
        if (res.status === 401) return;
        const data = await res.json();
        const pending = Boolean(data.pendingActivation) || data.connectionStatus === 'pending_activation';
        const connected = Boolean(data.connected) || data.connectionStatus === 'connected';
        const scanning = Boolean(data.scanning) || Boolean(data.qrDataUrl);
        const label = data.displayStatus || (connected ? 'Connected' : scanning ? 'Scanning QR' : (data.connectionStatus || 'unknown'));
        const statusEl = document.getElementById('waStatus');
        statusEl.textContent = 'Status: ' + label;
        statusEl.className = 'meta' + (connected ? ' ok' : '');
        const box = document.getElementById('qrBox');
        const banner = document.getElementById('waPendingBanner');
        const actions = document.getElementById('waActions');
        if (pending) {
          banner.hidden = false;
          actions.hidden = true;
          box.textContent = 'Waiting for admin activation';
          return;
        }
        banner.hidden = true;
        actions.hidden = false;
        if (connected) box.textContent = 'Connected';
        else if (data.qrDataUrl) box.innerHTML = '<img alt="WhatsApp QR" src="' + data.qrDataUrl + '" />';
        else if (['connecting', 'starting', 'reconnecting'].includes(data.connectionStatus))
          box.textContent = 'Connecting existing session… (new QR in 15s if this fails)';
        else box.textContent = 'Requesting a fresh QR…';
      }

      document.getElementById('workspaceCountry').onchange = () => {
        var code = document.getElementById('workspaceCountry').value;
        var meta = COUNTRY_META.find(function (c) { return c.code === code; });
        if (meta) {
          document.getElementById('workspaceTimezone').value = meta.timezone;
          document.getElementById('workspaceDialHint').textContent =
            'Local numbers are stored with ' + meta.dial + '. Type a full +country number for other regions.';
        }
      };
      document.getElementById('aiProvider').onchange = () => {
        fillAiModels(document.getElementById('aiProvider').value, '');
      };
      document.querySelectorAll('.ai-key-clear').forEach((btn) => {
        btn.onclick = () => {
          const id = btn.dataset.provider;
          const input = document.getElementById('keyInput-' + id);
          const status = document.getElementById('keyStatus-' + id);
          if (!input) return;
          input.value = '';
          input.dataset.clear = '1';
          input.dataset.unchanged = '0';
          if (status) {
            status.textContent = 'Will clear this key on Save.';
            status.className = 'meta';
          }
        };
      });
      document.getElementById('saveBtn').onclick = async () => {
        const body = {
          business_name: document.getElementById('businessName').value,
          phone: document.getElementById('phone').value,
          email: document.getElementById('email').value,
          country: document.getElementById('workspaceCountry').value,
          timezone: document.getElementById('workspaceTimezone').value,
          business_category: document.getElementById('businessCategory').value,
          alert_phone: document.getElementById('alertPhone').value,
          ai_provider: document.getElementById('aiProvider').value,
          ai_model: document.getElementById('aiModel').value,
          provider_keys: {},
          clear_provider_keys: []
        };
        AI_KEY_PROVIDERS.forEach((id) => {
          const input = document.getElementById('keyInput-' + id);
          if (!input) return;
          const val = input.value.trim();
          const masked = input.dataset.unchanged === '1' || /^[•\u2022*·]+$/.test(val);
          if (input.dataset.clear === '1') body.clear_provider_keys.push(id);
          else if (val && !masked) body.provider_keys[id] = val;
        });
        const res = await fetch('/api/tenant/settings', {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
        });
        const data = await res.json();
        document.getElementById('saveStatus').textContent = res.ok ? 'Saved' : (data.error || 'Save failed');
        document.getElementById('saveStatus').className = 'meta ' + (res.ok ? 'ok' : '');
        loadMe();
      };

      document.getElementById('saveKbBtn').onclick = async () => {
        const status = document.getElementById('kbStatus');
        status.textContent = 'Saving…';
        const form = new FormData();
        form.append('business_description', document.getElementById('businessDescription').value);
        form.append('knowledge_text', document.getElementById('knowledgeText').value);
        const file = document.getElementById('knowledgeFile').files[0];
        if (file) form.append('knowledge_file', file);
        const res = await fetch('/api/tenant/knowledge', { method: 'POST', body: form });
        const data = await res.json();
        status.textContent = res.ok
          ? (data.uploaded ? 'Saved. Uploaded file text was added to the knowledge base.' : 'Saved.')
          : (data.error || 'Save failed');
        status.className = 'meta ' + (res.ok ? 'ok' : '');
        if (res.ok) {
          document.getElementById('knowledgeFile').value = '';
          loadMe();
          loadWelcomePreview();
        }
      };

      document.getElementById('startBtn').onclick = async () => {
        const res = await fetch('/api/tenant/whatsapp/start', { method: 'POST' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          document.getElementById('waStatus').textContent = data.error || 'QR is pending admin activation.';
          document.getElementById('qrBox').textContent = 'Waiting for admin activation';
          return;
        }
        pollQr();
      };
      document.getElementById('logoutWaBtn').onclick = async () => {
        await fetch('/api/tenant/whatsapp/logout', { method: 'POST' });
        pollQr();
      };

      function esc(value) {
        return String(value == null ? '' : value)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;')
          .replace(/"/g, '&quot;');
      }

      function formatDetails(details) {
        if (!details) return '';
        if (typeof details === 'string') return details;
        const bits = [];
        if (details.source) bits.push(details.source);
        if (details.preferredDate) bits.push('date ' + details.preferredDate);
        if (details.preferredTime) bits.push('time ' + details.preferredTime);
        if (details.project) bits.push(details.project);
        if (details.message) bits.push(details.message);
        return bits.join(' · ') || JSON.stringify(details);
      }

      async function loadLeads() {
        if (document.getElementById('tabLeads')?.hidden) return;
        const body = document.getElementById('leadsBody');
        try {
          const res = await fetch('/api/tenant/leads');
          if (res.status === 401) return;
          const data = await res.json();
          const leads = data.leads || [];
          if (!leads.length) {
            body.innerHTML = '<tr><td colspan="4" class="meta">No leads yet.</td></tr>';
            return;
          }
          body.innerHTML = leads.map((lead) => {
            const when = lead.created_at ? new Date(lead.created_at).toLocaleString() : '';
            return '<tr><td>' + esc(when) + '</td><td>' + esc(lead.customer_name) +
              '</td><td>' + esc(lead.customer_phone) + '</td><td>' +
              esc(formatDetails(lead.lead_details)) + '</td></tr>';
          }).join('');
        } catch (err) {
          body.innerHTML = '<tr><td colspan="4" class="meta">' + esc(err.message) + '</td></tr>';
        }
      }

      document.getElementById('refreshLeadsBtn').onclick = () => loadLeads();

      function previewEsc(value) {
        return String(value == null ? '' : value)
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')
          .replace(/>/g, '&gt;');
      }

      async function loadWelcomePreview() {
        const log = document.getElementById('previewLog');
        const status = document.getElementById('previewStatus');
        try {
          const res = await fetch('/api/tenant/preview');
          if (res.status === 401) return;
          const data = await res.json();
          document.getElementById('previewPhoneName').textContent =
            (data.profileLabel || 'Your assistant') + ' · WhatsApp';
          document.getElementById('previewHint').textContent = data.menuOptions && data.menuOptions.length
            ? 'Welcome includes your services list. Tap a chip, or type Hi / 1 / 2 / a keyword to preview that reply.'
            : data.customKnowledge
              ? 'Answers use your saved knowledge base — the same content WhatsApp will send.'
              : 'No custom knowledge yet, so this preview uses the default industry template. Save a profile in step 2 to see your own replies.';
          log.innerHTML = '<div class="bubble ai">' + previewEsc(data.welcome || data.reply || '') + '</div>';
          const chips = document.getElementById('previewChips');
          const options = data.menuOptions && data.menuOptions.length
            ? data.menuOptions
            : [];
          chips.innerHTML = options.length
            ? options.map((o) =>
                '<button class="chip" type="button" data-q="' + previewEsc(o.id || o.title) + '">' +
                previewEsc(o.title) + '</button>'
              ).join('')
            : '<span class="meta">Save Services (step 3) to show numbered chips here, or type a question below.</span>';
          chips.querySelectorAll('.chip').forEach((btn) => {
            btn.onclick = () => {
              document.getElementById('previewQuestion').value = btn.dataset.q;
              document.getElementById('previewAskBtn').click();
            };
          });
          status.textContent = 'Welcome preview ready — try a customer question below.';
        } catch (err) {
          status.textContent = err.message || 'Preview failed';
        }
      }

      document.getElementById('previewClearBtn').onclick = () => {
        document.getElementById('previewLog').innerHTML = '';
        loadWelcomePreview();
      };

      document.getElementById('previewAskBtn').onclick = async () => {
        const question = document.getElementById('previewQuestion').value.trim();
        const status = document.getElementById('previewStatus');
        if (!question) {
          status.textContent = 'Enter a question first.';
          return;
        }
        const log = document.getElementById('previewLog');
        const btn = document.getElementById('previewAskBtn');
        btn.disabled = true;
        status.textContent = 'Thinking with your knowledge base…';
        log.innerHTML += '<div class="bubble user">' + previewEsc(question) + '</div>';
        try {
          const res = await fetch('/api/tenant/preview-chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ question })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Preview failed');
          log.innerHTML += '<div class="bubble ai">' + previewEsc(data.reply || '') + '</div>';
          log.scrollTop = log.scrollHeight;
          status.textContent = 'This is the type of reply a customer would get on WhatsApp' +
            (data.mode ? ' · ' + data.mode : '') + '.';
          status.className = 'meta ok';
        } catch (err) {
          status.textContent = err.message || 'Preview failed';
          status.className = 'meta';
        } finally {
          btn.disabled = false;
        }
      };

      const bulkSelected = new Map();
      let bulkContacts = [];
      let bulkWaNumbers = [];
      let bulkUiReady = false;
      let currentBulkSrc = 'saved';
      let bulkMaxRecipients = 1000;
      let bulkPreviewTimer = null;
      let bulkPreviewSeq = 0;
      const BULK_TERMINAL = ['completed', 'stopped', 'failed', 'interrupted', 'cancelled'];

      function scheduleBulkPreview() {
        clearTimeout(bulkPreviewTimer);
        bulkPreviewTimer = setTimeout(loadBulkPreview, 700);
      }

      async function loadBulkPreview() {
        const card = document.getElementById('bulkPlanCard');
        if (!card) return;
        const recipients = [...bulkSelected.values()];
        if (!recipients.length) {
          card.hidden = true;
          return;
        }
        const seq = ++bulkPreviewSeq;
        document.getElementById('bulkPlanDetail').textContent = 'Checking chat history and limits…';
        card.hidden = false;
        try {
          const res = await fetch('/api/tenant/bulk/preview', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ recipients })
          });
          const data = await res.json();
          if (seq !== bulkPreviewSeq) return;
          if (!res.ok) throw new Error(data.error || 'Could not build plan');
          renderBulkPlan(data);
        } catch (err) {
          if (seq !== bulkPreviewSeq) return;
          document.getElementById('bulkPlanDetail').textContent = err.message || 'Could not build plan';
        }
      }

      function plural(n, word) {
        return n + ' ' + word + (n === 1 ? '' : 's');
      }

      function renderBulkPlan(data) {
        const c = data.counts || {};
        const p = data.policy || {};
        const t = data.today || {};
        const e = data.estimate || {};
        const q = data.quota || {};
        const skipped = (c.skippedMuted || 0) + (c.skippedCooldown || 0);
        document.getElementById('bulkPlanWarm').textContent = c.warm || 0;
        document.getElementById('bulkPlanCold').textContent = c.cold || 0;
        document.getElementById('bulkPlanSkipped').textContent = skipped;
        document.getElementById('bulkPlanDays').textContent =
          e.days === null || e.days === undefined ? '—' : String(e.days);
        const bits = [];
        bits.push('Warm = has chatted with you before, sent first at up to ' + (p.warmLimit || 0) + '/day. Cold = new numbers, sent after all warm ones at up to ' + (p.coldLimit || 0) + '/day.');
        if (e.days === null) {
          bits.push('A daily limit is 0, so this campaign cannot finish. Ask support to raise the limit.');
        } else if (e.days) {
          bits.push('Estimated ' + plural(e.days, 'day') + ' to finish' +
            (c.warm ? ' (warm done by day ' + (e.warmDays || 1) + ')' : '') +
            (c.cold ? ', cold over ' + plural(e.coldDays || 0, 'sending day') : '') + '.');
        }
        if (c.skippedMuted) bits.push(plural(c.skippedMuted, 'number') + ' on Bot Off will be skipped.');
        if (c.skippedCooldown) bits.push(plural(c.skippedCooldown, 'number') + ' bulk-messaged in the last ' + (p.cooldownDays || 0) + ' days will be skipped.');
        if (c.capped) bits.push(plural(c.capped, 'number') + ' over the ' + (data.maxRecipients || bulkMaxRecipients) + ' limit will be dropped.');
        document.getElementById('bulkPlanDetail').textContent = bits.join(' ');
        document.getElementById('bulkPlanToday').textContent =
          'Today left: ' + (t.warmRemaining || 0) + '/' + (t.warmLimit || 0) + ' warm · ' +
          (t.coldRemaining || 0) + '/' + (t.coldLimit || 0) + ' cold · send window ' +
          (p.window || '') + ' (' + (p.timezone || '') + ')' +
          (p.inWindowNow ? '' : ' — outside the window now, sending starts at the next window.');
        const quotaEl = document.getElementById('bulkPlanQuota');
        quotaEl.hidden = !q.warning;
        quotaEl.textContent = q.warning || '';
      }

      function showBulkSrc(id) {
        const allowed = ['saved', 'wa', 'csv', 'paste'];
        let src = allowed.includes(id) ? id : 'saved';
        if (src === 'wa' && document.getElementById('bulkSrcWaTab')?.hidden) src = 'saved';
        currentBulkSrc = src;
        document.querySelectorAll('#bulkSrcTabs button').forEach((btn) => {
          btn.classList.toggle('active', btn.dataset.src === src);
        });
        const saved = document.getElementById('bulkSrc-saved');
        const wa = document.getElementById('bulkWaNumbersCard');
        const csv = document.getElementById('bulkSrc-csv');
        const paste = document.getElementById('bulkSrc-paste');
        if (saved) saved.hidden = src !== 'saved';
        if (wa) wa.hidden = src !== 'wa';
        if (csv) csv.hidden = src !== 'csv';
        if (paste) paste.hidden = src !== 'paste';
      }

      function bulkLabel(item) {
        return (item.name ? item.name + ' · ' : '') + item.phone;
      }

      function renderBulkSelected() {
        const list = document.getElementById('bulkSelectedList');
        const empty = document.getElementById('bulkSelectedEmpty');
        const count = document.getElementById('bulkSelectedCount');
        count.textContent = String(bulkSelected.size);
        scheduleBulkPreview();
        if (!bulkSelected.size) {
          empty.hidden = false;
          list.innerHTML = '';
          return;
        }
        empty.hidden = true;
        list.innerHTML = [...bulkSelected.values()].map((item) =>
          '<div class="sel-item" data-phone="' + htmlEsc(item.phone) + '">' +
            '<div>' + htmlEsc(bulkLabel(item)) +
            '<div class="meta">' + htmlEsc(item.source || 'selected') + '</div></div>' +
            '<button type="button" data-remove="' + htmlEsc(item.phone) + '">Remove</button>' +
          '</div>'
        ).join('');
        list.querySelectorAll('[data-remove]').forEach((btn) => {
          btn.onclick = () => {
            bulkSelected.delete(btn.getAttribute('data-remove'));
            renderBulkSelected();
            renderBulkContacts();
            renderBulkWaNumbers();
          };
        });
      }

      function addBulkRecipients(items, source) {
        for (const item of items || []) {
          if (!item || !item.phone) continue;
          const prev = bulkSelected.get(item.phone);
          bulkSelected.set(item.phone, {
            phone: item.phone,
            name: (item.name || prev?.name || '').trim(),
            source: source || item.source || prev?.source || 'selected'
          });
        }
        renderBulkSelected();
        renderBulkContacts();
        renderBulkWaNumbers();
      }

      function renderBulkContacts() {
        const box = document.getElementById('bulkContactsList');
        const meta = document.getElementById('bulkContactsMeta');
        if (!bulkContacts.length) {
          meta.textContent = 'No saved chats or leads with phone numbers yet.';
          box.innerHTML = '<p class="meta">Numbers appear here after customers message you or a lead is captured.</p>';
          return;
        }
        meta.textContent = bulkContacts.length + ' saved number' + (bulkContacts.length === 1 ? '' : 's') + ' from chats and leads.';
        box.innerHTML = bulkContacts.map((c) => {
          const checked = bulkSelected.has(c.phone) ? ' checked' : '';
          const src = (c.sources || []).join(', ') || 'saved';
          const extra = c.context ? ' · ' + c.context : '';
          return '<label class="pick-item"><input type="checkbox" data-phone="' + htmlEsc(c.phone) + '"' + checked + ' />' +
            '<span><strong>' + htmlEsc(c.name || c.phone) + '</strong>' +
            (c.name ? '<div class="sub meta">' + htmlEsc(c.phone) + '</div>' : '') +
            '<div class="sub meta">' + htmlEsc(src + extra) + '</div></span></label>';
        }).join('');
        box.querySelectorAll('input[type=checkbox]').forEach((boxEl) => {
          boxEl.onchange = () => {
            const phone = boxEl.getAttribute('data-phone');
            const contact = bulkContacts.find((c) => c.phone === phone);
            if (boxEl.checked) addBulkRecipients([contact || { phone }], (contact?.sources || [])[0] || 'saved');
            else {
              bulkSelected.delete(phone);
              renderBulkSelected();
              renderBulkWaNumbers();
            }
          };
        });
      }

      function renderBulkWaNumbers() {
        const box = document.getElementById('bulkWaNumbersList');
        const meta = document.getElementById('bulkWaNumbersMeta');
        if (!box || !meta) return;
        if (!bulkWaNumbers.length) {
          if (!meta.dataset.error) {
            meta.textContent = 'No personal WhatsApp numbers found on this linked account.';
          }
          box.innerHTML = '';
          return;
        }
        const q = String(document.getElementById('bulkWaFilter')?.value || '').trim().toLowerCase();
        const qDigits = q.replace(/\D/g, '');
        const shown = !q
          ? bulkWaNumbers
          : bulkWaNumbers.filter((c) => {
              const name = String(c.name || '').toLowerCase();
              const phone = String(c.phone || '');
              return name.includes(q) || phone.includes(q) || (qDigits && phone.includes(qDigits));
            });
        meta.dataset.error = '';
        meta.textContent = shown.length + (q ? ' matching' : '') + ' of ' + bulkWaNumbers.length +
          ' WhatsApp number' + (bulkWaNumbers.length === 1 ? '' : 's') + '. Check a box to add it.';
        if (!shown.length) {
          box.innerHTML = '<p class="meta">No matches. Try another name or number.</p>';
          return;
        }
        box.innerHTML = shown.map((c) => {
          const checked = bulkSelected.has(c.phone) ? ' checked' : '';
          return '<label class="pick-item"><input type="checkbox" data-wa-phone="' + htmlEsc(c.phone) + '"' + checked + ' />' +
            '<span><strong>' + htmlEsc(c.name || c.phone) + '</strong>' +
            (c.name ? '<div class="sub meta">' + htmlEsc(c.phone) + '</div>' : '') +
            '</span></label>';
        }).join('');
        box.querySelectorAll('input[type=checkbox]').forEach((boxEl) => {
          boxEl.onchange = () => {
            const phone = boxEl.getAttribute('data-wa-phone');
            const contact = bulkWaNumbers.find((c) => c.phone === phone);
            if (boxEl.checked) addBulkRecipients([contact || { phone }], 'whatsapp');
            else {
              bulkSelected.delete(phone);
              renderBulkSelected();
              renderBulkContacts();
            }
          };
        });
      }

      async function loadBulkWaNumbers() {
        const tab = document.getElementById('bulkSrcWaTab');
        const meta = document.getElementById('bulkWaNumbersMeta');
        if (!tab || tab.hidden || !meta) return;
        meta.dataset.error = '';
        meta.textContent = 'Loading numbers from WhatsApp…';
        try {
          const res = await fetch('/api/tenant/bulk/whatsapp-numbers');
          const data = await res.json();
          if (res.status === 403) {
            tab.hidden = true;
            document.getElementById('bulkWaNumbersCard').hidden = true;
            if (currentBulkSrc === 'wa') showBulkSrc('saved');
            return;
          }
          if (!res.ok) throw new Error(data.error || 'Could not load WhatsApp numbers');
          bulkWaNumbers = data.numbers || [];
          renderBulkWaNumbers();
        } catch (err) {
          meta.dataset.error = '1';
          meta.textContent = err.message || 'Could not load WhatsApp numbers';
        }
      }

      async function loadBulkContacts() {
        const meta = document.getElementById('bulkContactsMeta');
        meta.textContent = 'Loading saved numbers…';
        try {
          const res = await fetch('/api/tenant/bulk/contacts');
          const data = await res.json();
          if (res.status === 403) {
            document.getElementById('tabBulk').hidden = true;
            if (currentDashTab === 'bulk') showDashTab('whatsapp');
            return;
          }
          if (!res.ok) throw new Error(data.error || 'Could not load contacts');
          bulkContacts = data.contacts || [];
          renderBulkContacts();
        } catch (err) {
          meta.textContent = err.message || 'Could not load contacts';
        }
      }

      function bulkSummary(data, prefix) {
        return prefix +
          (data.valid || 0) + ' valid · ' +
          (data.invalid || 0) + ' invalid · ' +
          (data.duplicates || 0) + ' duplicate' +
          (data.skippedEmpty ? ' · ' + data.skippedEmpty + ' empty skipped' : '');
      }

      function setupBulkUi() {
        if (bulkUiReady) return;
        bulkUiReady = true;
        document.getElementById('bulkCsvFile').onchange = async (e) => {
          const file = e.target.files && e.target.files[0];
          const status = document.getElementById('bulkCsvStatus');
          if (!file) return;
          status.textContent = 'Reading CSV…';
          const form = new FormData();
          form.append('file', file);
          try {
            const res = await fetch('/api/tenant/bulk/parse-csv', { method: 'POST', body: form });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'CSV parse failed');
            addBulkRecipients(data.recipients, 'csv');
            status.textContent = bulkSummary(data, 'CSV: ');
            status.className = 'meta ok';
          } catch (err) {
            status.textContent = err.message || 'CSV parse failed';
            status.className = 'meta';
          }
          e.target.value = '';
        };
        document.getElementById('bulkPasteBtn').onclick = async () => {
          const status = document.getElementById('bulkPasteStatus');
          const text = document.getElementById('bulkPaste').value;
          status.textContent = 'Checking numbers…';
          try {
            const res = await fetch('/api/tenant/bulk/parse-text', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ text })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Could not parse numbers');
            addBulkRecipients(data.recipients, 'paste');
            status.textContent = bulkSummary(data, 'Paste: ');
            status.className = 'meta ok';
          } catch (err) {
            status.textContent = err.message || 'Could not parse numbers';
            status.className = 'meta';
          }
        };
        document.getElementById('bulkSelectAllBtn').onclick = () => {
          addBulkRecipients(bulkContacts, 'saved');
        };
        document.getElementById('bulkClearSavedBtn').onclick = () => {
          for (const c of bulkContacts) bulkSelected.delete(c.phone);
          renderBulkSelected();
          renderBulkContacts();
          renderBulkWaNumbers();
        };
        document.getElementById('bulkRefreshContactsBtn').onclick = () => loadBulkContacts();
        document.getElementById('bulkSrcTabs').onclick = (e) => {
          const btn = e.target.closest('button[data-src]');
          if (!btn || btn.hidden) return;
          showBulkSrc(btn.dataset.src);
        };
        document.getElementById('bulkWaFilter').addEventListener('input', () => renderBulkWaNumbers());
        document.getElementById('bulkSendBtn').onclick = startBulkSend;
        document.getElementById('bulkStopBtn').onclick = stopBulkSend;
        document.getElementById('bulkResumeBtn').onclick = resumeBulkSend;
        document.getElementById('bulkSampleCsvBtn').onclick = () => {
          window.location.href = '/api/tenant/bulk/sample.csv';
        };
        fetch('/api/tenant/bulk')
          .then((res) => (res.ok ? res.json() : null))
          .then((data) => {
            if (!data) return;
            bulkMaxRecipients = Number(data.maxRecipients) || bulkMaxRecipients;
            const label = document.getElementById('bulkMaxLabel');
            if (label) label.textContent = bulkMaxRecipients.toLocaleString();
          })
          .catch(() => {});
        renderBulkSelected();
        pollBulkStatus();
        loadBulkHistory();
      }

      let bulkPollTimer = null;

      function renderBulkJob(job) {
        const status = document.getElementById('bulkSendStatus');
        const stats = document.getElementById('bulkStats');
        const log = document.getElementById('bulkResultLog');
        const sendBtn = document.getElementById('bulkSendBtn');
        const stopBtn = document.getElementById('bulkStopBtn');
        const resumeBtn = document.getElementById('bulkResumeBtn');
        const buckets = document.getElementById('bulkStatBuckets');
        if (!job) {
          stats.hidden = true;
          log.hidden = true;
          stopBtn.hidden = true;
          resumeBtn.hidden = true;
          buckets.hidden = true;
          sendBtn.disabled = false;
          return;
        }
        const open = !BULK_TERMINAL.includes(job.status);
        const sendingNow = job.status === 'running';
        const resumable = open && !sendingNow;
        sendBtn.disabled = open;
        stopBtn.hidden = !open;
        resumeBtn.hidden = !(resumable && /^paused/.test(job.status));
        let text = friendlyBulkStatus(job.status) + ' — ' + (job.message || '');
        if (resumable && job.nextRunLabel) text += ' Next attempt: ' + job.nextRunLabel + '.';
        status.textContent = text;
        status.className = 'meta' + (job.status === 'completed' ? ' ok' : '');
        stats.hidden = false;
        document.getElementById('bulkStatTotal').textContent = job.total || 0;
        document.getElementById('bulkStatSent').textContent = job.sent || 0;
        document.getElementById('bulkStatFailed').textContent = job.failed || 0;
        document.getElementById('bulkStatSkipped').textContent = (job.skipped || 0) + (job.cancelled || 0);
        document.getElementById('bulkStatRemain').textContent = job.remaining || 0;
        const b = job.breakdown;
        buckets.hidden = !b;
        if (b) {
          buckets.textContent = 'Warm: ' + (b.warm.sent || 0) + ' sent, ' + ((b.warm.pending || 0) + (b.warm.sending || 0)) +
            ' left · Cold: ' + (b.cold.sent || 0) + ' sent, ' + ((b.cold.pending || 0) + (b.cold.sending || 0)) +
            ' left (cold starts after all warm are done).';
        }
        const rows = job.results || [];
        log.hidden = !rows.length;
        log.innerHTML = rows.map((r) => {
          const cls = r.status === 'sent' ? 'log-ok' : (r.status === 'failed' || r.status === 'cancelled' ? 'log-err' : '');
          const extra = r.error ? ' — ' + r.error : '';
          const who = (r.name ? r.name + ' · ' : '') + r.phone + ' (' + (r.bucket || 'cold') + ')';
          return '<div class="' + cls + '">' + htmlEsc(friendlyBulkStatus(r.status)) + ': ' + htmlEsc(who) + htmlEsc(extra) + '</div>';
        }).join('');
        const wantMs = sendingNow ? 1500 : open ? 30000 : 0;
        if (bulkPollTimer && bulkPollTimer.ms !== wantMs) {
          clearInterval(bulkPollTimer.id);
          bulkPollTimer = null;
          if (!wantMs) loadBulkHistory();
        }
        if (wantMs && !bulkPollTimer) {
          bulkPollTimer = { id: setInterval(pollBulkStatus, wantMs), ms: wantMs };
        }
      }

      function friendlyBulkStatus(status) {
        if (status === 'completed') return 'Finished';
        if (status === 'stopped') return 'Stopped';
        if (status === 'interrupted') return 'Interrupted (server restart)';
        if (status === 'failed') return 'Failed';
        if (status === 'running') return 'Sending';
        if (status === 'queued') return 'Queued';
        if (status === 'waiting_next_day') return 'Waiting for tomorrow (daily limit)';
        if (status === 'waiting_window') return 'Waiting for send window';
        if (status === 'paused_quota') return 'Paused (message quota)';
        if (status === 'paused_disconnected') return 'Paused (WhatsApp disconnected)';
        if (status === 'paused_failures') return 'Paused (too many failures)';
        if (status === 'paused') return 'Paused';
        if (status === 'cancelled') return 'Cancelled';
        if (status === 'sent') return 'Sent';
        if (status === 'sending') return 'Sending';
        if (status === 'pending') return 'Pending';
        if (status === 'skipped_muted') return 'Skipped (Bot Off)';
        if (status === 'skipped_cooldown') return 'Skipped (recently messaged)';
        if (status === 'deferred_daily_cap') return 'Deferred (daily limit)';
        return status || '';
      }

      function renderBulkHistory(campaigns) {
        const box = document.getElementById('bulkHistoryList');
        const meta = document.getElementById('bulkHistoryMeta');
        if (!campaigns || !campaigns.length) {
          meta.textContent = 'No campaigns yet. After you send, results stay here.';
          box.innerHTML = '';
          return;
        }
        meta.textContent = campaigns.length + ' recent campaign' + (campaigns.length === 1 ? '' : 's') + '.';
        box.innerHTML = campaigns.map((c) => {
          const when = c.startedAt ? new Date(c.startedAt).toLocaleString() : '';
          const preview = c.templatePreview ? '<div class="meta" style="margin:6px 0">' + htmlEsc(c.templatePreview) + '</div>' : '';
          const rows = (c.results || []).map((r) => {
            const cls = r.status === 'sent' ? 'log-ok' : (r.status === 'failed' || r.status === 'cancelled' ? 'log-err' : '');
            const extra = r.error ? ' — ' + r.error : '';
            const who = (r.name ? r.name + ' · ' : '') + r.phone + (r.bucket ? ' (' + r.bucket + ')' : '');
            return '<div class="' + cls + '">' + htmlEsc(friendlyBulkStatus(r.status)) + ': ' + htmlEsc(who) + htmlEsc(extra) + '</div>';
          }).join('');
          const shown = (c.results || []).length;
          const more = c.total > shown ? '<div class="meta">Showing latest ' + shown + ' of ' + c.total + ' numbers.</div>' : '';
          return '<details class="hist"><summary>' + htmlEsc(when) + ' · ' +
            htmlEsc(friendlyBulkStatus(c.status)) +
            ' · ' + (c.total || 0) + ' total (' + (c.warmTotal || 0) + ' warm / ' + (c.coldTotal || 0) + ' cold) · ' +
            (c.sent || 0) + ' sent · ' + (c.failed || 0) + ' failed · ' +
            (c.skipped || 0) + ' skipped · ' + (c.cancelled || 0) + ' cancelled</summary>' + more +
            preview + (rows ? '<div class="log-list" style="margin-top:8px">' + rows + '</div>' : '') +
            '</details>';
        }).join('');
      }

      async function loadBulkHistory() {
        try {
          const res = await fetch('/api/tenant/bulk/history');
          if (res.status === 403) return;
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Could not load history');
          renderBulkHistory(data.campaigns || []);
        } catch (err) {
          const meta = document.getElementById('bulkHistoryMeta');
          if (meta) meta.textContent = err.message || 'Could not load history';
        }
      }

      async function pollBulkStatus() {
        try {
          const res = await fetch('/api/tenant/bulk/status');
          if (res.status === 403) return;
          const data = await res.json();
          if (data.job) renderBulkJob(data.job);
        } catch {
          // ignore poll errors
        }
      }

      async function startBulkSend() {
        const status = document.getElementById('bulkSendStatus');
        const recipients = [...bulkSelected.values()];
        const message = document.getElementById('bulkMessage').value;
        if (!recipients.length) {
          status.textContent = 'Select at least one recipient first.';
          return;
        }
        if (!String(message || '').trim()) {
          status.textContent = 'Write a message first. You can use {name}.';
          return;
        }
        if (recipients.length > bulkMaxRecipients) {
          status.textContent = 'At most ' + bulkMaxRecipients.toLocaleString() + ' numbers per campaign. Remove some recipients.';
          return;
        }
        status.textContent = 'Queuing campaign…';
        try {
          const res = await fetch('/api/tenant/bulk/send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ recipients, message })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Could not start send');
          renderBulkJob(data.job);
        } catch (err) {
          status.textContent = err.message || 'Could not start send';
          status.className = 'meta';
        }
      }

      async function resumeBulkSend() {
        try {
          const res = await fetch('/api/tenant/bulk/resume', { method: 'POST' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Could not resume');
          renderBulkJob(data.job);
        } catch (err) {
          document.getElementById('bulkSendStatus').textContent = err.message || 'Could not resume';
        }
      }

      async function stopBulkSend() {
        if (!confirm('Stop this campaign? Numbers not yet sent will be cancelled.')) return;
        try {
          const res = await fetch('/api/tenant/bulk/stop', { method: 'POST' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Could not stop');
          renderBulkJob(data.job);
        } catch (err) {
          document.getElementById('bulkSendStatus').textContent = err.message || 'Could not stop';
        }
      }

      let muteSuggestions = [];
      let muteWaNumbers = [];
      let mutePhones = new Set();

      function renderMuted(data) {
        const muted = data.muted || [];
        muteSuggestions = data.suggestions || [];
        mutePhones = new Set(muted.map((row) => row.phone));
        document.getElementById('muteCount').textContent =
          muted.length + (muted.length === 1 ? ' number' : ' numbers');
        document.getElementById('muteList').innerHTML = muted.length
          ? muted.map((row) => {
              const label = (row.name ? htmlEsc(row.name) + ' · ' : '') + htmlEsc(row.phone);
              return '<div class="sel-item"><span>' + label + '</span>' +
                '<button type="button" class="secondary mute-off-btn" data-phone="' + htmlEsc(row.phone) + '">Turn bot on</button></div>';
            }).join('')
          : '<p class="meta">No numbers are muted. The bot still auto-replies to everyone.</p>';
        document.getElementById('muteSuggestList').innerHTML = muteSuggestions.length
          ? muteSuggestions.map((row) => {
              const who = (row.name ? htmlEsc(row.name) + ' · ' : '') + htmlEsc(row.phone);
              const src = row.source === 'lead' ? 'lead' : 'chat';
              return '<label class="pick-item"><input type="checkbox" class="mute-pick" value="' + htmlEsc(row.phone) + '" />' +
                '<span><strong>' + who + '</strong><p class="sub">' + src + '</p></span></label>';
            }).join('')
          : '<p class="meta">No extra chats or leads to pick from. Paste a number instead.</p>';
        renderMuteWaNumbers();
      }

      function renderMuteWaNumbers() {
        const card = document.getElementById('muteWaNumbersCard');
        const box = document.getElementById('muteWaNumbersList');
        const meta = document.getElementById('muteWaNumbersMeta');
        const addBtn = document.getElementById('muteAddWaBtn');
        const filter = document.getElementById('muteWaFilter');
        if (!card || card.hidden || !box || !meta) return;
        if (meta.dataset.disconnected === '1') {
          box.innerHTML = '';
          if (addBtn) addBtn.hidden = true;
          if (filter) filter.hidden = true;
          return;
        }
        if (addBtn) addBtn.hidden = false;
        if (filter) filter.hidden = false;
        const available = muteWaNumbers.filter((c) => !mutePhones.has(c.phone));
        if (!muteWaNumbers.length) {
          if (!meta.dataset.error) {
            meta.textContent = 'No WhatsApp contacts or chats were returned. Groups and broadcasts are excluded.';
          }
          box.innerHTML = '';
          return;
        }
        const q = String(filter?.value || '').trim().toLowerCase();
        const qDigits = q.replace(/\D/g, '');
        const shown = !q
          ? available
          : available.filter((c) => {
              const name = String(c.name || '').toLowerCase();
              const phone = String(c.phone || '');
              return name.includes(q) || phone.includes(q) || (qDigits && phone.includes(qDigits));
            });
        meta.dataset.error = '';
        meta.textContent = shown.length + (q ? ' matching' : '') + ' of ' + available.length +
          ' WhatsApp contact' + (available.length === 1 ? '' : 's') + '. Check a box, then add.';
        if (!shown.length) {
          box.innerHTML = '<p class="meta">No matches. Try another name or number.</p>';
          return;
        }
        box.innerHTML = shown.map((c) => {
          return '<label class="pick-item"><input type="checkbox" class="mute-wa-pick" value="' + htmlEsc(c.phone) + '" />' +
            '<span><strong>' + htmlEsc(c.name || c.phone) + '</strong>' +
            (c.name ? '<div class="sub meta">' + htmlEsc(c.phone) + '</div>' : '') +
            '</span></label>';
        }).join('');
      }

      async function loadMuteWaNumbers() {
        const card = document.getElementById('muteWaNumbersCard');
        const meta = document.getElementById('muteWaNumbersMeta');
        if (!card || card.hidden || !meta) return;
        meta.dataset.error = '';
        meta.dataset.disconnected = '';
        meta.textContent = 'Loading WhatsApp contacts…';
        try {
          const res = await fetch('/api/tenant/muted-numbers/whatsapp');
          const data = await res.json();
          if (res.status === 403) {
            card.hidden = true;
            return;
          }
          if (!res.ok) throw new Error(data.error || 'Could not load WhatsApp contacts');
          muteWaNumbers = data.numbers || [];
          if (data.connected === false) {
            meta.dataset.disconnected = '1';
            meta.textContent = data.error || 'WhatsApp is not connected. Link WhatsApp first, then refresh this list.';
          }
          renderMuteWaNumbers();
        } catch (err) {
          meta.dataset.error = '1';
          meta.dataset.disconnected = '1';
          meta.textContent = err.message || 'Could not load WhatsApp contacts';
          renderMuteWaNumbers();
        }
      }

      async function loadMuted() {
        try {
          const res = await fetch('/api/tenant/muted-numbers');
          const data = await res.json();
          if (res.status === 403) {
            document.getElementById('tabMute').hidden = true;
            document.getElementById('muteWaNumbersCard').hidden = true;
            if (currentDashTab === 'mute') showDashTab('whatsapp');
            return;
          }
          if (!res.ok) throw new Error(data.error || 'Could not load Bot Off Numbers');
          renderMuted(data);
        } catch (err) {
          document.getElementById('muteStatus').textContent = err.message || 'Could not load Bot Off Numbers';
        }
      }

      async function addMutedNumbers(entries) {
        const status = document.getElementById('muteStatus');
        status.textContent = 'Saving…';
        try {
          const res = await fetch('/api/tenant/muted-numbers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ numbers: entries })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Could not add numbers');
          renderMuted(data);
          const skipped = (data.skipped || []).filter(Boolean);
          status.textContent = (data.added || []).length
            ? 'Bot is now off for ' + data.added.length + ' number(s).'
            : (skipped.length ? 'Could not read those numbers. Use 10-digit or country-code format.' : 'Nothing new added.');
          status.className = 'meta ' + ((data.added || []).length ? 'ok' : '');
        } catch (err) {
          status.textContent = err.message || 'Could not add numbers';
          status.className = 'meta';
        }
      }

      document.getElementById('muteAddPasteBtn').onclick = () => {
        const text = document.getElementById('mutePaste').value;
        const phones = String(text || '').split(/[\s,;]+/).map((p) => p.trim()).filter(Boolean);
        if (!phones.length) {
          document.getElementById('muteStatus').textContent = 'Paste at least one phone number first.';
          return;
        }
        addMutedNumbers(phones.map((phone) => ({ phone }))).then(() => {
          document.getElementById('mutePaste').value = '';
        });
      };

      document.getElementById('muteAddSelectedBtn').onclick = () => {
        const picked = [...document.querySelectorAll('.mute-pick:checked')].map((el) => {
          const phone = el.value;
          const row = muteSuggestions.find((s) => s.phone === phone);
          return { phone, name: row?.name || '' };
        });
        if (!picked.length) {
          document.getElementById('muteStatus').textContent = 'Check at least one number from the list.';
          return;
        }
        addMutedNumbers(picked);
      };

      document.getElementById('muteAddWaBtn').onclick = () => {
        const picked = [...document.querySelectorAll('.mute-wa-pick:checked')].map((el) => {
          const phone = el.value;
          const row = muteWaNumbers.find((s) => s.phone === phone);
          return { phone, name: row?.name || '' };
        });
        if (!picked.length) {
          document.getElementById('muteStatus').textContent = 'Check at least one WhatsApp contact.';
          return;
        }
        addMutedNumbers(picked);
      };

      document.getElementById('muteRefreshWaBtn').onclick = () => loadMuteWaNumbers();
      document.getElementById('muteWaFilter').addEventListener('input', () => renderMuteWaNumbers());

      document.getElementById('muteList').onclick = async (e) => {
        const btn = e.target.closest('.mute-off-btn');
        if (!btn) return;
        const phone = btn.dataset.phone;
        const status = document.getElementById('muteStatus');
        status.textContent = 'Turning bot back on…';
        try {
          const res = await fetch('/api/tenant/muted-numbers/' + encodeURIComponent(phone), { method: 'DELETE' });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Could not unmute');
          renderMuted(data);
          status.textContent = 'Bot will auto-reply to ' + phone + ' again.';
          status.className = 'meta ok';
        } catch (err) {
          status.textContent = err.message || 'Could not unmute';
          status.className = 'meta';
        }
      };

      const REM_DEFAULT_TPL = 'Hi {name}, this is a reminder that ₹{remaining} is pending (due {due_date}). Please pay at your earliest convenience.';
      let remAccounts = [];
      let remEditId = null;
      let remPayCycleId = null;
      let remPayKind = 'pay';
      let remWaFetchEnabled = false;
      let remWaContacts = [];
      let remNameTouched = false;

      function remMoney(value) {
        const n = Number(value);
        if (!Number.isFinite(n)) return '₹0.00';
        return '₹' + n.toFixed(2);
      }

      function remYmd(value) {
        if (!value) return '';
        if (typeof value === 'string') return value.slice(0, 10);
        try {
          const d = new Date(value);
          if (Number.isNaN(d.getTime())) return '';
          return d.toISOString().slice(0, 10);
        } catch (e) {
          return '';
        }
      }

      function remComputedDueDate() {
        const now = new Date();
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        if (document.getElementById('remType').value === 'udhaar') {
          return y + '-' + m + '-' + String(now.getDate()).padStart(2, '0');
        }
        const last = new Date(y, now.getMonth() + 1, 0).getDate();
        const day = Math.min(Math.max(1, Number(document.getElementById('remDay').value) || 1), last);
        return y + '-' + m + '-' + String(day).padStart(2, '0');
      }

      function remPreviewText() {
        const name = document.getElementById('remName').value.trim() || 'Ravi';
        const amount = document.getElementById('remAmount').value || '2000';
        let text = document.getElementById('remTemplate').value || REM_DEFAULT_TPL;
        const customDue = remYmd(document.getElementById('remDueDate').value);
        const map = {
          name: name,
          amount: Number(amount).toFixed(2),
          remaining: Number(amount).toFixed(2),
          due_date: customDue || remComputedDueDate(),
          period: 'Dec 2026'
        };
        return text.replace(/\{\s*(name|amount|remaining|due_date|period)\s*\}/gi, function (_, key) {
          return map[String(key).toLowerCase()] || '';
        });
      }

      function remSyncTypeFields() {
        const udhaar = document.getElementById('remType').value === 'udhaar';
        document.getElementById('remAmountLabel').textContent = udhaar ? 'Opening / current balance (₹)' : 'Monthly installment (₹)';
        document.getElementById('remDayWrap').hidden = udhaar;
        document.getElementById('remIntervalWrap').hidden = !udhaar;
        document.getElementById('remPreview').textContent = remPreviewText();
      }

      function remStatusPill(row) {
        if (row.is_active === false) return '<span class="pill idle">Paused</span>';
        const st = row.cycle_status || '';
        if (st === 'paid') return '<span class="pill ok">Paid</span>';
        if (st === 'partial') return '<span class="pill partial">Partial</span>';
        if (st === 'cancelled') return '<span class="pill idle">Cancelled</span>';
        if (st === 'pending') return '<span class="pill warn">Pending</span>';
        return '<span class="pill idle">—</span>';
      }

      function remNextLabel(row) {
        if (row.is_active === false) return 'Paused';
        if (row.cycle_status === 'paid') return 'Stopped — Paid';
        if (row.cycle_status === 'cancelled') return 'Cancelled';
        if (!row.next_remind_at) return 'Not scheduled';
        try {
          return formatWorkspaceTime(row.next_remind_at);
        } catch (e) {
          return String(row.next_remind_at);
        }
      }

      function remHideRemindersUi() {
        document.getElementById('tabReminders').hidden = true;
        document.getElementById('remModal').hidden = true;
        document.getElementById('remPayModal').hidden = true;
        document.getElementById('remHistModal').hidden = true;
        if (currentDashTab === 'reminders') showDashTab('whatsapp');
      }

      function renderReminders(data) {
        remAccounts = data.accounts || [];
        const summary = data.summary || {};
        document.getElementById('remStatAccounts').textContent = String(summary.accounts || remAccounts.length || 0);
        document.getElementById('remStatOpen').textContent = String(summary.openCycles || 0);
        const remaining = remAccounts.reduce(function (sum, row) {
          if (row.cycle_status === 'pending' || row.cycle_status === 'partial') {
            return sum + (Number(row.cycle_remaining) || 0);
          }
          return sum;
        }, 0);
        document.getElementById('remStatRemaining').textContent = remMoney(remaining);
        document.getElementById('remStatDue').textContent = String(summary.waitingOffline || summary.dueNow || 0);
        const banner = document.getElementById('remOfflineBanner');
        banner.hidden = !(summary.waitingOffline > 0 || summary.whatsappConnected === false && summary.dueNow > 0);
        const body = document.getElementById('remBody');
        if (!remAccounts.length) {
          body.innerHTML = '<tr><td colspan="6" class="meta">No reminder accounts yet. Add a monthly or Udhaar account to start.</td></tr>';
          return;
        }
        body.innerHTML = remAccounts.map(function (row) {
          const cycleId = row.open_cycle_id || '';
          const open = cycleId && (row.cycle_status === 'pending' || row.cycle_status === 'partial');
          const last = row.last_reminded_at
            ? '<div class="sub meta">Last sent ' + htmlEsc(formatWorkspaceTime(row.last_reminded_at)) + '</div>'
            : '';
          const type = row.account_type === 'udhaar' ? 'Udhaar' : 'Recurring';
          const pauseLabel = row.is_active === false ? 'Resume' : 'Pause';
          const pauseAct = row.is_active === false ? 'resume' : 'pause';
          const paidBtn = open ? '<button type="button" data-rem="paid" data-cycle="' + htmlEsc(cycleId) + '">Mark Paid</button>' : '';
          const partBtn = open ? '<button type="button" class="secondary" data-rem="partial" data-cycle="' + htmlEsc(cycleId) + '">Partial pay</button>' : '';
          const topBtn = open && row.account_type === 'udhaar'
            ? '<button type="button" class="secondary" data-rem="topup" data-cycle="' + htmlEsc(cycleId) + '">Top-up</button>'
            : '';
          return '<tr>' +
            '<td><strong>' + htmlEsc(row.name) + '</strong><div class="sub meta">' + htmlEsc(row.phone) + '</div>' + last + '</td>' +
            '<td>' + htmlEsc(type) + '</td>' +
            '<td>' + htmlEsc(open ? remMoney(row.cycle_remaining) : remMoney(row.cycle_remaining || 0)) + '</td>' +
            '<td>' + remStatusPill(row) + '</td>' +
            '<td>' + htmlEsc(remNextLabel(row)) + '</td>' +
            '<td><div class="rem-actions">' + paidBtn + partBtn + topBtn +
              '<button type="button" class="secondary" data-rem="' + pauseAct + '" data-id="' + htmlEsc(row.id) + '">' + pauseLabel + '</button>' +
              '<button type="button" class="secondary" data-rem="edit" data-id="' + htmlEsc(row.id) + '">Edit</button>' +
              '<button type="button" class="secondary" data-rem="hist" data-id="' + htmlEsc(row.id) + '">History</button>' +
              '<button type="button" class="secondary" data-rem="delete" data-id="' + htmlEsc(row.id) + '">Delete</button>' +
            '</div></td></tr>';
        }).join('');
      }

      async function loadReminders() {
        const tab = document.getElementById('tabReminders');
        if (!tab || tab.hidden) return;
        try {
          const res = await fetch('/api/tenant/reminders');
          const data = await res.json();
          if (res.status === 403) {
            remHideRemindersUi();
            return;
          }
          if (!res.ok) throw new Error(data.error || 'Could not load reminders');
          renderReminders(data);
        } catch (err) {
          document.getElementById('remStatus').textContent = err.message || 'Could not load reminders';
        }
      }

      function renderRemWaList() {
        const box = document.getElementById('remWaList');
        const meta = document.getElementById('remWaMeta');
        if (!box || !meta) return;
        const q = String(document.getElementById('remWaFilter')?.value || '').trim().toLowerCase();
        const qDigits = q.replace(/\D/g, '');
        const shown = !q
          ? remWaContacts
          : remWaContacts.filter((c) => {
              const name = String(c.name || '').toLowerCase();
              const phone = String(c.phone || '');
              return name.includes(q) || phone.includes(q) || (qDigits && phone.includes(qDigits));
            });
        if (!remWaContacts.length) {
          box.innerHTML = '';
          return;
        }
        if (!shown.length) {
          box.innerHTML = '<p class="meta">No matches. Type the number below instead.</p>';
          return;
        }
        box.innerHTML = shown.slice(0, 80).map((c) => {
          return '<button type="button" class="rem-wa-item" data-phone="' + htmlEsc(c.phone) + '" data-name="' + htmlEsc(c.name || '') + '">' +
            '<strong>' + htmlEsc(c.name || c.phone) + '</strong>' +
            (c.name ? '<div class="sub meta">' + htmlEsc(c.phone) + '</div>' : '') +
            '</button>';
        }).join('');
      }

      async function loadRemWaContacts() {
        const wrap = document.getElementById('remWaPickWrap');
        const meta = document.getElementById('remWaMeta');
        const filter = document.getElementById('remWaFilter');
        if (!wrap || remEditId || !remWaFetchEnabled) {
          if (wrap) wrap.hidden = true;
          return;
        }
        wrap.hidden = false;
        meta.textContent = 'Loading WhatsApp contacts…';
        filter.value = '';
        try {
          const res = await fetch('/api/tenant/reminders/whatsapp');
          const data = await res.json();
          if (res.status === 403) {
            wrap.hidden = true;
            return;
          }
          remWaContacts = data.numbers || [];
          if (data.connected === false) {
            meta.textContent = data.error || 'WhatsApp is not connected. Type a number below.';
            document.getElementById('remWaList').innerHTML = '';
            return;
          }
          if (!res.ok) throw new Error(data.error || 'Could not load WhatsApp contacts');
          meta.textContent = remWaContacts.length
            ? 'Select a contact to fill the number. You can still edit it before saving.'
            : 'No WhatsApp contacts found. Type a number below.';
          renderRemWaList();
        } catch (err) {
          meta.textContent = (err.message || 'Could not load contacts') + ' Type a number below.';
          document.getElementById('remWaList').innerHTML = '';
        }
      }

      function applyRemWaContact(phone, name) {
        document.getElementById('remPhone').value = phone || '';
        const nameEl = document.getElementById('remName');
        if (name && (!nameEl.value.trim() || !remNameTouched)) {
          nameEl.value = name;
        }
        remSyncTypeFields();
      }

      function openRemModal(account) {
        remEditId = account ? account.id : null;
        remNameTouched = Boolean(account && account.name);
        document.getElementById('remModalTitle').textContent = account ? 'Edit reminder account' : 'Add reminder account';
        document.getElementById('remModalStatus').textContent = '';
        document.getElementById('remName').value = account ? account.name : '';
        document.getElementById('remPhone').value = account ? account.phone : '';
        document.getElementById('remPhone').disabled = Boolean(account);
        document.getElementById('remType').value = account && account.account_type === 'udhaar' ? 'udhaar' : 'recurring';
        document.getElementById('remType').disabled = Boolean(account);
        document.getElementById('remAmount').value = account
          ? (account.installment_amount || '')
          : '';
        document.getElementById('remDay').value = account && account.day_of_month ? account.day_of_month : 8;
        document.getElementById('remInterval').value = account && account.interval_days ? account.interval_days : 3;
        document.getElementById('remTemplate').value = account && account.template ? account.template : REM_DEFAULT_TPL;
        document.getElementById('remMax').value = account && account.max_reminders_per_cycle != null ? account.max_reminders_per_cycle : 8;
        document.getElementById('remSkipMuted').checked = account ? account.skip_if_muted !== false : true;
        document.getElementById('remDueDate').value = account ? remYmd(account.due_date) : '';
        remSyncTypeFields();
        const hideAmt = Boolean(account && account.account_type === 'udhaar');
        document.getElementById('remAmountLabel').hidden = hideAmt;
        document.getElementById('remAmount').hidden = hideAmt;
        document.getElementById('remModal').hidden = false;
        loadRemWaContacts();
      }

      document.getElementById('remAddBtn').onclick = () => openRemModal(null);
      document.getElementById('remRefreshBtn').onclick = () => loadReminders();
      document.getElementById('remType').onchange = remSyncTypeFields;
      document.getElementById('remName').oninput = () => {
        remNameTouched = true;
        remSyncTypeFields();
      };
      document.getElementById('remWaFilter').addEventListener('input', () => renderRemWaList());
      document.getElementById('remWaList').onclick = (e) => {
        const btn = e.target.closest('.rem-wa-item');
        if (!btn) return;
        applyRemWaContact(btn.dataset.phone, btn.dataset.name);
      };
      document.getElementById('remAmount').oninput = remSyncTypeFields;
      document.getElementById('remDay').oninput = remSyncTypeFields;
      document.getElementById('remDueDate').oninput = remSyncTypeFields;
      document.getElementById('remDueClear').onclick = () => {
        document.getElementById('remDueDate').value = '';
        remSyncTypeFields();
      };
      document.getElementById('remTemplate').oninput = remSyncTypeFields;
      document.getElementById('remModalClose').onclick = () => { document.getElementById('remModal').hidden = true; };
      document.getElementById('remPayClose').onclick = () => { document.getElementById('remPayModal').hidden = true; };
      document.getElementById('remHistClose').onclick = () => { document.getElementById('remHistModal').hidden = true; };
      document.getElementById('remModal').onclick = (e) => { if (e.target.id === 'remModal') e.currentTarget.hidden = true; };
      document.getElementById('remPayModal').onclick = (e) => { if (e.target.id === 'remPayModal') e.currentTarget.hidden = true; };
      document.getElementById('remHistModal').onclick = (e) => { if (e.target.id === 'remHistModal') e.currentTarget.hidden = true; };

      document.getElementById('remSaveBtn').onclick = async () => {
        const status = document.getElementById('remModalStatus');
        const type = document.getElementById('remType').value;
        const body = {
          name: document.getElementById('remName').value,
          phone: document.getElementById('remPhone').value,
          account_type: type,
          template: document.getElementById('remTemplate').value,
          max_reminders_per_cycle: Number(document.getElementById('remMax').value || 8),
          skip_if_muted: document.getElementById('remSkipMuted').checked,
          due_date: document.getElementById('remDueDate').value || null
        };
        if (type === 'udhaar') {
          body.amount = Number(document.getElementById('remAmount').value);
          body.interval_days = Number(document.getElementById('remInterval').value || 3);
          body.schedule_kind = 'interval_days';
        } else {
          body.installment_amount = Number(document.getElementById('remAmount').value);
          body.day_of_month = Number(document.getElementById('remDay').value || 8);
          body.schedule_kind = 'day_of_month';
        }
        status.textContent = 'Saving…';
        try {
          const url = remEditId
            ? '/api/tenant/reminders/accounts/' + encodeURIComponent(remEditId)
            : '/api/tenant/reminders/accounts';
          const res = await fetch(url, {
            method: remEditId ? 'PATCH' : 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Could not save');
          document.getElementById('remModal').hidden = true;
          document.getElementById('remStatus').textContent = remEditId ? 'Account updated.' : 'Account added.';
          document.getElementById('remStatus').className = 'meta ok';
          loadReminders();
        } catch (err) {
          status.textContent = err.message || 'Could not save';
        }
      };

      function openPayModal(kind, cycleId) {
        remPayKind = kind;
        remPayCycleId = cycleId;
        document.getElementById('remPayTitle').textContent = kind === 'topup' ? 'Add Udhaar credit' : 'Record partial payment';
        document.getElementById('remPayHint').textContent = kind === 'topup'
          ? 'Adds to the open balance. Reminders keep running until the remaining amount is paid.'
          : 'Reduces remaining due. Reminders continue until remaining is ₹0.';
        document.getElementById('remPayAmount').value = '';
        document.getElementById('remPayMethod').value = '';
        document.getElementById('remPayNote').value = '';
        document.getElementById('remPayStatus').textContent = '';
        document.getElementById('remPayModal').hidden = false;
      }

      document.getElementById('remPaySave').onclick = async () => {
        const status = document.getElementById('remPayStatus');
        const amount = Number(document.getElementById('remPayAmount').value);
        if (!(amount > 0)) {
          status.textContent = 'Enter an amount greater than zero.';
          return;
        }
        status.textContent = 'Saving…';
        try {
          const path = remPayKind === 'topup' ? '/top-up' : '/pay';
          const res = await fetch('/api/tenant/reminders/cycles/' + encodeURIComponent(remPayCycleId) + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              amount: amount,
              method: document.getElementById('remPayMethod').value,
              note: document.getElementById('remPayNote').value
            })
          });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || 'Could not save');
          document.getElementById('remPayModal').hidden = true;
          document.getElementById('remStatus').textContent = remPayKind === 'topup' ? 'Balance increased.' : 'Partial payment recorded.';
          document.getElementById('remStatus').className = 'meta ok';
          loadReminders();
        } catch (err) {
          status.textContent = err.message || 'Could not save';
        }
      };

      document.getElementById('remBody').onclick = async (e) => {
        const btn = e.target.closest('button[data-rem]');
        if (!btn) return;
        const act = btn.dataset.rem;
        const id = btn.dataset.id;
        const cycle = btn.dataset.cycle;
        const status = document.getElementById('remStatus');
        try {
          if (act === 'paid') {
            if (!confirm('Mark this due as fully paid? Reminders for this cycle will stop immediately.')) return;
            const res = await fetch('/api/tenant/reminders/cycles/' + encodeURIComponent(cycle) + '/pay', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ markPaid: true })
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Could not mark paid');
            status.textContent = 'Marked paid. Reminders for this cycle are stopped.';
            status.className = 'meta ok';
            loadReminders();
            return;
          }
          if (act === 'partial') return openPayModal('pay', cycle);
          if (act === 'topup') return openPayModal('topup', cycle);
          if (act === 'pause' || act === 'resume') {
            const res = await fetch('/api/tenant/reminders/accounts/' + encodeURIComponent(id) + '/' + act, { method: 'POST' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Could not update');
            status.textContent = act === 'pause' ? 'Reminders paused.' : 'Reminders resumed.';
            status.className = 'meta ok';
            loadReminders();
            return;
          }
          if (act === 'delete') {
            if (!confirm('Delete this reminder account and its history?')) return;
            const res = await fetch('/api/tenant/reminders/accounts/' + encodeURIComponent(id), { method: 'DELETE' });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Could not delete');
            status.textContent = 'Account deleted.';
            status.className = 'meta ok';
            loadReminders();
            return;
          }
          if (act === 'edit') {
            const res = await fetch('/api/tenant/reminders/accounts/' + encodeURIComponent(id));
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Could not load account');
            openRemModal(data.account);
            return;
          }
          if (act === 'hist') {
            const res = await fetch('/api/tenant/reminders/accounts/' + encodeURIComponent(id));
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Could not load history');
            const acc = data.account || {};
            document.getElementById('remHistTitle').textContent = (acc.name || 'Account') + ' — history';
            const cycles = (data.cycles || []).map(function (c) {
              return '<div class="opt-card"><strong>' + htmlEsc(c.status) + '</strong> · ' +
                htmlEsc(remMoney(c.remaining_amount)) + ' of ' + htmlEsc(remMoney(c.total_amount)) +
                '<div class="sub meta">Due ' + htmlEsc(String(c.due_date || '').slice(0, 10)) +
                (c.next_remind_at ? ' · next ' + htmlEsc(formatWorkspaceTime(c.next_remind_at)) : ' · no reminder scheduled') +
                '</div></div>';
            }).join('') || '<p class="meta">No cycles.</p>';
            const pays = (data.payments || []).map(function (p) {
              return '<div>' + htmlEsc(remMoney(p.amount)) + ' · ' + htmlEsc(p.status_after) +
                (p.method ? ' · ' + htmlEsc(p.method) : '') +
                '<div class="sub meta">' + htmlEsc(formatWorkspaceTime(p.recorded_at)) +
                (p.note ? ' · ' + htmlEsc(p.note) : '') + '</div></div>';
            }).join('') || '<p class="meta">No payments recorded.</p>';
            const logs = (data.logs || []).map(function (l) {
              return '<div class="' + (l.status === 'sent' ? 'log-ok' : l.status === 'failed' ? 'log-err' : '') + '">' +
                htmlEsc(l.status) + (l.skip_reason ? ' · ' + htmlEsc(l.skip_reason) : '') +
                (l.error ? ' · ' + htmlEsc(l.error) : '') +
                '<div class="sub meta">' + htmlEsc(formatWorkspaceTime(l.queued_at)) + '</div></div>';
            }).join('') || '<p class="meta">No reminder sends yet.</p>';
            document.getElementById('remHistBody').innerHTML =
              '<h3 style="margin:12px 0 6px;font-size:.95rem">Cycles</h3>' + cycles +
              '<h3 style="margin:14px 0 6px;font-size:.95rem">Payments</h3><div class="log-list">' + pays + '</div>' +
              '<h3 style="margin:14px 0 6px;font-size:.95rem">Send log</h3><div class="log-list">' + logs + '</div>';
            document.getElementById('remHistMeta').textContent = acc.phone || '';
            document.getElementById('remHistModal').hidden = false;
          }
        } catch (err) {
          status.textContent = err.message || 'Action failed';
          status.className = 'meta';
        }
      };

      remSyncTypeFields();

      loadMe();
      loadWelcomePreview();
      pollQr();
      setInterval(pollQr, 2500);
      setInterval(loadLeads, 15000);
    </script>`
  );
}
