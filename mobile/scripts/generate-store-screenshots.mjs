#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, "../..");
const outDir = path.resolve(__dirname, "../store-assets/ios-6.9");
const outDir63 = path.resolve(__dirname, "../store-assets/ios-6.3");
const tmpDir = "/tmp/tallyback-store-screens";
const chromeProfileDir = "/tmp/tallyback-chrome-profile";
const chromePath = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const sharp = require(path.join(repoRoot, "node_modules/sharp"));

fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(outDir63, { recursive: true });
fs.mkdirSync(tmpDir, { recursive: true });
fs.mkdirSync(chromeProfileDir, { recursive: true });

const STATUS_BAR_SVG = `
  <div class="status-bar">
    <span class="status-time">9:41</span>
    <div class="dynamic-island"></div>
    <div class="status-icons">
      <svg width="15" height="10" viewBox="0 0 15 10" fill="none" aria-hidden="true">
        <rect x="0.5" y="6.5" width="2.4" height="3.5" rx="0.8" fill="#181816"/>
        <rect x="4.2" y="4.5" width="2.4" height="5.5" rx="0.8" fill="#181816"/>
        <rect x="7.9" y="2.5" width="2.4" height="7.5" rx="0.8" fill="#181816"/>
        <rect x="11.6" y="0.5" width="2.4" height="9.5" rx="0.8" fill="#181816"/>
      </svg>
      <svg width="13" height="10" viewBox="0 0 16 12" fill="none" aria-hidden="true">
        <path d="M8 9.6a1.15 1.15 0 1 1 0 2.3 1.15 1.15 0 0 1 0-2.3Z" fill="#181816"/>
        <path d="M4.7 7.6a4.7 4.7 0 0 1 6.6 0" stroke="#181816" stroke-width="1.5" stroke-linecap="round"/>
        <path d="M2.1 5a8.3 8.3 0 0 1 11.8 0" stroke="#181816" stroke-width="1.5" stroke-linecap="round"/>
      </svg>
      <svg width="21" height="10" viewBox="0 0 25 12" fill="none" aria-hidden="true">
        <rect x="0.75" y="1" width="20.5" height="10" rx="2.6" stroke="#181816" stroke-opacity="0.45" stroke-width="1.2"/>
        <rect x="2.2" y="2.4" width="17.6" height="7.2" rx="1.4" fill="#181816"/>
        <path d="M22.5 4.1v3.8a1.4 1.4 0 0 0 0-3.8Z" fill="#181816" fill-opacity="0.45"/>
      </svg>
    </div>
  </div>
`;

const ICONS = {
  back: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><path d="M15 6l-6 6 6 6" stroke="#181816" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  dots: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none"><circle cx="5" cy="12" r="1.7" fill="#5A5952"/><circle cx="12" cy="12" r="1.7" fill="#5A5952"/><circle cx="19" cy="12" r="1.7" fill="#5A5952"/></svg>`,
  receipt: `<svg width="11" height="11" viewBox="0 0 24 24" fill="none"><path d="M6 3h12v18l-2.5-1.5L13 21l-2.5-1.5L8 21l-2-1.5V3Z" stroke="#147D44" stroke-width="2" stroke-linejoin="round"/><path d="M9 8h6M9 12h6M9 16h4" stroke="#147D44" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  groups: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><rect x="3" y="7" width="18" height="13" rx="3" fill="#181816"/><path d="M7 4h10" stroke="#181816" stroke-width="2" stroke-linecap="round"/></svg>`,
  friends: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><circle cx="9" cy="9" r="3" stroke="#7A786F" stroke-width="1.8"/><path d="M3.5 18.5c.8-2.8 3-4.2 5.5-4.2s4.7 1.4 5.5 4.2" stroke="#7A786F" stroke-width="1.8" stroke-linecap="round"/><circle cx="16.5" cy="10" r="2.3" stroke="#7A786F" stroke-width="1.7"/><path d="M16 14.8c2 .3 3.6 1.4 4.3 3.4" stroke="#7A786F" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  activity: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M13 3L5.5 13h6l-1 8L18 11h-6l1-8Z" stroke="#7A786F" stroke-width="1.8" stroke-linejoin="round"/></svg>`,
  plus: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none"><path d="M12 5v14M5 12h14" stroke="#FFFFFF" stroke-width="2.4" stroke-linecap="round"/></svg>`,
  chat: `<svg width="15" height="15" viewBox="0 0 24 24" fill="none"><path d="M12 3a9 9 0 0 0-7.8 13.5L3 21l4.7-1.2A9 9 0 1 0 12 3Z" stroke="#FFFFFF" stroke-width="2" stroke-linejoin="round"/></svg>`,
  share: `<svg width="14" height="14" viewBox="0 0 24 24" fill="none"><path d="M12 15V4m0 0-4 4m4-4 4 4M5 14v4a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-4" stroke="#181816" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
};

const BASE_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 600px;
    height: 820px;
    overflow: hidden;
    margin: 0;
    padding: 0;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", Arial, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    position: relative;
    width: 430px;
    height: 932px;
    transform: scale(0.75);
    transform-origin: top left;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 36px 22px 0;
    overflow: hidden;
  }
  .canvas.light {
    background:
      radial-gradient(circle at 86% 12%, rgba(20, 125, 68, 0.13), transparent 48%),
      radial-gradient(circle at 12% 22%, rgba(217, 119, 6, 0.08), transparent 44%),
      linear-gradient(180deg, #F8F5EE 0%, #F2EFE7 55%, #EBE6DC 100%);
    color: #181816;
  }
  .canvas.dark {
    background:
      radial-gradient(circle at 84% 12%, rgba(34, 197, 94, 0.22), transparent 48%),
      radial-gradient(circle at 14% 72%, rgba(20, 125, 68, 0.14), transparent 52%),
      linear-gradient(180deg, #101A14 0%, #132119 48%, #0E1712 100%);
    color: #F7F5EF;
  }
  .eyebrow {
    display: inline-flex;
    align-items: center;
    padding: 5px 13px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    margin-bottom: 12px;
  }
  .light .eyebrow {
    background: rgba(20, 125, 68, 0.09);
    border: 1px solid rgba(20, 125, 68, 0.26);
    color: #147D44;
  }
  .dark .eyebrow {
    background: rgba(74, 222, 128, 0.12);
    border: 1px solid rgba(74, 222, 128, 0.32);
    color: #7CEAA3;
  }
  .headline {
    font-size: 32px;
    line-height: 1.08;
    font-weight: 800;
    letter-spacing: -0.03em;
    text-align: center;
    margin-bottom: 9px;
  }
  .subcopy {
    font-size: 13.5px;
    line-height: 1.38;
    font-weight: 450;
    text-align: center;
    max-width: 356px;
    margin-bottom: 20px;
  }
  .light .subcopy { color: #59574F; }
  .dark .subcopy { color: #BAC7BF; }

  .phone-shell {
    position: relative;
    width: 358px;
    flex: 1;
    display: flex;
    flex-direction: column;
    margin-bottom: -12px;
    padding: 9px 9px 0;
    border-radius: 48px 48px 0 0;
    background: linear-gradient(180deg, #272724 0%, #161614 100%);
    box-shadow:
      0 24px 60px rgba(0, 0, 0, 0.28),
      0 0 0 1px rgba(255, 255, 255, 0.14) inset;
  }
  .dark .phone-shell {
    box-shadow:
      0 26px 68px rgba(0, 0, 0, 0.56),
      0 0 0 1px rgba(255, 255, 255, 0.16) inset;
  }
  .phone-screen {
    position: relative;
    width: 100%;
    flex: 1;
    border-radius: 40px 40px 0 0;
    background: #F6F4EF;
    color: #181816;
    overflow: hidden;
    display: flex;
    flex-direction: column;
    padding-bottom: 24px;
  }
  .status-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px 20px 6px;
    height: 36px;
    flex-shrink: 0;
  }
  .status-time {
    font-size: 12.5px;
    font-weight: 700;
    letter-spacing: -0.02em;
    width: 44px;
  }
  .dynamic-island {
    width: 86px;
    height: 22px;
    border-radius: 999px;
    background: #121210;
  }
  .status-icons {
    display: flex;
    align-items: center;
    gap: 5px;
    width: 60px;
    justify-content: flex-end;
  }
  .screen-body {
    flex: 1;
    padding: 6px 14px 12px;
    display: flex;
    flex-direction: column;
    gap: 9px;
    overflow: hidden;
  }
  .home-indicator {
    position: absolute;
    left: 50%;
    bottom: 18px;
    transform: translateX(-50%);
    width: 108px;
    height: 4px;
    border-radius: 999px;
    background: rgba(24, 24, 22, 0.22);
  }
  .card {
    background: #FFFFFF;
    border: 1px solid #E7E3D9;
    border-radius: 15px;
    box-shadow: 0 1px 3px rgba(24, 24, 22, 0.04);
  }
  .mono { font-variant-numeric: tabular-nums; }
  .pill {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    border-radius: 999px;
    font-weight: 700;
    white-space: nowrap;
  }
  .app-top-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 2px 2px 4px;
  }
  .seg-tabs {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 3px;
    background: #FFFFFF;
    border: 1px solid #E7E3D9;
    border-radius: 12px;
    padding: 3px;
  }
  .seg-tab {
    text-align: center;
    padding: 6px 4px;
    border-radius: 9px;
    font-size: 10.5px;
    font-weight: 600;
    color: #706E66;
  }
  .seg-tab.active {
    background: #181816;
    color: #FFFFFF;
    font-weight: 700;
  }
`;

function wrapDoc({ theme, bgHex, eyebrow, headline, subcopy, screenHtml, extraCss = "" }) {
  return {
    bgHex,
    html: `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<style>
${BASE_CSS}
${extraCss}
</style>
</head>
<body>
  <div class="canvas ${theme}">
    <div class="eyebrow">${eyebrow}</div>
    <h1 class="headline">${headline}</h1>
    <p class="subcopy">${subcopy}</p>
    <div class="phone-shell">
      <div class="phone-screen">
        ${STATUS_BAR_SVG}
        ${screenHtml}
        <div class="home-indicator"></div>
      </div>
    </div>
  </div>
</body>
</html>`,
  };
}

const SLIDES = [
  {
    filename: "01-groups-home.png",
    ...wrapDoc({
      theme: "light",
      bgHex: "#EBE6DC",
      eyebrow: "GROUP EXPENSE LEDGER",
      headline: "Split trips &amp; bills<br/>down to the cent",
      subcopy: "Track trips, dinners, and household tabs cleanly across iPhone and Web.",
      extraCss: `
        .home-header { display: flex; align-items: center; justify-content: space-between; margin-bottom: 1px; }
        .brand-title { font-size: 21px; font-weight: 800; letter-spacing: -0.03em; }
        .brand-sub { font-size: 10.5px; color: #706E66; margin-top: 1px; }
        .header-actions { display: flex; align-items: center; gap: 6px; }
        .plus-group-btn { background: #181816; color: #FFFFFF; padding: 6px 11px; border-radius: 999px; font-size: 11px; font-weight: 700; }
        .avatar { width: 28px; height: 28px; border-radius: 14px; border: 1px solid #DDD8CE; background: #FFFFFF; display: flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 700; }
        .hero-card { background: #1B1A17; color: #FFFFFF; border-radius: 18px; padding: 13px 15px; box-shadow: 0 8px 18px rgba(24,24,22,0.12); }
        .hero-top { display: flex; align-items: center; justify-content: space-between; font-size: 10.5px; color: #A6A39B; }
        .base-pill { background: rgba(255,255,255,0.13); color: #F4F2EC; padding: 3px 8px; border-radius: 999px; font-size: 9px; font-weight: 700; letter-spacing: 0.05em; }
        .hero-main { display: flex; align-items: flex-end; justify-content: space-between; margin-top: 7px; }
        .hero-label { font-size: 10.5px; color: #A6A39B; margin-bottom: 2px; }
        .hero-val { font-size: 25px; font-weight: 800; color: #4ADE80; letter-spacing: -0.03em; line-height: 1.05; }
        .hero-break { text-align: right; font-size: 10px; color: #A6A39B; line-height: 1.5; }
        .group-card { padding: 11px 12px; }
        .group-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .group-left { display: flex; align-items: center; gap: 10px; min-width: 0; flex: 1; }
        .group-icon { width: 35px; height: 35px; border-radius: 10px; background: #F5F2EA; display: flex; align-items: center; justify-content: center; font-size: 17px; flex-shrink: 0; }
        .group-name { font-size: 13px; font-weight: 700; letter-spacing: -0.015em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .group-meta { display: flex; align-items: center; gap: 5px; margin-top: 3px; font-size: 10px; color: #706E66; }
        .fx-chip { background: #EFECE3; color: #262522; padding: 2px 6px; border-radius: 5px; font-size: 9px; font-weight: 700; white-space: nowrap; }
        .bal-col { text-align: right; flex-shrink: 0; }
        .bal-tag { font-size: 8.5px; font-weight: 700; letter-spacing: 0.06em; text-transform: uppercase; }
        .bal-amt { font-size: 13.5px; font-weight: 800; margin-top: 1px; }
        .group-foot { display: flex; align-items: center; justify-content: space-between; margin-top: 8px; padding-top: 7px; border-top: 1px solid #EFECE3; font-size: 10px; color: #706E66; }
        .demo-card { border: 1.5px dashed #CFC9BC; background: rgba(255,255,255,0.72); border-radius: 14px; padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .ready-pill { background: #E6F4EC; color: #147D44; padding: 4px 8px; border-radius: 7px; font-size: 9px; font-weight: 800; letter-spacing: 0.05em; }
        .tab-bar { margin-top: auto; background: #FFFFFF; border-top: 1px solid #E7E3D9; padding: 8px 18px 10px; display: grid; grid-template-columns: repeat(3, 1fr); }
        .tab-item { display: flex; flex-direction: column; align-items: center; gap: 3px; font-size: 9.5px; font-weight: 600; color: #7A786F; }
        .tab-item.active { color: #181816; font-weight: 700; }
      `,
      screenHtml: `
        <div class="screen-body">
          <div class="home-header">
            <div>
              <div class="brand-title">TallyBack</div>
              <div class="brand-sub">Split bills &amp; trips fairly with friends.</div>
            </div>
            <div class="header-actions">
              <div class="plus-group-btn">+ Group</div>
              <div class="avatar">Y</div>
            </div>
          </div>

          <div class="hero-card">
            <div class="hero-top">
              <span>Overall standing</span>
              <span class="base-pill">SGD BASE</span>
            </div>
            <div class="hero-main">
              <div>
                <div class="hero-label">You are owed</div>
                <div class="hero-val mono">S$376.46</div>
              </div>
              <div class="hero-break mono">
                <div>owed <strong style="color:#4ADE80">S$427.20</strong></div>
                <div>you owe <strong style="color:#FB923C">S$50.74</strong></div>
              </div>
            </div>
          </div>

          <div class="card group-card">
            <div class="group-row">
              <div class="group-left">
                <div class="group-icon">🏝️</div>
                <div style="min-width:0;flex:1">
                  <div class="group-name">Bangkok Long Weekend 🇹🇭</div>
                  <div class="group-meta">
                    <span>5 members · SGD</span>
                    <span class="fx-chip">SGD ↔ THB</span>
                  </div>
                </div>
              </div>
              <div class="bal-col">
                <div class="bal-tag" style="color:#C2410C">YOU OWE</div>
                <div class="bal-amt mono" style="color:#C2410C">S$50.74</div>
              </div>
            </div>
            <div class="group-foot">
              <span style="display:inline-flex;align-items:center;gap:4px">${ICONS.receipt} 3 attached receipts</span>
              <span style="font-weight:700;color:#181816">Open ›</span>
            </div>
          </div>

          <div class="card group-card">
            <div class="group-row">
              <div class="group-left">
                <div class="group-icon">🏄</div>
                <div style="min-width:0;flex:1">
                  <div class="group-name">Bali Surfing Trip</div>
                  <div class="group-meta">
                    <span>4 members · SGD</span>
                    <span class="fx-chip">Villa &amp; Gear</span>
                  </div>
                </div>
              </div>
              <div class="bal-col">
                <div class="bal-tag" style="color:#147D44">YOU ARE OWED</div>
                <div class="bal-amt mono" style="color:#147D44">S$427.20</div>
              </div>
            </div>
          </div>

          <div class="card group-card">
            <div class="group-row">
              <div class="group-left">
                <div class="group-icon">🍜</div>
                <div style="min-width:0;flex:1">
                  <div class="group-name">Weekend Dinner Club</div>
                  <div class="group-meta"><span>6 members · SGD</span></div>
                </div>
              </div>
              <div class="bal-col">
                <div class="bal-tag" style="color:#706E66">SETTLED UP</div>
                <div class="bal-amt mono" style="color:#706E66">S$0.00</div>
              </div>
            </div>
          </div>

          <div class="demo-card">
            <div class="group-left">
              <div class="group-icon" style="background:#ECFDF5">✨</div>
              <div>
                <div class="group-name" style="font-size:12px">5-Friend Bangkok Demo</div>
                <div style="font-size:10px;color:#706E66;margin-top:1px">Try all 5 split modes offline</div>
              </div>
            </div>
            <span class="ready-pill">READY</span>
          </div>
        </div>
        <div class="tab-bar">
          <div class="tab-item active">${ICONS.groups}<span>Groups</span></div>
          <div class="tab-item">${ICONS.friends}<span>Friends</span></div>
          <div class="tab-item">${ICONS.activity}<span>Activity</span></div>
        </div>
      `,
    }),
  },
  {
    filename: "02-trip-expenses-fx.png",
    ...wrapDoc({
      theme: "dark",
      bgHex: "#0E1712",
      eyebrow: "MULTI-CURRENCY TRIPS",
      headline: "Spend abroad.<br/>Settle at home.",
      subcopy: "Record bills in any local currency with transparent FX conversion &amp; multi-payer tracking.",
      extraCss: `
        .trip-head { text-align: center; }
        .trip-name { font-size: 13.5px; font-weight: 800; letter-spacing: -0.015em; }
        .trip-fx { font-size: 10px; color: #706E66; margin-top: 1px; }
        .bal-banner { background: #1B1A17; color: #FFFFFF; border-radius: 15px; padding: 11px 13px; display: flex; align-items: center; justify-content: space-between; }
        .settle-cta { background: #EA8B2D; color: #181816; padding: 7px 12px; border-radius: 10px; font-size: 11px; font-weight: 800; }
        .date-lbl { font-size: 9.5px; font-weight: 700; letter-spacing: 0.08em; color: #7A786F; margin-top: 2px; }
        .exp-card { padding: 9px 11px; display: flex; align-items: center; gap: 9px; }
        .exp-ico { width: 32px; height: 32px; border-radius: 9px; background: #F5F2EA; display: flex; align-items: center; justify-content: center; font-size: 15px; flex-shrink: 0; }
        .exp-mid { flex: 1; min-width: 0; overflow: hidden; }
        .exp-title { font-size: 12px; font-weight: 700; letter-spacing: -0.01em; display: flex; align-items: center; gap: 4px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
        .exp-sub { font-size: 9.8px; color: #6B6961; margin-top: 2px; display: flex; align-items: center; gap: 5px; flex-wrap: nowrap; white-space: nowrap; overflow: hidden; }
        .mini-tag { background: #FEF3C7; color: #92400E; padding: 1px 5px; border-radius: 4px; font-size: 8.5px; font-weight: 700; white-space: nowrap; flex-shrink: 0; }
        .exp-right { text-align: right; flex-shrink: 0; }
        .exp-dir { font-size: 8.5px; font-weight: 800; letter-spacing: 0.05em; }
        .exp-val { font-size: 12.5px; font-weight: 800; margin-top: 1px; }
        .fab { position: absolute; right: 16px; bottom: 32px; width: 42px; height: 42px; border-radius: 21px; background: #181816; display: flex; align-items: center; justify-content: center; box-shadow: 0 8px 20px rgba(0,0,0,0.22); }
      `,
      screenHtml: `
        <div class="screen-body" style="gap:7px">
          <div class="app-top-nav">
            ${ICONS.back}
            <div class="trip-head">
              <div class="trip-name">Bangkok Long Weekend 🇹🇭</div>
              <div class="trip-fx mono">Nov 12–15 · 1 THB = 0.0385 SGD</div>
            </div>
            ${ICONS.dots}
          </div>

          <div class="seg-tabs">
            <div class="seg-tab active">Expenses</div>
            <div class="seg-tab">Balances</div>
            <div class="seg-tab">Totals</div>
            <div class="seg-tab">Trip</div>
          </div>

          <div class="bal-banner">
            <div>
              <div style="font-size:9.5px;color:#A6A39B">Your trip balance</div>
              <div class="mono" style="font-size:17px;font-weight:800;color:#FB923C;margin-top:1px">You owe S$50.74</div>
            </div>
            <div class="settle-cta">Settle up</div>
          </div>

          <div class="date-lbl">SAT, 14 NOV</div>
          <div class="card exp-card">
            <div class="exp-ico">🍸</div>
            <div class="exp-mid">
              <div class="exp-title"><span>Octave Rooftop Lounge</span>${ICONS.receipt}</div>
              <div class="exp-sub mono"><span>You paid ฿5,350</span><span class="mini-tag">Non-drinker</span></div>
            </div>
            <div class="exp-right">
              <div class="exp-dir" style="color:#147D44">YOU LENT</div>
              <div class="exp-val mono" style="color:#147D44">S$163.33</div>
            </div>
          </div>

          <div class="card exp-card">
            <div class="exp-ico">🛍️</div>
            <div class="exp-mid">
              <div class="exp-title">Big C Supercenter Snacks</div>
              <div class="exp-sub mono">Aisha paid ฿2,400 → S$92.40 · 25%</div>
            </div>
            <div class="exp-right">
              <div class="exp-dir" style="color:#C2410C">BORROWED</div>
              <div class="exp-val mono" style="color:#C2410C">S$23.10</div>
            </div>
          </div>

          <div class="date-lbl">FRI, 13 NOV</div>
          <div class="card exp-card">
            <div class="exp-ico">💆</div>
            <div class="exp-mid">
              <div class="exp-title"><span>Let's Relax Spa Thonglor</span>${ICONS.receipt}</div>
              <div class="exp-sub mono">2 payers · ฿6,200 → S$238.70</div>
            </div>
            <div class="exp-right">
              <div class="exp-dir" style="color:#147D44">YOU LENT</div>
              <div class="exp-val mono" style="color:#147D44">S$83.29</div>
            </div>
          </div>

          <div class="card exp-card">
            <div class="exp-ico">🥭</div>
            <div class="exp-mid">
              <div class="exp-title">Chatuchak Weekend Market</div>
              <div class="exp-sub mono">Priya paid ฿1,650 → S$63.53</div>
            </div>
            <div class="exp-right">
              <div class="exp-dir" style="color:#C2410C">BORROWED</div>
              <div class="exp-val mono" style="color:#C2410C">S$12.71</div>
            </div>
          </div>

          <div class="date-lbl">THU, 12 NOV</div>
          <div class="card exp-card">
            <div class="exp-ico">🦀</div>
            <div class="exp-mid">
              <div class="exp-title"><span>Somboon Seafood</span>${ICONS.receipt}</div>
              <div class="exp-sub mono">Kenji paid ฿4,820.35 → S$185.58</div>
            </div>
            <div class="exp-right">
              <div class="exp-dir" style="color:#C2410C">BORROWED</div>
              <div class="exp-val mono" style="color:#C2410C">S$38.00</div>
            </div>
          </div>
        </div>
        <div class="fab">${ICONS.plus}</div>
      `,
    }),
  },
  {
    filename: "03-itemized-non-drinker.png",
    ...wrapDoc({
      theme: "light",
      bgHex: "#EBE6DC",
      eyebrow: "ITEMIZED &amp; FAIR SPLITS",
      headline: "Split every line.<br/>Skip non-drinkers.",
      subcopy: "Assign receipt dishes per person, exclude drinks in 1 tap, and share tax proportionally.",
      extraCss: `
        .sheet-head { display: flex; align-items: center; justify-content: space-between; padding: 2px 2px 4px; }
        .sheet-title { font-size: 16px; font-weight: 800; letter-spacing: -0.02em; }
        .receipt-pill { background: #E6F4EC; color: #147D44; padding: 5px 10px; border-radius: 999px; font-size: 10.5px; font-weight: 700; display: inline-flex; align-items: center; gap: 4px; }
        .amt-card { padding: 11px 13px; }
        .amt-top { display: flex; align-items: baseline; justify-content: space-between; margin-top: 2px; }
        .amt-thb { font-size: 24px; font-weight: 800; letter-spacing: -0.03em; }
        .amt-sgd { font-size: 12.5px; font-weight: 800; color: #147D44; }
        .mode-row { display: flex; gap: 5px; }
        .mode-pill { flex: 1; text-align: center; padding: 6px 4px; border-radius: 9px; background: #FFFFFF; border: 1px solid #E7E3D9; font-size: 10px; font-weight: 700; color: #5A5952; white-space: nowrap; }
        .mode-pill.active { background: #181816; border-color: #181816; color: #FFFFFF; }
        .nd-banner { background: #FEF6E3; border: 1px solid #F2D28B; border-radius: 12px; padding: 8px 11px; display: flex; align-items: center; justify-content: space-between; gap: 8px; }
        .nd-chip { background: #92560A; color: #FFFFFF; padding: 4px 8px; border-radius: 999px; font-size: 9.5px; font-weight: 700; white-space: nowrap; }
        .items-card { padding: 4px 12px; }
        .item-row { display: flex; align-items: center; justify-content: space-between; padding: 6.5px 0; border-bottom: 1px solid #F1EEE6; gap: 8px; }
        .item-row:last-child { border-bottom: none; }
        .item-row.drink { background: #FFFBF0; margin: 0 -12px; padding: 6.5px 12px; }
        .item-name { font-size: 11px; font-weight: 700; }
        .item-sub { font-size: 9.5px; color: #147D44; margin-top: 1px; }
        .item-price { font-size: 11.5px; font-weight: 700; white-space: nowrap; }
        .save-cta { margin-top: auto; background: #181816; color: #FFFFFF; border-radius: 13px; padding: 11px; text-align: center; font-size: 12.5px; font-weight: 700; }
      `,
      screenHtml: `
        <div class="screen-body" style="gap:8px">
          <div class="sheet-head">
            <div class="sheet-title">Edit Expense</div>
            <div class="receipt-pill">${ICONS.receipt} View receipt</div>
          </div>

          <div class="card amt-card">
            <div style="font-size:11px;color:#6B6961;font-weight:600">Somboon Seafood Bantadthong</div>
            <div class="amt-top">
              <div class="amt-thb mono">฿4,820.35</div>
              <div class="amt-sgd mono">→ S$185.58</div>
            </div>
            <div class="mono" style="font-size:9.8px;color:#706E66;margin-top:3px">1 THB = 0.0385 SGD · Paid by Kenji</div>
          </div>

          <div class="mode-row">
            <div class="mode-pill">Equal</div>
            <div class="mode-pill">Exact</div>
            <div class="mode-pill">%</div>
            <div class="mode-pill">Shares</div>
            <div class="mode-pill active">Items (6)</div>
          </div>

          <div class="nd-banner">
            <div>
              <div style="font-size:10.5px;font-weight:800;color:#784208">🍺 Non-drinker exclusion</div>
              <div style="font-size:9.3px;color:#92560A;margin-top:1px">Aisha excluded from alcohol lines</div>
            </div>
            <div class="nd-chip">Aisha ×</div>
          </div>

          <div class="card items-card">
            <div class="item-row">
              <div><div class="item-name">Signature Curry Crab (L)</div><div class="item-sub">All 5 sharing</div></div>
              <div class="item-price mono">฿1,400</div>
            </div>
            <div class="item-row">
              <div><div class="item-name">Stir-Fried Garlic Prawns</div><div class="item-sub">All 5 sharing</div></div>
              <div class="item-price mono">฿850</div>
            </div>
            <div class="item-row">
              <div><div class="item-name">Tom Yum Goong Hotpot</div><div class="item-sub">All 5 sharing</div></div>
              <div class="item-price mono">฿650</div>
            </div>
            <div class="item-row">
              <div><div class="item-name">2× Mango Sticky Rice</div><div class="item-sub">All 5 sharing</div></div>
              <div class="item-price mono">฿480</div>
            </div>
            <div class="item-row drink">
              <div><div class="item-name">Chang Draft Beer Tower 🍺</div><div class="item-sub" style="color:#A15C07;font-weight:600">4 sharing · Aisha excluded</div></div>
              <div class="item-price mono">฿390</div>
            </div>
            <div class="item-row">
              <div><div class="item-name">Morning Glory Sambal</div><div class="item-sub">All 5 sharing</div></div>
              <div class="item-price mono">฿320</div>
            </div>
            <div class="item-row">
              <div><div class="item-name">10% Service + 7% VAT</div><div class="item-sub" style="color:#706E66">Proportional to item subtotals</div></div>
              <div class="item-price mono">฿730.35</div>
            </div>
          </div>

          <div class="save-cta mono">Save · S$185.58 (฿4,820.35)</div>
        </div>
      `,
    }),
  },
  {
    filename: "04-totals-trip-analytics.png",
    ...wrapDoc({
      theme: "dark",
      bgHex: "#0E1712",
      eyebrow: "TOTALS &amp; TRIP ANALYTICS",
      headline: "See where every<br/>cent went",
      subcopy: "Category rings, paid vs. fair-share bars, and live currency exposure built in.",
      extraCss: `
        .kpi-row { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
        .kpi { padding: 8px 9px; border-radius: 12px; background: #FFFFFF; border: 1px solid #E7E3D9; }
        .kpi-lbl { font-size: 8px; font-weight: 700; letter-spacing: 0.05em; color: #706E66; text-transform: uppercase; }
        .kpi-val { font-size: 13px; font-weight: 800; margin-top: 2px; letter-spacing: -0.02em; }
        .sec-card { padding: 10px 12px; }
        .sec-lbl { font-size: 9px; font-weight: 800; letter-spacing: 0.07em; color: #5A5952; text-transform: uppercase; margin-bottom: 7px; }
        .cat-wrap { display: flex; align-items: center; gap: 12px; }
        .cat-list { flex: 1; display: flex; flex-direction: column; gap: 4.5px; }
        .cat-item { display: flex; align-items: center; justify-content: space-between; font-size: 10.5px; }
        .cat-name { display: flex; align-items: center; gap: 6px; font-weight: 600; color: #2B2A26; }
        .dot { width: 7px; height: 7px; border-radius: 2px; flex-shrink: 0; }
        .fx-bar { height: 10px; border-radius: 999px; overflow: hidden; display: flex; gap: 2px; margin-bottom: 6px; }
        .fx-leg { display: flex; justify-content: space-between; font-size: 9.8px; color: #4A4841; }
        .share-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
        .mini-leg { display: flex; align-items: center; gap: 8px; font-size: 8.8px; color: #706E66; font-weight: 600; }
        .mem-row { display: grid; grid-template-columns: 38px 1fr 96px; align-items: center; gap: 7px; margin-bottom: 6px; }
        .mem-row:last-child { margin-bottom: 0; }
        .mem-name { font-size: 10px; font-weight: 700; }
        .dual-track { display: flex; flex-direction: column; gap: 2.5px; }
        .bar-bg { height: 5px; border-radius: 999px; background: #F1EEE6; overflow: hidden; }
        .bar-paid { height: 100%; border-radius: 999px; background: #147D44; }
        .bar-share { height: 100%; border-radius: 999px; background: #D97706; }
        .mem-nums { text-align: right; font-size: 9px; line-height: 1.25; color: #5A5952; white-space: nowrap; }
      `,
      screenHtml: `
        <div class="screen-body" style="gap:7px">
          <div class="app-top-nav">
            ${ICONS.back}
            <div style="text-align:center">
              <div style="font-size:13.5px;font-weight:800;letter-spacing:-0.015em">Bangkok Long Weekend 🇹🇭</div>
              <div style="font-size:9.8px;color:#706E66;margin-top:1px">Nov 12–15 · 4 days · 5 friends</div>
            </div>
            ${ICONS.dots}
          </div>

          <div class="seg-tabs">
            <div class="seg-tab">Expenses</div>
            <div class="seg-tab">Balances</div>
            <div class="seg-tab active">Totals</div>
            <div class="seg-tab">Trip</div>
          </div>

          <div class="kpi-row">
            <div class="kpi"><div class="kpi-lbl">GROUP TOTAL</div><div class="kpi-val mono">S$2,040.09</div></div>
            <div class="kpi"><div class="kpi-lbl">YOUR SHARE</div><div class="kpi-val mono" style="color:#B45309">S$449.32</div></div>
            <div class="kpi"><div class="kpi-lbl">YOU PAID</div><div class="kpi-val mono" style="color:#147D44">S$398.58</div></div>
          </div>

          <div class="card sec-card">
            <div class="sec-lbl">SPEND BY CATEGORY</div>
            <div class="cat-wrap">
              <svg width="82" height="82" viewBox="0 0 100 100" style="flex-shrink:0">
                <circle cx="50" cy="50" r="36" fill="none" stroke="#181816" stroke-width="15" stroke-dasharray="133.0 226.2" transform="rotate(-90 50 50)"/>
                <circle cx="50" cy="50" r="36" fill="none" stroke="#147D44" stroke-width="15" stroke-dasharray="50.4 226.2" stroke-dashoffset="-134.5" transform="rotate(-90 50 50)"/>
                <circle cx="50" cy="50" r="36" fill="none" stroke="#B45309" stroke-width="15" stroke-dasharray="26.5 226.2" stroke-dashoffset="-186.4" transform="rotate(-90 50 50)"/>
                <circle cx="50" cy="50" r="36" fill="none" stroke="#C2410C" stroke-width="15" stroke-dasharray="15.0 226.2" stroke-dashoffset="-214.4" transform="rotate(-90 50 50)"/>
                <text x="50" y="53" text-anchor="middle" font-size="12" font-weight="800" fill="#181816">7 bills</text>
              </svg>
              <div class="cat-list">
                <div class="cat-item"><span class="cat-name"><span class="dot" style="background:#181816"></span>Travel &amp; Stay</span><strong class="mono">58.8%</strong></div>
                <div class="cat-item"><span class="cat-name"><span class="dot" style="background:#147D44"></span>Food &amp; Drink</span><strong class="mono">22.3%</strong></div>
                <div class="cat-item"><span class="cat-name"><span class="dot" style="background:#B45309"></span>Spa &amp; Fun</span><strong class="mono">11.7%</strong></div>
                <div class="cat-item"><span class="cat-name"><span class="dot" style="background:#C2410C"></span>Groceries &amp; Van</span><strong class="mono">7.2%</strong></div>
              </div>
            </div>
          </div>

          <div class="card sec-card">
            <div class="sec-lbl">CURRENCY EXPOSURE</div>
            <div class="fx-bar">
              <div style="width:58.8%;background:#181816"></div>
              <div style="width:41.2%;background:#147D44"></div>
            </div>
            <div class="fx-leg mono">
              <span>🇸🇬 SGD <strong>S$1,200.00</strong> (58.8%)</span>
              <span>🇹🇭 THB <strong style="color:#147D44">฿21,820.35</strong> (41.2%)</span>
            </div>
          </div>

          <div class="card sec-card">
            <div class="share-head">
              <div class="sec-lbl" style="margin-bottom:0">PAID VS. FAIR SHARE</div>
              <div class="mini-leg">
                <span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:#147D44;margin-right:3px"></span>Paid</span>
                <span><span style="display:inline-block;width:7px;height:7px;border-radius:2px;background:#D97706;margin-right:3px"></span>Share</span>
              </div>
            </div>
            <div class="mem-row">
              <div class="mem-name">Liam</div>
              <div class="dual-track"><div class="bar-bg"><div class="bar-paid" style="width:100%"></div></div><div class="bar-bg"><div class="bar-share" style="width:37%"></div></div></div>
              <div class="mem-nums mono"><strong style="color:#147D44">S$1,200</strong> / S$445</div>
            </div>
            <div class="mem-row">
              <div class="mem-name">You</div>
              <div class="dual-track"><div class="bar-bg"><div class="bar-paid" style="width:33%"></div></div><div class="bar-bg"><div class="bar-share" style="width:37.5%"></div></div></div>
              <div class="mem-nums mono"><strong style="color:#147D44">S$399</strong> / S$449</div>
            </div>
            <div class="mem-row">
              <div class="mem-name">Kenji</div>
              <div class="dual-track"><div class="bar-bg"><div class="bar-paid" style="width:15.5%"></div></div><div class="bar-bg"><div class="bar-share" style="width:23%"></div></div></div>
              <div class="mem-nums mono"><strong style="color:#147D44">S$186</strong> / S$277</div>
            </div>
            <div class="mem-row">
              <div class="mem-name">Priya</div>
              <div class="dual-track"><div class="bar-bg"><div class="bar-paid" style="width:13.6%"></div></div><div class="bar-bg"><div class="bar-share" style="width:36.3%"></div></div></div>
              <div class="mem-nums mono"><strong style="color:#147D44">S$164</strong> / S$436</div>
            </div>
            <div class="mem-row">
              <div class="mem-name">Aisha</div>
              <div class="dual-track"><div class="bar-bg"><div class="bar-paid" style="width:7.7%"></div></div><div class="bar-bg"><div class="bar-share" style="width:36%"></div></div></div>
              <div class="mem-nums mono"><strong style="color:#147D44">S$92</strong> / S$433</div>
            </div>
          </div>
        </div>
      `,
    }),
  },
  {
    filename: "05-balances-whatsapp.png",
    ...wrapDoc({
      theme: "light",
      bgHex: "#EBE6DC",
      eyebrow: "SIMPLIFY &amp; SETTLE UP",
      headline: "Fewer transfers.<br/>1-tap chat tally.",
      subcopy: "Collapse tangled group IOUs automatically and share clean summaries straight to chat.",
      extraCss: `
        .toggle-card { padding: 10px 12px; display: flex; align-items: center; justify-content: space-between; }
        .toggle-pill { width: 42px; height: 24px; border-radius: 12px; background: #147D44; padding: 2px; display: flex; justify-content: flex-end; align-items: center; }
        .toggle-knob { width: 20px; height: 20px; border-radius: 10px; background: #FFFFFF; box-shadow: 0 1px 2px rgba(0,0,0,0.2); }
        .settle-card { padding: 10px 12px; }
        .sec-lbl { font-size: 9px; font-weight: 800; letter-spacing: 0.07em; color: #5A5952; text-transform: uppercase; margin-bottom: 6px; }
        .tx-row { display: flex; align-items: center; justify-content: space-between; padding: 7px 0; border-bottom: 1px solid #F1EEE6; }
        .tx-row:last-child { border-bottom: none; padding-bottom: 2px; }
        .tx-who { font-size: 11.5px; font-weight: 700; }
        .tx-right { display: flex; align-items: center; gap: 8px; }
        .tx-amt { font-size: 12px; font-weight: 800; }
        .settle-btn { background: #181816; color: #FFFFFF; padding: 5px 10px; border-radius: 8px; font-size: 10px; font-weight: 700; white-space: nowrap; }
        .wa-card { padding: 10px 12px; display: flex; flex-direction: column; gap: 8px; }
        .wa-head { display: flex; align-items: center; justify-content: space-between; }
        .one-tap { background: #E6F4EC; color: #147D44; padding: 3px 8px; border-radius: 999px; font-size: 9px; font-weight: 800; }
        .wa-preview { background: #F6F4EF; border: 1px solid #ECE8DE; border-radius: 10px; padding: 8px 10px; font-family: ui-monospace, "SF Mono", Menlo, monospace; font-size: 9.6px; line-height: 1.48; color: #4A4841; }
        .wa-actions { display: flex; gap: 7px; }
        .wa-btn { flex: 1; background: #1CA654; color: #FFFFFF; border-radius: 10px; padding: 9px 10px; font-size: 11.5px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 6px; }
        .share-btn { background: #F6F4EF; border: 1px solid #DDD8CE; color: #181816; border-radius: 10px; padding: 9px 13px; font-size: 11.5px; font-weight: 700; display: flex; align-items: center; justify-content: center; gap: 5px; }
        .net-strip { background: #FFFFFF; border: 1px solid #E7E3D9; border-radius: 12px; padding: 8px 12px; display: flex; align-items: center; justify-content: space-between; font-size: 10px; color: #5A5952; }
      `,
      screenHtml: `
        <div class="screen-body" style="gap:8px">
          <div class="app-top-nav">
            ${ICONS.back}
            <div style="text-align:center">
              <div style="font-size:13.5px;font-weight:800;letter-spacing:-0.015em">Bangkok Long Weekend 🇹🇭</div>
              <div style="font-size:9.8px;color:#706E66;margin-top:1px">Zero-sum verified · 5 members</div>
            </div>
            ${ICONS.dots}
          </div>

          <div class="seg-tabs">
            <div class="seg-tab">Expenses</div>
            <div class="seg-tab active">Balances</div>
            <div class="seg-tab">Totals</div>
            <div class="seg-tab">Trip</div>
          </div>

          <div class="card toggle-card">
            <div>
              <div style="font-size:12px;font-weight:800">Simplify debts</div>
              <div style="font-size:10px;color:#706E66;margin-top:1px">Fewest payments · 10 IOUs → 4 transfers</div>
            </div>
            <div class="toggle-pill"><div class="toggle-knob"></div></div>
          </div>

          <div class="card settle-card">
            <div class="sec-lbl">HOW TO SETTLE</div>
            <div class="tx-row">
              <div class="tx-who">Aisha → Liam</div>
              <div class="tx-right"><span class="tx-amt mono">S$340.98</span><span class="settle-btn">Settle up</span></div>
            </div>
            <div class="tx-row">
              <div class="tx-who">Priya → Liam</div>
              <div class="tx-right"><span class="tx-amt mono">S$122.27</span><span class="settle-btn">Settle up</span></div>
            </div>
            <div class="tx-row">
              <div class="tx-who">Kenji → Liam</div>
              <div class="tx-right"><span class="tx-amt mono">S$91.31</span><span class="settle-btn">Settle up</span></div>
            </div>
            <div class="tx-row">
              <div class="tx-who" style="color:#C2410C">You → Liam</div>
              <div class="tx-right"><span class="tx-amt mono" style="color:#C2410C">S$50.74</span><span class="settle-btn">Settle up</span></div>
            </div>
          </div>

          <div class="card wa-card">
            <div class="wa-head">
              <div style="font-size:12px;font-weight:800">Send settlement summary</div>
              <span class="one-tap">1-tap</span>
            </div>
            <div class="wa-preview">
              <div style="font-weight:700;color:#181816;margin-bottom:2px">Bangkok Long Weekend — TallyBack</div>
              <div>1. Aisha → Liam: S$340.98</div>
              <div>2. Priya → Liam: S$122.27</div>
              <div>3. Kenji → Liam: S$91.31</div>
              <div>4. You → Liam: S$50.74</div>
            </div>
            <div class="wa-actions">
              <div class="wa-btn">${ICONS.chat}<span>Share on WhatsApp</span></div>
              <div class="share-btn">${ICONS.share}<span>Share</span></div>
            </div>
          </div>

          <div class="net-strip">
            <span>Liam net owed: <strong class="mono" style="color:#147D44">+S$605.30</strong></span>
            <span>All 4 transfers match</span>
          </div>
        </div>
      `,
    }),
  },
];

for (const slide of SLIDES) {
  const htmlPath = path.join(tmpDir, slide.filename.replace(".png", ".html"));
  const rawPngPath = path.join(tmpDir, slide.filename);
  const outPath = path.join(outDir, slide.filename);
  const outPath63 = path.join(outDir63, slide.filename);

  fs.writeFileSync(htmlPath, slide.html, "utf8");

  execFileSync(
    chromePath,
    [
      "--headless=new",
      "--disable-gpu",
      "--no-sandbox",
      `--user-data-dir=${chromeProfileDir}`,
      "--window-size=600,820",
      "--force-device-scale-factor=4",
      "--hide-scrollbars",
      `--screenshot=${rawPngPath}`,
      `file://${htmlPath}`,
    ],
    { stdio: "pipe" },
  );

  await sharp(rawPngPath)
    .extract({ left: 0, top: 0, width: 1290, height: 2796 })
    .flatten({ background: slide.bgHex })
    .png({ compressionLevel: 9 })
    .toFile(outPath);

  await sharp(outPath)
    .resize(1206, 2622, {
      fit: "cover",
      position: "centre",
      kernel: sharp.kernel.lanczos3,
    })
    .flatten({ background: slide.bgHex })
    .png({ compressionLevel: 9 })
    .toFile(outPath63);

  console.log(`Generated ${path.relative(repoRoot, outPath)} and ${path.relative(repoRoot, outPath63)}`);
}
