// Erzeugt Server-Logo, Bot-Logo und Bot-Banner als SVG und rendert sie zu PNG
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium } = require("playwright");

const DIR = path.dirname(new URL(import.meta.url).pathname);
const font = (f) => fs.readFileSync(path.join(DIR, f)).toString("base64");
const FONTS = `
@font-face{font-family:Cinzel;font-weight:700;src:url(data:font/woff2;base64,${font("cinzel-latin-700-normal.woff2")})}
@font-face{font-family:Cinzel;font-weight:500;src:url(data:font/woff2;base64,${font("cinzel-latin-500-normal.woff2")})}
@font-face{font-family:Inter;font-weight:600;src:url(data:font/woff2;base64,${font("inter-latin-600-normal.woff2")})}
@font-face{font-family:Inter;font-weight:400;src:url(data:font/woff2;base64,${font("inter-latin-400-normal.woff2")})}`;

const r2 = (n) => Math.round(n * 100) / 100;

// ---------- Lorbeerkranz ----------
function zweig(cx, cy, r, seite, { von = 18, bis = 152, paare = 11, laenge = 58, breite = 17, fill }) {
  const P = (t) => {
    const a = (t * Math.PI) / 180;
    return [cx - seite * r * Math.sin(a), cy + r * Math.cos(a)];
  };
  const richtung = (t) => {
    const a = (t * Math.PI) / 180;
    return (Math.atan2(-r * Math.sin(a), -seite * r * Math.cos(a)) * 180) / Math.PI;
  };
  let stiel = "";
  for (let t = von; t <= bis + 0.01; t += 2) {
    const [x, y] = P(t);
    stiel += `${stiel ? "L" : "M"}${r2(x)},${r2(y)}`;
  }
  const blatt = (x, y, winkel, l, b) =>
    `<path transform="translate(${r2(x)},${r2(y)}) rotate(${r2(winkel)})" d="M0,0 C${b},${-l * 0.28} ${b * 0.9},${-l * 0.72} 0,${-l} C${-b * 0.9},${-l * 0.72} ${-b},${-l * 0.28} 0,0Z"/>`;
  let blaetter = "";
  for (let k = 0; k < paare; k++) {
    const t = von + 6 + ((bis - von - 6) * k) / paare;
    const s = 1 - (k / paare) * 0.35;
    const [x, y] = P(t);
    const g = richtung(t) + 90;
    blaetter += blatt(x, y, g - seite * 42, laenge * s, breite * s); // außen
    blaetter += blatt(x, y, g + seite * 38, laenge * s * 0.88, breite * s * 0.9); // innen
  }
  const [ex, ey] = P(bis);
  blaetter += blatt(ex, ey, richtung(bis) + 90, laenge * 0.72, breite * 0.7);
  return `<path d="${stiel}" fill="none" stroke="${fill}" stroke-width="${r2(breite * 0.32)}" stroke-linecap="round"/>
  <g fill="${fill}">${blaetter}</g>`;
}

function kranz(cx, cy, r, opt) {
  const { fill, schleife = true, breite = 17 } = opt;
  const schl = schleife
    ? `<g fill="${fill}">
        <path d="M${cx - 30},${cy + r - 6} Q${cx},${cy + r + 14} ${cx + 30},${cy + r - 6} L${cx + 26},${cy + r + 8} Q${cx},${cy + r + 26} ${cx - 26},${cy + r + 8}Z"/>
        <path d="M${cx - 14},${cy + r + 12} L${cx - 34},${cy + r + 52} L${cx - 22},${cy + r + 46} L${cx - 16},${cy + r + 60} L${cx + 2},${cy + r + 18}Z"/>
        <path d="M${cx + 14},${cy + r + 12} L${cx + 34},${cy + r + 52} L${cx + 22},${cy + r + 46} L${cx + 16},${cy + r + 60} L${cx - 2},${cy + r + 18}Z"/>
      </g>`
    : "";
  return zweig(cx, cy, r, 1, opt) + zweig(cx, cy, r, -1, opt) + schl;
}

// ---------- gemeinsame Defs ----------
const DEFS = `
<linearGradient id="kranzGrad" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#EAF4FF"/><stop offset=".45" stop-color="#A9CFF2"/><stop offset="1" stop-color="#4F8FD3"/>
</linearGradient>
<linearGradient id="buchstabe" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#FFFFFF"/><stop offset=".56" stop-color="#E7EDF3"/>
  <stop offset=".56" stop-color="#7DBBEF"/><stop offset="1" stop-color="#3B82CF"/>
</linearGradient>
<radialGradient id="hgDunkel" cx=".5" cy=".42" r=".75">
  <stop offset="0" stop-color="#23272E"/><stop offset=".6" stop-color="#121418"/><stop offset="1" stop-color="#07080A"/>
</radialGradient>
<radialGradient id="glutRot" cx=".5" cy=".5" r=".5">
  <stop offset="0" stop-color="#9B1C2E" stop-opacity=".55"/><stop offset="1" stop-color="#9B1C2E" stop-opacity="0"/>
</radialGradient>
<radialGradient id="glutBlau" cx=".5" cy=".5" r=".5">
  <stop offset="0" stop-color="#5FA8E8" stop-opacity=".28"/><stop offset="1" stop-color="#5FA8E8" stop-opacity="0"/>
</radialGradient>
<linearGradient id="platte" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#3A3F48"/><stop offset="1" stop-color="#16181C"/>
</linearGradient>
<filter id="schatten" x="-30%" y="-30%" width="160%" height="160%">
  <feDropShadow dx="0" dy="6" stdDeviation="10" flood-color="#000" flood-opacity=".7"/>
</filter>
<filter id="leuchten" x="-30%" y="-30%" width="160%" height="160%">
  <feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>`;

// Panzerplatten im Hintergrund (Anlehnung an das alte Motiv)
function platten(w, h, seed = 3) {
  let s = seed;
  const rnd = () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  let out = "";
  const plattenListe = [
    [[0, 0.08], [0.24, 0], [0.3, 0.28], [0.06, 0.38], [0, 0.34]],
    [[0.74, 0], [1, 0.06], [1, 0.36], [0.92, 0.4], [0.7, 0.26]],
    [[0, 0.66], [0.18, 0.6], [0.28, 0.86], [0.2, 1], [0, 1]],
    [[0.78, 0.62], [1, 0.58], [1, 1], [0.8, 1], [0.7, 0.86]],
    [[0.32, 0.9], [0.68, 0.9], [0.74, 1], [0.26, 1]],
  ];
  for (const p of plattenListe) {
    const pts = p.map(([x, y]) => `${r2(x * w)},${r2(y * h)}`).join(" ");
    out += `<polygon points="${pts}" fill="url(#platte)" opacity="${r2(0.35 + rnd() * 0.2)}" stroke="#4A505A" stroke-opacity=".35" stroke-width="2"/>`;
  }
  // rote Akzentkanten
  out += `<path d="M${0.06 * w},${0.38 * h} L${0.3 * w},${0.28 * h}" stroke="#B3253A" stroke-width="3" opacity=".55"/>
          <path d="M${0.7 * w},${0.26 * h} L${0.92 * w},${0.4 * h}" stroke="#B3253A" stroke-width="3" opacity=".55"/>
          <path d="M${0.18 * w},${0.6 * h} L${0.28 * w},${0.86 * h}" stroke="#B3253A" stroke-width="3" opacity=".4"/>`;
  return out;
}

// ---------- 1) Server-Logo ----------
function serverLogo() {
  const W = 1024, c = 512;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}">
<defs>${DEFS}</defs>
<rect width="${W}" height="${W}" fill="url(#hgDunkel)"/>
${platten(W, W)}
<circle cx="${c}" cy="${c}" r="420" fill="url(#glutRot)"/>
<circle cx="${c}" cy="${c + 10}" r="300" fill="url(#glutBlau)"/>
<g filter="url(#schatten)">
  ${kranz(c, c + 10, 212, { fill: "url(#kranzGrad)", laenge: 70, breite: 21, paare: 12, von: 7 })}
</g>
<g filter="url(#schatten)">
  <path fill="url(#buchstabe)" d="
    M${c - 128},${c - 118} L${c + 128},${c - 118} L${c + 128},${c - 58}
    L${c + 112},${c - 70} Q${c + 96},${c - 80} ${c + 70},${c - 80}
    L${c + 32},${c - 80} L${c + 32},${c + 112} L${c + 52},${c + 126} L${c + 52},${c + 138}
    L${c - 52},${c + 138} L${c - 52},${c + 126} L${c - 32},${c + 112} L${c - 32},${c - 80}
    L${c - 70},${c - 80} Q${c - 96},${c - 80} ${c - 112},${c - 70} L${c - 128},${c - 58} Z"/>
</g>
<text x="${c}" y="232" text-anchor="middle" font-family="Cinzel" font-weight="500" font-size="44" letter-spacing="7" fill="#E9EEF3" filter="url(#schatten)">ONLY THE FINEST WILL</text>
<text x="${c}" y="842" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="76" letter-spacing="4" fill="#F4F7FA" filter="url(#schatten)">TRULY SUCCEED</text>
</svg>`;
}

// ---------- 2) Bot-Logo (AEGIS) ----------
const SCHILD = (cx, top, w, h) => {
  const l = cx - w / 2, r = cx + w / 2, b = top + h;
  return `M${cx},${top} C${cx + w * 0.22},${top + h * 0.07} ${r - w * 0.08},${top + h * 0.06} ${r},${top + h * 0.05}
    L${r},${top + h * 0.5} C${r},${top + h * 0.76} ${cx + w * 0.22},${top + h * 0.9} ${cx},${b}
    C${cx - w * 0.22},${top + h * 0.9} ${l},${top + h * 0.76} ${l},${top + h * 0.5}
    L${l},${top + h * 0.05} C${l + w * 0.08},${top + h * 0.06} ${cx - w * 0.22},${top + h * 0.07} ${cx},${top}Z`;
};

function botLogo() {
  const W = 1024, c = 512;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${W}" viewBox="0 0 ${W} ${W}">
<defs>${DEFS}
  <linearGradient id="schildFlaeche" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#2A2F37"/><stop offset="1" stop-color="#0E1013"/>
  </linearGradient>
  <linearGradient id="rand" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#F3F8FF"/><stop offset="1" stop-color="#4F8FD3"/>
  </linearGradient>
</defs>
<rect width="${W}" height="${W}" fill="url(#hgDunkel)"/>
<circle cx="${c}" cy="${c}" r="460" fill="url(#glutRot)"/>
<circle cx="${c}" cy="${c}" r="340" fill="url(#glutBlau)"/>
<g filter="url(#schatten)">
  <path d="${SCHILD(c, 150, 560, 700)}" fill="url(#schildFlaeche)" stroke="url(#rand)" stroke-width="22" stroke-linejoin="round"/>
  <path d="${SCHILD(c, 196, 480, 610)}" fill="none" stroke="#B3253A" stroke-width="5" opacity=".9"/>
</g>
${kranz(c, 520, 150, { fill: "url(#kranzGrad)", laenge: 46, breite: 13, paare: 9, von: 24, bis: 148, schleife: false })}
<text x="${c}" y="612" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="250" fill="url(#buchstabe)" filter="url(#schatten)">A</text>
</svg>`;
}

// ---------- 3) Bot-Banner ----------
function botBanner() {
  const W = 1360, H = 544;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>${DEFS}
  <linearGradient id="bannerHg" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#1C2026"/><stop offset=".55" stop-color="#0F1114"/><stop offset="1" stop-color="#08090B"/>
  </linearGradient>
  <linearGradient id="linie" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#7DBBEF" stop-opacity="0"/><stop offset=".5" stop-color="#7DBBEF"/><stop offset="1" stop-color="#7DBBEF" stop-opacity="0"/>
  </linearGradient>
  <pattern id="streifen" width="18" height="18" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
    <rect width="2" height="18" fill="#FFFFFF" opacity=".025"/>
  </pattern>
</defs>
<rect width="${W}" height="${H}" fill="url(#bannerHg)"/>
<rect width="${W}" height="${H}" fill="url(#streifen)"/>
<polygon points="0,0 200,0 90,${H} 0,${H}" fill="url(#platte)" opacity=".45"/>
<polygon points="${W},0 ${W - 200},0 ${W - 90},${H} ${W},${H}" fill="url(#platte)" opacity=".45"/>
<path d="M200,0 L90,${H}" stroke="#B3253A" stroke-width="4" opacity=".8"/>
<path d="M${W - 200},0 L${W - 90},${H}" stroke="#B3253A" stroke-width="4" opacity=".8"/>
<ellipse cx="${W / 2}" cy="${H / 2}" rx="560" ry="300" fill="url(#glutRot)" opacity=".6"/>
<g opacity=".13">${kranz(W / 2, H / 2 + 20, 250, { fill: "#A9CFF2", laenge: 70, breite: 21, schleife: false })}</g>
<text x="${W / 2}" y="138" text-anchor="middle" font-family="Cinzel" font-weight="500" font-size="30" letter-spacing="10" fill="#A9CFF2">PERSONENSCHUTZ · DIENSTASSISTENT</text>
<text x="${W / 2}" y="300" text-anchor="middle" font-family="Cinzel" font-weight="700" font-size="190" letter-spacing="26" fill="url(#buchstabe)" filter="url(#schatten)">AEGIS</text>
<rect x="${W / 2 - 300}" y="338" width="600" height="2" fill="url(#linie)"/>
<text x="${W / 2}" y="400" text-anchor="middle" font-family="Inter" font-weight="600" font-size="27" letter-spacing="2" fill="#DDE3EA">Bewerbungen  ·  Tickets  ·  Aufträge  ·  Abmeldungen  ·  Einsatzberichte</text>
<text x="${W / 2}" y="462" text-anchor="middle" font-family="Cinzel" font-weight="500" font-size="24" letter-spacing="6" fill="#8C96A3">ONLY THE FINEST WILL TRULY SUCCEED</text>
</svg>`;
}

// ---------- Rendern ----------
const AUS = path.join(DIR, "ergebnis");
fs.mkdirSync(AUS, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });
for (const [name, svg, w, h] of [
  ["server-logo", serverLogo(), 1024, 1024],
  ["bot-logo", botLogo(), 1024, 1024],
  ["bot-banner", botBanner(), 1360, 544],
]) {
  fs.writeFileSync(path.join(AUS, `${name}.svg`), svg);
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><style>${FONTS} html,body{margin:0;background:#000}</style></head><body>${svg}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: path.join(AUS, `${name}.png`), clip: { x: 0, y: 0, width: w, height: h } });
  console.log("fertig:", name);
}
// Vorschau: Logos als Kreis (so zeigt Discord sie an)
await page.setViewportSize({ width: 900, height: 460 });
const b64 = (f) => fs.readFileSync(path.join(AUS, f)).toString("base64");
await page.setContent(`<html><body style="margin:0;background:#313338;display:flex;gap:40px;padding:30px;align-items:center">
  <img src="data:image/png;base64,${b64("server-logo.png")}" style="width:400px;border-radius:50%">
  <img src="data:image/png;base64,${b64("bot-logo.png")}" style="width:400px;border-radius:50%"></body></html>`);
await page.screenshot({ path: path.join(AUS, "vorschau-kreis.png") });
await browser.close();
