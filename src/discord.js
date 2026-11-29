// Hilfsfunktionen für die Discord-API
import { R } from "./konfig.js";

const API = "https://discord.com/api/v10";

export const RECHT = {
  ANSEHEN: 1n << 10n,
  SCHREIBEN: 1n << 11n,
  LINKS: 1n << 14n,
  DATEIEN: 1n << 15n,
  VERLAUF: 1n << 16n,
  REAKTIONEN: 1n << 6n,
  ADMIN: 1n << 3n,
};
export const VOLLZUGRIFF = String(
  RECHT.ANSEHEN | RECHT.SCHREIBEN | RECHT.LINKS | RECHT.DATEIEN | RECHT.VERLAUF | RECHT.REAKTIONEN,
);

export class DiscordFehler extends Error {
  constructor(status, text, pfad) {
    super(`Discord ${status} bei ${pfad}: ${text}`);
    this.status = status;
  }
}

const warte = (ms) => new Promise((r) => setTimeout(r, ms));

export async function api(env, methode, pfad, body, { grund, dateien } = {}) {
  for (let versuch = 0; versuch < 4; versuch++) {
    const headers = {
      Authorization: `Bot ${env.DISCORD_TOKEN}`,
      "User-Agent": "DiscordBot (personenschutz-bot, 1.0)",
    };
    if (grund) headers["X-Audit-Log-Reason"] = encodeURIComponent(grund);
    const init = { method: methode, headers };
    if (dateien) {
      const fd = new FormData();
      fd.append("payload_json", JSON.stringify(body ?? {}));
      dateien.forEach((d, i) =>
        fd.append(`files[${i}]`, new Blob([d.inhalt], { type: "text/plain; charset=utf-8" }), d.name),
      );
      init.body = fd;
    } else if (body !== undefined) {
      headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    const r = await fetch(API + pfad, init);
    if (r.status === 429) {
      const d = await r.json().catch(() => ({}));
      await warte(Math.min((d.retry_after ?? 1) * 1000, 10000));
      continue;
    }
    if (!r.ok) throw new DiscordFehler(r.status, await r.text(), `${methode} ${pfad}`);
    return r.status === 204 ? null : r.json();
  }
  throw new DiscordFehler(429, "zu viele Anfragen", `${methode} ${pfad}`);
}

// Antwort auf eine aufgeschobene Interaktion nachträglich setzen
export async function antwortBearbeiten(env, interaktion, daten) {
  const r = await fetch(
    `${API}/webhooks/${env.DISCORD_APP_ID}/${interaktion.token}/messages/@original`,
    { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(daten) },
  );
  if (!r.ok) console.log("Antwort bearbeiten fehlgeschlagen", r.status, await r.text());
}

// Signaturprüfung (Pflicht für Discord-Interaktionen)
function hexZuBytes(hex) {
  const b = new Uint8Array(hex.length / 2);
  for (let i = 0; i < b.length; i++) b[i] = parseInt(hex.substr(i * 2, 2), 16);
  return b;
}

export async function pruefeSignatur(request, publicKey) {
  const sig = request.headers.get("X-Signature-Ed25519");
  const zeit = request.headers.get("X-Signature-Timestamp");
  const body = await request.text();
  if (!sig || !zeit || !publicKey) return null;
  try {
    const key = await crypto.subtle.importKey("raw", hexZuBytes(publicKey), { name: "Ed25519" }, false, ["verify"]);
    const ok = await crypto.subtle.verify("Ed25519", key, hexZuBytes(sig), new TextEncoder().encode(zeit + body));
    return ok ? body : null;
  } catch {
    return null;
  }
}

// ---- Serverdaten (Rollen, Kanäle) mit kurzem Zwischenspeicher ----

let cache = { zeit: 0, rollen: null, kanaele: null };

export function cacheLeeren() {
  cache.zeit = 0;
}

export async function serverDaten(env) {
  if (cache.rollen && Date.now() - cache.zeit < 60_000) return cache;
  const [rollen, kanaele] = await Promise.all([
    api(env, "GET", `/guilds/${env.GUILD_ID}/roles`),
    api(env, "GET", `/guilds/${env.GUILD_ID}/channels`),
  ]);
  cache = { zeit: Date.now(), rollen, kanaele };
  return cache;
}

const gleich = (a, b) => a.toLowerCase() === b.toLowerCase();

export const rolleId = (d, name) => d.rollen.find((r) => gleich(r.name, name))?.id;
export const rollenIds = (d, namen) => namen.map((n) => rolleId(d, n)).filter(Boolean);
export const findeKanal = (d, name, typ) =>
  d.kanaele.find((c) => gleich(c.name, name) && (typ === undefined || c.type === typ));

export function istAdmin(member) {
  return (BigInt(member.permissions ?? 0) & RECHT.ADMIN) === RECHT.ADMIN;
}

export function hatRolle(d, member, namen) {
  if (istAdmin(member)) return true;
  const ids = new Set(rollenIds(d, namen));
  return member.roles.some((id) => ids.has(id));
}

export function anzeigeName(member) {
  return member.nick || member.user.global_name || member.user.username;
}

// Fraktionsmanagement: darf alles sehen, in privaten Bereichen aber nicht schreiben
export const NUR_LESEN = {
  allow: String(RECHT.ANSEHEN | RECHT.VERLAUF),
  deny: String(RECHT.SCHREIBEN | (1n << 38n) | (1n << 35n) | (1n << 36n) | (1n << 20n)), // Schreiben, Threads, Verbinden
};

export function beobachter(d) {
  const id = rolleId(d, R.FRAKTIONSMANAGEMENT);
  return id ? [{ id, type: 0, ...NUR_LESEN }] : [];
}

// Kategorie suchen oder mit privaten Rechten (nur Team) anlegen
export async function kategorieSichern(env, name, teamRollen) {
  const d = await serverDaten(env);
  const vorhanden = findeKanal(d, name, 4);
  if (vorhanden) return vorhanden.id;
  const kat = await api(env, "POST", `/guilds/${env.GUILD_ID}/channels`, {
    name,
    type: 4,
    permission_overwrites: [
      { id: env.GUILD_ID, type: 0, deny: String(RECHT.ANSEHEN), allow: "0" },
      ...rollenIds(d, teamRollen).map((id) => ({ id, type: 0, allow: VOLLZUGRIFF, deny: "0" })),
      ...beobachter(d),
    ],
  }, { grund: "Bot: Kategorie angelegt" });
  cacheLeeren();
  return kat.id;
}

// Privaten Kanal für eine Person + Team anlegen
export async function privatenKanalAnlegen(env, { name, kategorieId, nutzerId, teamRollen, thema }) {
  const d = await serverDaten(env);
  return api(env, "POST", `/guilds/${env.GUILD_ID}/channels`, {
    name,
    type: 0,
    parent_id: kategorieId,
    topic: thema,
    permission_overwrites: [
      { id: env.GUILD_ID, type: 0, deny: String(RECHT.ANSEHEN), allow: "0" },
      { id: nutzerId, type: 1, allow: VOLLZUGRIFF, deny: "0" },
      ...rollenIds(d, teamRollen).map((id) => ({ id, type: 0, allow: VOLLZUGRIFF, deny: "0" })),
      ...beobachter(d),
    ],
  }, { grund: "Bot: privater Kanal" });
}

export function kurzname(text) {
  return (
    text.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 20) ||
    "nutzer"
  );
}

export async function dmSenden(env, nutzerId, daten) {
  try {
    const dm = await api(env, "POST", "/users/@me/channels", { recipient_id: nutzerId });
    await api(env, "POST", `/channels/${dm.id}/messages`, daten);
  } catch (e) {
    console.log("DM nicht möglich", e.message); // DMs geschlossen – egal
  }
}

// ---- Bausteine für Nachrichten ----

export const knopf = (custom_id, label, emoji, style = 1, disabled = false) => ({
  type: 2, style, label, custom_id, emoji: emoji ? { name: emoji } : undefined, disabled,
});
export const reihe = (...components) => ({ type: 1, components });
export const textfeld = (custom_id, label, { lang = false, pflicht = true, max = 1000, platzhalter } = {}) =>
  reihe({
    type: 4, custom_id, label, style: lang ? 2 : 1, required: pflicht, max_length: max, placeholder: platzhalter,
  });

// Werte aus einem abgeschickten Formular auslesen
export function formularWerte(interaktion) {
  const werte = {};
  const durchlaufe = (liste) => {
    for (const k of liste ?? []) {
      if (k.custom_id && typeof k.value === "string") werte[k.custom_id] = k.value.trim();
      if (k.components) durchlaufe(k.components);
      if (k.component) durchlaufe([k.component]);
    }
  };
  durchlaufe(interaktion.data.components);
  return werte;
}

const zeitFormat = new Intl.DateTimeFormat("de-DE", {
  timeZone: "Europe/Berlin", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit",
});
export const formatZeit = (d) => zeitFormat.format(new Date(d));
