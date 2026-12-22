import { SLIM_SCROLLBAR_CSS } from './uiScrollbar.js';

export function landingPageHtml() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>wbot — WhatsApp automation that never goes silent</title>
  <meta name="description" content="WhatsApp automation for Indian SMBs. Always-on replies, automatic failover protection, 30-minute human takeover, Udhaar reminders, and knowledge-base replies. Start free." />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&display=swap" rel="stylesheet" />
  <style>
    ${SLIM_SCROLLBAR_CSS}
    :root {
      --bg: #f3f6fb;
      --paper: #ffffff;
      --ink: #0b1220;
      --font: "Plus Jakarta Sans", Inter, ui-sans-serif, system-ui, sans-serif;
      --muted: #3d4d5c;
      --line: #d8e0ea;
      --wa: #25d366;
      --mint: #34d399;
      --deep: #090d16;
      --deep-2: #101826;
      --glass: rgba(255,255,255,.72);
      --shadow: 0 24px 60px rgba(15, 23, 42, .10);
      --radius: 22px;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; max-width: 100%; overflow-x: clip; }
    html { scroll-behavior: smooth; }
    body {
      font-family: var(--font);
      font-size: 16px;
      font-weight: 400;
      color: var(--ink);
      background:
        radial-gradient(900px 420px at 8% -10%, rgba(37,211,102,.18), transparent 55%),
        radial-gradient(700px 380px at 100% 0%, rgba(16,185,129,.10), transparent 50%),
        var(--bg);
      line-height: 1.6;
      -webkit-font-smoothing: antialiased;
      text-rendering: optimizeLegibility;
    }
    h1, h2, h3, .h2, .brand {
      font-family: var(--font);
      font-weight: 800;
      letter-spacing: -0.02em;
      line-height: 1.2;
      color: var(--ink);
    }
    a { color: inherit; }
    img, svg { max-width: 100%; display: block; }
    .wrap { width: min(1080px, calc(100% - 40px)); margin: 0 auto; min-width: 0; max-width: 100%; }
    .nav {
      position: sticky; top: 0; z-index: 40;
      backdrop-filter: blur(16px);
      background: color-mix(in srgb, var(--glass) 80%, transparent);
      border-bottom: 1px solid rgba(216,224,234,.7);
    }
    .nav-inner {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 12px 0; min-width: 0; position: relative;
    }
    .brand { display: flex; align-items: center; gap: 10px; font-weight: 800; letter-spacing: -.03em; text-decoration: none; min-width: 0; flex: 0 0 auto; }
    .mark { width: 34px; height: 34px; flex: 0 0 auto; }
    .nav-end { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1 1 auto; justify-content: flex-end; }
    .nav-links { display: flex; gap: 18px; align-items: center; flex-wrap: nowrap; margin-inline-end: 8px; }
    .nav-links a { text-decoration: none; color: var(--muted); font-size: .92rem; font-weight: 600; white-space: nowrap; }
    .nav-links a:hover { color: var(--ink); }
    .nav-login { text-decoration: none; color: var(--ink); font-size: .9rem; font-weight: 700; padding: 8px 10px; white-space: nowrap; }
    .nav-signup { color: #047857; }
    .nav-signup:hover { color: #065f46; }
    .nav-links a.nav-menu-signup { display: none; }
    .cta-short { display: none; }
    .menu-btn {
      display: none; width: 38px; height: 38px; padding: 0; margin: 0;
      border: 1px solid var(--line); border-radius: 11px; background: #fff;
      color: var(--ink); cursor: pointer; flex: 0 0 38px; align-self: center;
      place-content: center; place-items: center; line-height: 0; box-sizing: border-box;
    }
    .menu-btn svg { width: 18px; height: 14px; display: block; }
    .btn {
      display: inline-flex; align-items: center; justify-content: center; gap: 8px;
      border: 0; border-radius: 999px; padding: 11px 18px;
      font-family: var(--font); font-size: .95rem; font-weight: 700;
      letter-spacing: -0.01em;
      text-decoration: none; cursor: pointer; white-space: nowrap;
    }
    .btn-wa { background: linear-gradient(180deg, #3ee57d, var(--wa)); color: #053218; box-shadow: 0 8px 20px rgba(37,211,102,.28); }
    .btn-ghost { background: #fff; border: 1px solid var(--line); color: var(--ink); }
    .btn-dark { background: var(--ink); color: #fff; }
    .hero { padding: 28px 0 8px; }
    .hero-grid { display: grid; grid-template-columns: minmax(0, 1.08fr) minmax(280px, .92fr); gap: 28px; align-items: center; }
    .kicker {
      display: inline-flex; align-items: center; gap: 8px;
      background: #ecfdf3; color: #047857; border: 1px solid #bbf7d0;
      border-radius: 999px; padding: 6px 12px; font-size: .78rem; font-weight: 750;
    }
    h1 { margin: 14px 0 12px; font-size: clamp(2rem, 4.4vw, 3.35rem); line-height: 1.15; letter-spacing: -0.02em; font-weight: 800; }
    .lede { color: var(--muted); font-size: 1.05rem; line-height: 1.6; max-width: 540px; }
    .hero-cta { display: flex; gap: 10px; flex-wrap: wrap; margin: 18px 0 14px; }
    .trust { display: flex; gap: 8px; flex-wrap: wrap; color: var(--muted); font-size: .78rem; font-weight: 650; }
    .pill {
      display: inline-flex; align-items: center; gap: 6px;
      background: #fff; border: 1px solid var(--line); border-radius: 999px; padding: 6px 10px;
    }
    .dot { width: 7px; height: 7px; border-radius: 50%; background: var(--wa); box-shadow: 0 0 0 4px rgba(37,211,102,.18); }
    .stage { min-width: 0; display: flex; justify-content: center; }
    .phone-wrap { position: relative; width: min(320px, 100%); }
    .float-chip {
      position: absolute; z-index: 2; right: -8px; top: 72px;
      background: #ecfdf3; color: #047857; border: 1px solid #bbf7d0;
      border-radius: 12px; padding: 7px 10px; font-size: .7rem; font-weight: 750;
      box-shadow: 0 10px 24px rgba(15,23,42,.12); max-width: 150px; overflow-wrap: anywhere;
    }
    .phone {
      width: 100%; margin: 0 auto; background: #0e1620; border-radius: 36px;
      padding: 12px 10px 14px; box-shadow: var(--shadow), 0 0 0 1px #1f2c38;
      position: relative; min-width: 0;
    }
    .notch { width: 96px; height: 16px; margin: 2px auto 8px; background: #070b10; border-radius: 20px; }
    .screen { background: #0b141a; border-radius: 22px; padding: 10px 10px 12px; overflow: hidden; min-width: 0; }
    .wa-bar { display: flex; justify-content: space-between; gap: 8px; color: #d1fae5; font-size: .75rem; font-weight: 700; padding: 2px 2px 8px; min-width: 0; }
    .bubble { max-width: 92%; margin: 7px 0; padding: 8px 10px; border-radius: 14px; font-size: .78rem; line-height: 1.38; overflow-wrap: anywhere; word-break: break-word; }
    .in { background: #1f2c34; color: #eef6fb; border-bottom-left-radius: 4px; }
    .out { margin-left: auto; background: #005c4b; color: #e7fff6; border-bottom-right-radius: 4px; }
    .chip {
      display: inline-flex; align-items: center; gap: 6px; margin-top: 8px;
      border-radius: 999px; padding: 5px 9px; font-size: .68rem; font-weight: 750;
      overflow-wrap: anywhere; max-width: 100%;
    }
    .chip-ok { background: #163226; color: #86efac; }
    .chip-warn { background: #3a3018; color: #fbbf24; }
    .stat {
      display: inline-flex; align-items: center; gap: 6px; font-size: .72rem; font-weight: 700;
      background: #ecfdf3; color: #047857; border-radius: 999px; padding: 4px 8px; margin: 0 6px 10px 0;
      font-variant-numeric: tabular-nums;
    }
    .mini-chat { background: #0b141a; border-radius: 16px; padding: 12px; margin-top: 12px; min-width: 0; }
    .mini-chat .bubble { font-size: .76rem; }
    .preview { display: none; }
    .preview.on { display: block; animation: rise .35s ease; }
    @keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
    .section { padding: 52px 0; }
    .center { text-align: center; }
    .h2 { margin: 0 0 8px; font-size: clamp(1.6rem, 3vw, 2.2rem); letter-spacing: -0.02em; font-weight: 800; line-height: 1.22; }
    .sub { color: var(--muted); margin: 0 auto 28px; max-width: 640px; font-size: 1rem; line-height: 1.6; }
    .tabs { display: flex; gap: 8px; flex-wrap: wrap; justify-content: center; margin-bottom: 22px; }
    .tab {
      border: 1px solid var(--line); background: #fff; border-radius: 999px; padding: 9px 14px;
      font: inherit; font-weight: 700; cursor: pointer; color: var(--muted);
    }
    .tab.active { background: var(--ink); color: #fff; border-color: var(--ink); }
    .split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 22px; align-items: stretch; }
    .card {
      background: var(--paper); border: 1px solid var(--line); border-radius: var(--radius);
      padding: 24px; min-width: 0; box-shadow: 0 10px 30px rgba(15,23,42,.04); text-align: left;
    }
    .card h3 { margin: 0 0 8px; font-size: 1.15rem; font-weight: 700; letter-spacing: -0.02em; line-height: 1.25; }
    .card .sub { margin-left: 0; margin-right: 0; }
    .steps { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; }
    .step { min-width: 0; }
    .n {
      width: 36px; height: 36px; border-radius: 12px; display: grid; place-items: center;
      background: #ecfdf3; color: #047857; font-weight: 800; margin-bottom: 10px;
    }
    .arch { background: var(--deep); color: #e8eef4; padding: 64px 0; overflow-x: hidden; }
    .arch-inner {
      max-width: 1140px; width: 100%; margin-inline: auto; padding-inline: 24px;
      text-align: center; min-width: 0; box-sizing: border-box;
    }
    .arch-inner .h2 { margin-inline: auto; text-align: center; max-width: 38rem; color: #f3f6fb; }
    .arch .sub { color: #c5d0dc; text-align: center; margin-inline: auto; max-width: 40rem; }
    .pipe {
      display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 18px; margin-top: 32px;
      width: 100%; min-width: 0; text-align: left;
    }
    .node {
      background: linear-gradient(180deg, #151d2b, #0f1622); border: 1px solid #243044;
      border-radius: 18px; padding: 18px 16px; min-width: 0; overflow-wrap: anywhere;
    }
    .node strong { display: block; margin-bottom: 4px; }
    .node span { color: #93a4b5; font-size: .84rem; }
    .fail { color: #34d399; font-size: .78rem; font-weight: 750; margin-top: 10px; }
    .quotes { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 18px; }
    .quote-snip { margin-top: 12px; background: #0b141a; color: #d1fae5; border-radius: 14px; padding: 10px 12px; font-size: .78rem; overflow-wrap: anywhere; }
    .avatar {
      width: 36px; height: 36px; border-radius: 50%; display: grid; place-items: center;
      font-weight: 800; color: #053218; background: #bbf7d0; flex: 0 0 auto;
    }
    .who { display: flex; gap: 10px; align-items: center; margin-bottom: 10px; }
    .billing {
      display: inline-flex; align-items: center; gap: 10px; background: #fff; border: 1px solid var(--line);
      border-radius: 999px; padding: 6px 8px 6px 14px; margin: 0 auto 24px;
    }
    .switch { position: relative; width: 44px; height: 26px; }
    .switch input { opacity: 0; width: 0; height: 0; }
    .slider { position: absolute; inset: 0; background: #d1d5db; border-radius: 999px; cursor: pointer; }
    .slider:before { content: ""; position: absolute; height: 20px; width: 20px; left: 3px; top: 3px; background: #fff; border-radius: 50%; transition: .2s; }
    .switch input:checked + .slider { background: var(--wa); }
    .switch input:checked + .slider:before { transform: translateX(18px); }
    .save { background: #ecfdf3; color: #047857; border-radius: 999px; padding: 3px 8px; font-size: .72rem; font-weight: 800; }
    .plans { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 20px; align-items: stretch; text-align: left; }
    .plan { position: relative; display: flex; flex-direction: column; text-align: left; overflow: visible; padding-top: 26px; }
    .plan.featured { border-color: #10b981; box-shadow: 0 16px 40px rgba(16,185,129,.16); }
    .pop {
      position: absolute; top: 14px; right: 14px; background: var(--ink); color: #fff;
      font-size: .7rem; font-weight: 800; padding: 5px 10px; border-radius: 999px;
      line-height: 1; white-space: nowrap; z-index: 1;
    }
    .plan.featured h3 { padding-right: 108px; }
    .price {
      font-size: 1.85rem; font-weight: 800; letter-spacing: -0.02em; margin: 10px 0 4px;
      line-height: 1.15; text-align: left; font-variant-numeric: tabular-nums;
    }
    .price small { font-size: .82rem; color: var(--muted); font-weight: 600; display: inline; font-variant-numeric: tabular-nums; }
    .trial { font-size: .82rem; color: #047857; font-weight: 700; margin: 0 0 8px; font-variant-numeric: tabular-nums; }
    .setup-fee { font-size: .82rem; color: var(--muted); font-weight: 600; margin: 0 0 8px; font-variant-numeric: tabular-nums; }
    .pricing-note { font-size: .84rem; color: var(--muted); margin: 18px auto 0; max-width: 640px; line-height: 1.5; }
    .plan ul {
      list-style: none; margin: 12px 0 18px; padding: 0; color: var(--muted);
      text-align: left; flex: 1 1 auto;
    }
    .plan li {
      display: flex; gap: 10px; align-items: flex-start; text-align: left;
      margin: 0 0 11px; line-height: 1.6; font-size: .95rem; overflow-wrap: anywhere;
    }
    .plan li::before {
      content: "✓"; flex: 0 0 1.1em; color: #059669; font-weight: 800; line-height: 1.35;
    }
    .plan .btn { width: 100%; margin-top: auto; }
    .faq { max-width: 760px; margin: 0 auto; }
    details { background: #fff; border: 1px solid var(--line); border-radius: 16px; padding: 14px 16px; margin: 8px 0; min-width: 0; }
    summary { cursor: pointer; font-weight: 700; letter-spacing: -0.02em; overflow-wrap: anywhere; }
    details p { margin: 10px 0 0; color: var(--muted); font-size: .98rem; line-height: 1.6; }
    .tab { font-family: var(--font); }
    .foot {
      background: var(--deep); color: #e4edf6; padding: 56px 0 28px;
      font-family: var(--font);
    }
    .foot .h2 { color: #fff; }
    .foot-grid { display: grid; grid-template-columns: 1.5fr 1.4fr .9fr; gap: 24px; min-width: 0; }
    .foot a { color: #9fd4ff; text-decoration: none; }
    .foot p { min-width: 0; overflow-wrap: anywhere; }
    .legal-links { display: flex; flex-direction: column; gap: 8px; margin-top: 8px; }
    .foot-cta, .foot-col, .foot-legal, .foot-menu { min-width: 0; }
    .foot-menu { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    a.btn.btn-wa.foot-trial {
      background: #22c55e !important;
      background-image: none !important;
      color: #052e16 !important;
      box-shadow: none !important;
      filter: none !important;
      text-shadow: none !important;
      font-weight: 800;
      -webkit-font-smoothing: antialiased;
    }
    .foot-login { margin: 0; }
    .copy-bar {
      display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap;
      border-top: 1px solid #243044; margin-top: 28px; padding-top: 18px;
      color: #7d8fa3; font-size: .82rem;
    }
    .legal-page { padding: 36px 0 72px; }
    .legal-page .card { max-width: 800px; margin: 0 auto; padding: 32px 28px; }
    .legal-page h1 { font-size: 1.8rem; }
    .legal-page h2 { font-size: 1.05rem; margin: 22px 0 8px; }
    .legal-page p, .legal-page li { color: var(--muted); overflow-wrap: anywhere; }
    .legal-page ul { padding-left: 18px; }
    @media (max-width: 980px) {
      .pipe { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    }
    @media (max-width: 900px) {
      .hero-grid, .split, .steps, .quotes, .plans, .foot-grid { grid-template-columns: 1fr; }
      .nav-links { gap: 12px; }
      .nav-links a { font-size: .86rem; }
      h1 { font-size: 2.05rem; }
      .hero { padding: 20px 0 8px; }
      .plan.featured h3 { padding-right: 0; }
      .pop { position: static; display: inline-flex; margin-bottom: 8px; }
    }
    @media (max-width: 768px) {
      html, body, .nav, .hero { overflow-x: clip; }
      .wrap { width: calc(100% - 32px); }
      .nav-inner { padding: 8px 0; gap: 8px; flex-wrap: nowrap; }
      .brand { font-size: 1.02rem; gap: 8px; }
      .mark { width: 30px; height: 30px; }
      .nav-end { gap: 6px; flex: 0 0 auto; }
      .nav-login { padding: 8px 8px; font-size: .86rem; }
      .nav-cta { padding: 8px 12px; font-size: .82rem; }
      .cta-full { display: none; }
      .cta-short { display: inline; }
      .menu-btn { display: inline-flex; }
      .nav-links {
        display: none; position: absolute; top: calc(100% + 6px); left: 0; right: 0;
        flex-direction: column; align-items: stretch; gap: 2px;
        background: #fff; border: 1px solid var(--line); border-radius: 16px;
        padding: 8px; box-shadow: 0 16px 40px rgba(15,23,42,.12); z-index: 50;
      }
      .nav-links a { padding: 11px 12px; border-radius: 12px; font-size: .92rem; }
      .nav-links a:hover { background: #f3f6fb; }
      .nav-links.open { display: flex; }
      .nav-signup { display: none; }
      .nav-links a.nav-menu-signup { display: block; color: #047857; font-weight: 700; border-top: 1px solid var(--line); border-radius: 0 0 12px 12px; margin-top: 4px; }
      .hero { padding: 16px 0 10px; }
      .hero-grid { gap: 18px; }
      .kicker { font-size: .72rem; padding: 5px 10px; max-width: 100%; overflow-wrap: anywhere; }
      h1 { font-size: 1.72rem; line-height: 1.16; letter-spacing: -.035em; margin: 12px 0 10px; }
      .lede { font-size: .95rem; line-height: 1.5; max-width: none; }
      .hero-cta {
        display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin: 16px 0 12px;
      }
      .hero-cta .btn { width: 100%; padding: 12px 12px; font-size: .9rem; }
      .hero-cta .btn-wa { grid-column: 1 / -1; }
      .trust { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
      .trust .pill {
        justify-content: center; font-size: .72rem; padding: 7px 10px;
        white-space: nowrap; min-width: 0;
      }
      .trust .pill:last-child { grid-column: 1 / -1; }
      .stage { margin-top: 4px; }
      .phone-wrap { width: min(100%, 340px); }
      .float-chip {
        right: 10px; top: 54px; max-width: min(148px, 48%); font-size: .64rem;
        padding: 6px 8px; line-height: 1.25;
      }
      .phone { border-radius: 28px; padding: 10px 8px 12px; }
      .screen { padding: 10px 9px 12px; border-radius: 20px; }
      .bubble { font-size: .74rem; line-height: 1.35; padding: 8px 9px; }
      .foot-grid { grid-template-columns: 1fr; gap: 22px; }
      .foot-cta, .foot-menu, .foot-legal { grid-column: 1 / -1; }
      .foot-menu { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
      .foot .hero-cta {
        display: flex; flex-direction: column; align-items: stretch;
        gap: 16px; margin: 20px 0 4px;
      }
      .foot .hero-cta .btn { width: 100%; grid-column: auto; }
      a.btn.btn-wa.foot-trial {
        background: #22c55e !important;
        background-image: none !important;
        color: #052e16 !important;
        box-shadow: none !important;
        filter: none !important;
        text-shadow: none !important;
      }
      .foot-login {
        padding: 12px 16px; margin: 0;
        box-sizing: border-box;
      }
      .foot-legal { text-align: center; }
      .foot-legal .legal-links { align-items: center; }
    }
    @media (max-width: 560px) {
      .pipe { grid-template-columns: minmax(0, 1fr); }
      .wrap { width: calc(100% - 32px); }
      .arch-inner { padding-inline: 16px; }
      .trust .pill { white-space: normal; text-align: center; line-height: 1.25; }
    }
  </style>
</head>
<body>
  <header class="nav">
    <div class="wrap nav-inner">
      <a class="brand" href="/">
        <svg class="mark" viewBox="0 0 36 36" aria-hidden="true">
          <rect width="36" height="36" rx="10" fill="#0b1220"/>
          <path d="M9 18c0-5 4-9 9-9s9 4 9 9-4 9-9 9h-1.2L12 31l1.4-4.2C10.6 25 9 21.7 9 18z" fill="#25d366"/>
          <circle cx="15" cy="18" r="1.2" fill="#053218"/>
          <circle cx="18" cy="18" r="1.2" fill="#053218"/>
          <circle cx="21" cy="18" r="1.2" fill="#053218"/>
        </svg>
        wbot
      </a>
      <div class="nav-end">
        <nav class="nav-links" id="navLinks">
          <a href="#features">Product</a>
          <a href="#how">Setup</a>
          <a href="#pricing">Pricing</a>
          <a href="#faq">FAQ</a>
          <a class="nav-menu-signup" href="/register">Sign up</a>
        </nav>
        <a class="nav-login" href="/login">Login</a>
        <a class="nav-login nav-signup" href="/register">Sign up</a>
        <a class="btn btn-wa nav-cta" href="/register"><span class="cta-full">Start 7-day trial</span><span class="cta-short">Start trial</span></a>
        <button class="menu-btn" id="menuBtn" type="button" aria-label="Open menu" aria-expanded="false">
          <svg viewBox="0 0 18 14" aria-hidden="true" focusable="false">
            <path d="M1 2h16M1 7h16M1 12h16" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
    </div>
  </header>

  <section class="hero">
    <div class="wrap hero-grid">
      <div>
        <span class="kicker">WhatsApp automation for Indian SMBs · always-on replies</span>
        <h1>Your WhatsApp assistant that keeps talking — even when one engine stalls.</h1>
        <p class="lede">Knowledge-base replies, Udhaar reminders, and human takeover — with Automatic Failover Protection so customers never hit a silent gap. Use your own credentials or managed usage.</p>
        <div class="hero-cta">
          <a class="btn btn-wa" href="/register">Start 7-day trial</a>
          <a class="btn btn-ghost" href="/login">Client login</a>
          <a class="btn btn-ghost" href="#how">See how it works</a>
        </div>
        <div class="trust">
          <span class="pill"><span class="dot"></span> 7 days free trial</span>
          <span class="pill">Your credentials or managed usage</span>
          <span class="pill">30m human takeover</span>
        </div>
      </div>
      <div class="stage">
        <div class="phone-wrap">
          <div class="float-chip">Backup engine · 1.8s</div>
          <div class="phone" aria-hidden="true">
            <div class="notch"></div>
            <div class="screen">
              <div class="wa-bar"><span>Vilasa Homes</span><span>Online</span></div>
              <div class="preview on" data-preview="kb">
                <div class="bubble in">2BHK near Baner — site visit this Sunday?</div>
                <div class="bubble out">Namaste! Sunday 12:00 is open. Covered parking included — shall I lock it?</div>
                <div class="chip chip-ok">Instant reply · backup engaged</div>
              </div>
              <div class="preview" data-preview="udhaar">
                <div class="bubble out">Hi Ravi, ₹4,500 is pending (due 15 Dec). Pay when you can — we’ll mark it instantly.</div>
                <div class="bubble in">Paid 2500</div>
                <div class="bubble out">Partial noted. Remaining ₹2,000 until the cycle is paid.</div>
                <div class="chip chip-ok">{name} · {remaining} · {due_date}</div>
              </div>
              <div class="preview" data-preview="human">
                <div class="bubble in">Can someone call me?</div>
                <div class="bubble out">This is Ankit from the desk — calling you in 2 minutes.</div>
                <div class="chip chip-warn">Paused 30m · Manual reply</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <section class="section" id="features">
    <div class="wrap">
      <div class="center">
        <h2 class="h2">Built around how Indian teams actually use WhatsApp</h2>
        <p class="sub">Switch the tabs. Each preview is a real wbot flow — not a stock illustration.</p>
      </div>
      <div class="tabs" role="tablist">
        <button class="tab active" type="button" data-tab="kb">Knowledge-base AI</button>
        <button class="tab" type="button" data-tab="udhaar">Udhaar reminders</button>
        <button class="tab" type="button" data-tab="human">Human takeover</button>
        <button class="tab" type="button" data-tab="byok">Always-on replies</button>
      </div>
      <div class="split">
        <article class="card" id="featureCopy">
          <span class="stat" id="featureStat">Owner alert · 24×7</span>
          <h3>24×7 knowledge-base assistant</h3>
          <p class="sub" style="margin:0">Upload FAQs, menus, and price notes. Instant service menus, owner lead alerts, and replies in English, Hindi, or Hinglish from your own copy — not a generic chatbot.</p>
        </article>
        <article class="card">
          <span class="stat">Live snippet</span>
          <h3 id="featureVisTitle">Site-visit lock</h3>
          <div class="mini-chat" id="featureVis">
            <div class="bubble in">Sunday 12pm. Parking?</div>
            <div class="bubble out">Covered parking included. Slot locked — owner notified.</div>
          </div>
        </article>
      </div>
    </div>
  </section>

  <section class="section" id="how" style="padding-top:8px">
    <div class="wrap">
      <div class="center">
        <h2 class="h2">Live in four steps</h2>
        <p class="sub">Register now. WhatsApp QR stays pending until an admin activates the number — so inboxes stay controlled.</p>
      </div>
      <div class="steps">
        <div class="card step"><div class="n">1</div><h3>Create workspace</h3><p class="sub" style="margin:0">Phone + password, workspace country &amp; timezone, and your starter trial or paid plan.</p></div>
        <div class="card step"><div class="n">2</div><h3>Install &amp; activate</h3><p class="sub" style="margin:0">Our development team installs and activates your system, configuring your workspace, knowledge base, and limits.</p></div>
        <div class="card step"><div class="n">3</div><h3>Scan QR</h3><p class="sub" style="margin:0">One linked WhatsApp per tenant. Admin activates linking so you don’t expose QR by accident.</p></div>
        <div class="card step"><div class="n">4</div><h3>Go live</h3><p class="sub" style="margin:0">AI replies, 30-min human takeover, and reminders or outreach once enabled on your plan.</p></div>
      </div>
    </div>
  </section>

  <section class="arch" id="engine">
    <div class="arch-inner">
      <h2 class="h2">Always-on replies — Multi-Engine Backup, not a single point of failure</h2>
      <p class="sub">Automatic Failover Protection keeps every conversation moving. If the primary engine stalls, a healthy backup continues the chat in seconds. Use your own credentials or managed usage.</p>
      <div class="pipe">
        <div class="node"><strong>Primary Response Engine</strong><span>Answers first from your knowledge base</span><div class="fail">Preferred engine leads</div></div>
        <div class="node"><strong>Instant Backup Engine</strong><span>Picks up if the primary goes quiet</span><div class="fail">Continues in seconds</div></div>
        <div class="node"><strong>Smart Load Recovery</strong><span>Busy moments switch to a healthy engine</span><div class="fail">No silent customer wait</div></div>
        <div class="node"><strong>Always-On Continuity</strong><span>The thread stays professional end to end</span><div class="fail">No downtime gap</div></div>
      </div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="center">
        <h2 class="h2">Teams that need WhatsApp to actually convert</h2>
        <p class="sub">Same product surfaces we ship: leads, reminders, and owner alerts — not imaginary logos.</p>
      </div>
      <div class="quotes">
        <article class="card">
          <div class="who"><div class="avatar">VH</div><div><strong>Site-visit desks</strong><div class="sub" style="margin:0">Property inquiries after hours</div></div></div>
          <span class="stat">Lead captured</span>
          Menu flows + knowledge base lock the visit; owner alert fires when a phone is shared.
          <div class="quote-snip">Sunday 12:00 reserved · owner pinged</div>
        </article>
        <article class="card">
          <div class="who"><div class="avatar">RK</div><div><strong>Retail Udhaar</strong><div class="sub" style="margin:0">Running balances</div></div></div>
          <span class="stat">Due 15 Dec</span>
          Optional due date, {remaining} in the template, partial pay — reminders stop when the cycle is marked paid.
          <div class="quote-snip">Hi Ravi, remaining ₹2,000 (due {due_date})</div>
        </article>
        <article class="card">
          <div class="who"><div class="avatar">AG</div><div><strong>Service agencies</strong><div class="sub" style="margin:0">Human + AI mix</div></div></div>
          <span class="stat">Paused 30m</span>
          Reply from WhatsApp Web and AI steps aside for that chat only. Reminders still send.
          <div class="quote-snip">Paused 30m · Manual reply</div>
        </article>
      </div>
    </div>
  </section>

  <section class="section" id="pricing" style="padding-top:8px">
    <div class="wrap center">
      <h2 class="h2">Simple INR plans. Features match real workspaces.</h2>
      <p class="sub">Starter is a 7-day free trial of a real workspace (1 number, 50 messages to try live replies). Growth includes 1,000 messages / month. Business includes 4,000 / month, with higher limits available when you need them.</p>
      <div class="billing">
        <span>Monthly</span>
        <label class="switch"><input id="billYear" type="checkbox" /><span class="slider"></span></label>
        <span>Yearly</span>
        <span class="save" id="saveBadge">Save ~20%</span>
      </div>
      <div class="plans">
        <article class="card plan">
          <h3>Starter</h3>
          <p class="sub" style="margin:0">Solo founders · test the inbox</p>
          <div class="price">7 days free trial</div>
          <p class="trial">Then upgrade to Growth or Business. No card required to start.</p>
          <ul>
            <li>1 WhatsApp number (admin-activated QR)</li>
            <li>Knowledge-base replies</li>
            <li>Your own credentials or managed usage</li>
            <li>30-minute human takeover</li>
            <li>50 messages included during the 7-day trial</li>
          </ul>
          <a class="btn btn-ghost" href="/register?plan=trial">Start 7-day trial</a>
        </article>
        <article class="card plan featured">
          <span class="pop">Most popular</span>
          <h3>Growth</h3>
          <p class="sub" style="margin:0">Active shops &amp; agencies</p>
          <div class="price" data-plan="growth">₹999 <small>/ mo</small></div>
          <p class="setup-fee">+ ₹5,000 one-time setup &amp; installation fee</p>
          <ul>
            <li>Everything in Starter, billed monthly</li>
            <li>First-time workspace setup &amp; guided onboarding</li>
            <li>1,000 messages / month included</li>
            <li>Recurring &amp; Udhaar reminders with due dates</li>
            <li>Throttled B2B outreach campaigns</li>
            <li>Priority Automatic Failover Protection</li>
            <li>Owner lead alerts</li>
          </ul>
          <a class="btn btn-wa" href="/register?plan=growth">Choose Growth</a>
        </article>
        <article class="card plan">
          <h3>Business</h3>
          <p class="sub" style="margin:0">Multi-number teams</p>
          <div class="price" data-plan="business">₹2,499 <small>/ mo</small></div>
          <p class="setup-fee">+ ₹5,000 one-time setup &amp; installation fee</p>
          <ul>
            <li>Multiple workspaces / WhatsApp sessions</li>
            <li>4,000 messages / month included</li>
            <li>Custom message limits available — raise monthly capacity as the business grows, with pricing adjusted to match</li>
            <li>Full Multi-Engine Backup across every chat</li>
            <li>CRM-style lead export &amp; dedicated first-time setup/onboarding</li>
          </ul>
          <a class="btn btn-dark" href="/register?plan=business">Talk to us · register</a>
        </article>
      </div>
      <p class="pricing-note">The ₹5,000 setup &amp; installation fee is charged once at initial onboarding for paid plans and does not recur monthly.</p>
    </div>
  </section>

  <section class="section" id="faq">
    <div class="wrap">
      <div class="center">
        <h2 class="h2">Straight answers</h2>
      </div>
      <div class="faq">
        <details open>
          <summary>Will this get our WhatsApp banned?</summary>
          <p>wbot is built for 1:1 business chat: typing delays, throttled outreach batches, and a human-takeover pause so the bot does not talk over you. We do not blast unrestricted spam. Outreach is admin-gated and rate-limited. Ban risk always depends on how you message — we keep the product on the safe side of Meta’s business-use patterns.</p>
        </details>
        <details>
          <summary>Can we use our own credentials or managed usage?</summary>
          <p>On Setup you can save your own reply-engine credentials, or run on managed usage. Clearing one slot does not wipe the others. Own-credential usage is billed by your provider with no markup from us. No credentials? Managed credits apply, subject to your workspace quota.</p>
        </details>
        <details>
          <summary>What is 30-minute human takeover?</summary>
          <p>When you send a real message from the linked phone or WhatsApp Web, AI auto-replies pause for that chat for 30 minutes (configurable). Bot, reminder, and bulk sends do not trigger the pause. Type start/resume in the chat, or wait for the timer.</p>
        </details>
        <details>
          <summary>Hindi, Hinglish, English?</summary>
          <p>Replies follow your knowledge base and customer language. Templates and menus are yours — including Devanagari.</p>
        </details>
        <details>
          <summary>What does the 7-day free trial include?</summary>
          <p>Starter is a 7-day free trial of a real workspace: knowledge-base replies, your credentials or managed usage, 30-minute human takeover, one WhatsApp number, and 50 messages to try live replies. After 7 days, Growth (1,000 messages / month) or Business (4,000 / month, with custom limits available) unlocks reminders, outreach, and extra capacity. See Terms for subscription details.</p>
        </details>
        <details>
          <summary>How long to go live?</summary>
          <p>Workspace in a minute. Paste knowledge, add keys, request QR. WhatsApp linking waits for admin activation, then you are live. Reminders and bulk stay off until those features are enabled on the tenant.</p>
        </details>
      </div>
    </div>
  </section>

  <footer class="foot">
    <div class="wrap">
      <div class="foot-grid">
        <div class="foot-cta">
          <h2 class="h2" style="color:#fff">Stop losing WhatsApp conversations to silent models.</h2>
          <p class="sub">Create a workspace, connect one number, and let always-on replies plus human takeover keep the thread professional.</p>
          <div class="hero-cta">
            <a class="btn btn-wa foot-trial" href="/register">Start 7-day trial</a>
            <a class="btn btn-ghost foot-login" href="/login" style="background:#182433;color:#fff;border-color:#243044">Login</a>
          </div>
        </div>
        <div class="foot-menu">
        <div class="foot-col">
          <strong>Product</strong>
          <div class="legal-links">
            <a href="/#features">Capabilities</a>
            <a href="/#pricing">Pricing</a>
            <a href="/demo">Website demo</a>
          </div>
        </div>
        <div class="foot-col">
          <strong>Account</strong>
          <div class="legal-links">
            <a href="/login">Client login</a>
            <a href="/register">Register</a>
            <a href="/operator">Operator</a>
          </div>
        </div>
        </div>
        <div class="foot-legal">
          <strong>Legal</strong>
          <div class="legal-links">
            <a href="/privacy">Privacy Policy</a>
            <a href="/terms">Terms and Conditions</a>
          </div>
        </div>
      </div>
      <div class="copy-bar">
        <span>© 2026 GS AI Solutions. All rights reserved.</span>
        <span>wbot · One WhatsApp per workspace</span>
      </div>
    </div>
  </footer>

  <script>
    (function () {
      var copies = {
        kb: {
          title: '24×7 knowledge-base assistant',
          body: 'Upload FAQs, menus, and price notes. Instant service menus, owner lead alerts, and replies in English, Hindi, or Hinglish from your own copy.',
          stat: 'Owner alert · 24×7',
          vis: 'Site-visit lock',
          html: '<div class="bubble in">Sunday 12pm. Parking?</div><div class="bubble out">Covered parking included. Slot locked — owner notified.</div>'
        },
        udhaar: {
          title: 'Udhaar & recurring reminders',
          body: 'Monthly or every-N-days schedules, optional due date, {name} {remaining} {due_date}. Paid stops that cycle immediately.',
          stat: 'Due-date tracking',
          vis: 'Balance reminder',
          html: '<div class="bubble out">Hi Ravi, remaining ₹2,000 (due 15 Dec).</div><div class="bubble in">Paid 2500</div>'
        },
        human: {
          title: 'Smart 30-minute human takeover',
          body: 'A manual message from phone or WhatsApp Web pauses AI on that chat for 30 minutes. Reminders and bulk still send.',
          stat: 'Paused 30m',
          vis: 'Manual reply',
          html: '<div class="bubble out">Calling you in 2 minutes.</div><div class="chip chip-warn">Paused 30m · Manual reply</div>'
        },
        byok: {
          title: 'Always-on replies, your way',
          body: 'Use your own credentials or managed usage. Automatic Failover Protection switches to a healthy backup engine so a stall never leaves the customer hanging.',
          stat: 'Multi-Engine Backup',
          vis: 'Automatic Failover Protection',
          html: '<div class="bubble out">Sunday 12:00 reserved.</div><div class="chip chip-ok">Primary stalled · backup replied</div>'
        }
      };
      var tabs = document.querySelectorAll('.tab');
      var copyH = document.querySelector('#featureCopy h3');
      var copyP = document.querySelector('#featureCopy p');
      var copyStat = document.getElementById('featureStat');
      var visTitle = document.getElementById('featureVisTitle');
      var vis = document.getElementById('featureVis');
      tabs.forEach(function (tab) {
        tab.onclick = function () {
          tabs.forEach(function (t) { t.classList.remove('active'); });
          tab.classList.add('active');
          var id = tab.getAttribute('data-tab');
          document.querySelectorAll('.preview').forEach(function (p) {
            p.classList.toggle('on', p.getAttribute('data-preview') === id || (id === 'byok' && p.getAttribute('data-preview') === 'kb'));
          });
          var c = copies[id] || copies.kb;
          copyH.textContent = c.title;
          copyP.textContent = c.body;
          copyStat.textContent = c.stat;
          visTitle.textContent = c.vis;
          vis.innerHTML = c.html;
        };
      });
      var yearly = document.getElementById('billYear');
      var badge = document.getElementById('saveBadge');
      function renderPrices() {
        var y = yearly.checked;
        var map = {
          growth: y ? '₹799' : '₹999',
          business: y ? '₹1,999' : '₹2,499'
        };
        document.querySelectorAll('.price[data-plan]').forEach(function (el) {
          var key = el.getAttribute('data-plan');
          el.innerHTML = map[key] + ' <small>/ mo' + (y ? ' billed yearly' : '') + '</small>';
        });
        badge.style.opacity = y ? '1' : '.45';
      }
      yearly.onchange = renderPrices;
      renderPrices();
      var btn = document.getElementById('menuBtn');
      var links = document.getElementById('navLinks');
      function closeMenu() {
        links.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
      }
      btn.onclick = function () {
        var open = links.classList.toggle('open');
        btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      };
      links.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', closeMenu); });
      window.addEventListener('resize', function () {
        if (window.innerWidth > 768) closeMenu();
      });
    })();
  </script>
</body>
</html>`;
}

function legalShell(title, inner) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${title} — wbot · GS AI Solutions</title>
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Plus+Jakarta+Sans:ital,wght@0,400;0,500;0,600;0,700;0,800;1,400&display=swap" rel="stylesheet" />
  <style>
    ${SLIM_SCROLLBAR_CSS}
    :root { --bg:#f3f6fb; --ink:#0b1220; --muted:#3d4d5c; --line:#d8e0ea; --wa:#25d366; --deep:#090d16; --font:"Plus Jakarta Sans", Inter, ui-sans-serif, system-ui, sans-serif; }
    * { box-sizing: border-box; }
    html, body { margin: 0; max-width: 100%; overflow-x: hidden; }
    body { font-family: var(--font); font-size: 16px; background: var(--bg); color: var(--ink); line-height: 1.6; -webkit-font-smoothing: antialiased; }
    .nav { background: #fff; border-bottom: 1px solid var(--line); }
    .wrap { width: min(800px, calc(100% - 32px)); margin: 0 auto; padding: 16px 0; min-width: 0; }
    .brand { display: inline-flex; align-items: center; gap: 8px; font-weight: 800; letter-spacing: -0.02em; text-decoration: none; color: var(--ink); }
    article { background: #fff; border: 1px solid var(--line); border-radius: 22px; padding: 28px 24px; margin: 24px 0 48px; min-width: 0; }
    h1 { font-size: 1.7rem; font-weight: 800; letter-spacing: -0.02em; line-height: 1.2; margin: 0 0 8px; }
    h2 { font-size: 1.05rem; font-weight: 700; letter-spacing: -0.02em; line-height: 1.25; margin: 22px 0 8px; color: var(--ink); }
    p, li { color: var(--muted); overflow-wrap: anywhere; line-height: 1.6; }
    ul { padding-left: 18px; }
    .meta { color: #7a8794; font-size: .85rem; margin: 0 0 18px; }
    footer { color: #7d8fa3; font-size: .82rem; padding-bottom: 28px; }
    footer a { color: #2563eb; }
  </style>
</head>
<body>
  <header class="nav"><div class="wrap"><a class="brand" href="/">← wbot</a></div></header>
  <div class="wrap"><article>${inner}</article>
  <footer>© 2026 GS AI Solutions. All rights reserved. · <a href="/privacy">Privacy Policy</a> · <a href="/terms">Terms and Conditions</a></footer>
  </div>
</body>
</html>`;
}

export function privacyPageHtml() {
  return legalShell(
    'Privacy Policy',
    `<h1>Privacy Policy</h1>
    <p class="meta">Last updated: 8 December 2026 · wbot is operated by GS AI Solutions.</p>
    <p>This policy explains how we handle account data, WhatsApp messages processed by wbot, and optional reply-engine credentials you choose to store.</p>
    <h2>What we collect</h2>
    <p>We store the information you provide to run the workspace: business name, phone, optional email, knowledge-base text, reminder records, lead logs, and usage counters (messages and managed credits). WhatsApp content is processed to generate replies, reminders, and outreach that you configure.</p>
    <h2>Your own credentials</h2>
    <p>If you save your own reply-engine credentials, they are stored encrypted for your workspace and used only to generate replies on your behalf. We do not sell credentials. Clearing a slot removes that engine’s workspace credential without exposing the secret in the dashboard. Platform-managed credentials stay on the server and are never shown to other workspaces.</p>
    <h2>WhatsApp messaging</h2>
    <p>You control what is sent from the linked number. Human takeover pauses AI auto-replies for 30 minutes when you message from the phone or WhatsApp Web. You remain responsible for complying with WhatsApp/Meta policies and applicable law for every outbound message, including reminders and bulk outreach.</p>
    <h2>Retention</h2>
    <p>Workspace data is kept while the tenant account is active so chats, reminders, and quotas continue to work. You may request deletion of a tenant; we then remove or anonymise stored keys, knowledge, and logs except records we must keep for security, billing disputes, or law. Server logs may retain limited operational metadata for a short period.</p>
    <h2>Sharing</h2>
    <p>We share data with infrastructure providers (hosting, database, WhatsApp connectivity, and the reply engines you or the platform select) solely to operate wbot. We do not sell personal data.</p>
    <h2>Contact</h2>
    <p>Questions: use your workspace dashboard or the operator contact on GS AI Solutions. The public site is provided at the wbot domain you were given.</p>`
  );
}

export function termsPageHtml() {
  return legalShell(
    'Terms and Conditions',
    `<h1>Terms and Conditions</h1>
    <p class="meta">Last updated: 8 December 2026 · wbot by GS AI Solutions.</p>
    <p>By creating a workspace or using wbot you agree to these terms.</p>
    <h2>The service</h2>
    <p>wbot is software that helps a business reply on WhatsApp using a knowledge base, optional own credentials or managed usage, reminders, and gated outreach. One WhatsApp number is linked per Starter workspace unless a Business plan enables additional sessions. WhatsApp QR linking may wait for administrator activation.</p>
    <h2>7-day free trial</h2>
    <p>Starter is a 7-day free trial of a live workspace (knowledge-base replies, your credentials or managed usage, 30-minute human takeover, default message and usage quotas). The trial is for evaluation. After 7 days, continued use of paid features (including Growth reminders/outreach or Business multi-session capacity) requires an active paid plan. GS AI Solutions may pause WhatsApp, reminders, or managed credits if the trial or subscription lapses. Own-credential usage during the trial is billed by your provider, not by us.</p>
    <h2>Subscriptions</h2>
    <p>Growth and Business fees are shown in INR on the pricing page (monthly or yearly). Feature flags on the workspace (reminders, bulk outreach, extra quotas) match the plan we activate. Quotas (for example 1,000 messages / month and managed usage credits on Starter) are enforced in product. Unused quotas do not automatically roll over unless we say so in writing.</p>
    <h2>WhatsApp responsibility</h2>
    <p>You must not use wbot to spam, scrape, or violate WhatsApp, Meta, or telecom rules. Outreach is throttled and admin-gated; you still choose recipients and copy. Bans, blocks, or number quality issues arising from your messaging are your responsibility. We may suspend workspaces that harm the platform or other tenants.</p>
    <h2>Automated replies and credentials</h2>
    <p>Automated replies can be wrong. You are responsible for reviewing high-stakes messages. If you supply your own credentials, you must have the right to use them; provider outages and Automatic Failover Protection are described in the product but not guaranteed as 100% uptime.</p>
    <h2>Limitation</h2>
    <p>To the extent allowed by law, GS AI Solutions is not liable for lost profits, WhatsApp bans, or third-party usage charges. The service is provided as available. These terms are governed by the laws of India unless a mandatory local rule applies.</p>
    <h2>Changes</h2>
    <p>We may update these terms; the date above will change. Continued use after an update constitutes acceptance. For privacy details see the <a href="/privacy">Privacy Policy</a>.</p>`
  );
}
