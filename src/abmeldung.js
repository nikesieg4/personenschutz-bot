// Abmeldungen: /abmelden setzt „Beurlaubt“, der Cron nimmt die Rolle nach Ablauf wieder weg
import { api, serverDaten, findeKanal, rolleId, hatRolle } from "./discord.js";
import { speicher } from "./speicher.js";
import { K, R, MANAGEMENT, FARBE } from "./konfig.js";

const TAG = 86_400_000;

function berlinTeile(ts) {
  const teile = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Berlin", year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(ts));
  const o = {};
  for (const t of teile) if (t.type !== "literal") o[t.type] = Number(t.value);
  return o;
}

function versatz(ts) {
  const t = berlinTeile(ts);
  return Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second) - Math.floor(ts / 1000) * 1000;
}

// Zeitpunkt 00:00 Uhr deutscher Zeit am angegebenen Tag
export function tagesbeginn(j, m, t) {
  const utc = Date.UTC(j, m - 1, t);
  let ts = utc - versatz(utc);
  ts = utc - versatz(ts);
  return ts;
}

const zweistellig = (n) => String(n).padStart(2, "0");

// "24.12.2026", "24.12.26", "24.12." oder "24.12"
export function datumLesen(text, jetzt = Date.now()) {
  const treffer = /^\s*(\d{1,2})\.(\d{1,2})\.?(\d{2}|\d{4})?\s*$/.exec(text ?? "");
  if (!treffer) return null;
  const t = Number(treffer[1]);
  const m = Number(treffer[2]);
  const heute = berlinTeile(jetzt);
  let j = treffer[3] ? Number(treffer[3]) : heute.year;
  if (j < 100) j += 2000;
  const probe = new Date(Date.UTC(j, m - 1, t));
  if (probe.getUTCDate() !== t || probe.getUTCMonth() !== m - 1) return null;
  if (!treffer[3] && tagesbeginn(j, m, t) < tagesbeginn(heute.year, heute.month, heute.day)) j += 1;
  return { ts: tagesbeginn(j, m, t), text: `${zweistellig(t)}.${zweistellig(m)}.${j}` };
}

export function heute(jetzt = Date.now()) {
  const h = berlinTeile(jetzt);
  return { ts: tagesbeginn(h.year, h.month, h.day), text: `${zweistellig(h.day)}.${zweistellig(h.month)}.${h.year}` };
}

const STATUS = {
  geplant: { text: "🗓️ Geplant", farbe: FARBE.GOLD },
  aktiv: { text: "🟡 Abgemeldet", farbe: FARBE.GOLD },
  beendet: { text: "✅ Zurück", farbe: FARBE.GRAU },
};

function abmeldungEmbed(a, status, zusatz) {
  return {
    title: "🏖️ Abmeldung",
    description: `<@${a.nutzer_id}>`,
    color: STATUS[status].farbe,
    fields: [
      { name: "Zeitraum", value: `${a.von_text} – ${a.bis_text}`, inline: true },
      { name: "Status", value: STATUS[status].text + (zusatz ? ` (${zusatz})` : ""), inline: true },
      { name: "Grund", value: a.grund },
    ],
  };
}

async function nachrichtAktualisieren(env, a, status, zusatz) {
  if (!a.kanal_id || !a.nachricht_id) return;
  try {
    await api(env, "PATCH", `/channels/${a.kanal_id}/messages/${a.nachricht_id}`, {
      embeds: [abmeldungEmbed(a, status, zusatz)],
    });
  } catch (e) {
    console.log("Abmeldungsnachricht nicht änderbar", e.message);
  }
}

async function rolle(env, nutzerId, setzen) {
  const d = await serverDaten(env);
  const id = rolleId(d, R.BEURLAUBT);
  if (!id) return;
  try {
    await api(env, setzen ? "PUT" : "DELETE", `/guilds/${env.GUILD_ID}/members/${nutzerId}/roles/${id}`, undefined, {
      grund: setzen ? "Abmeldung" : "Abmeldung beendet",
    });
  } catch (e) {
    if (e.status !== 404) throw e; // Nutzer nicht mehr auf dem Server
  }
}

async function beenden(env, a, zusatz) {
  await speicher(env).abmeldungStatus(a.id, "beendet");
  if (a.status === "aktiv") await rolle(env, a.nutzer_id, false);
  await nachrichtAktualisieren(env, a, "beendet", zusatz);
}

export async function abmelden(env, i) {
  const d = await serverDaten(env);
  if (!hatRolle(d, i.member, [R.MITARBEITER, ...MANAGEMENT])) return "Abmelden können nur Mitarbeiter.";
  const opt = Object.fromEntries((i.data.options ?? []).map((o) => [o.name, o.value]));

  const von = opt.von ? datumLesen(opt.von) : heute();
  const bis = datumLesen(opt.bis);
  if (!von || !bis) return "Bitte das Datum im Format TT.MM.JJJJ angeben, z. B. 24.12.2026.";
  const h = heute();
  if (bis.ts < h.ts) return "Das Enddatum liegt in der Vergangenheit.";
  if (von.ts > bis.ts) return "Der erste Tag liegt nach dem letzten Tag.";
  if (bis.ts - Math.max(von.ts, h.ts) > 180 * TAG) return "Eine Abmeldung kann höchstens 180 Tage dauern.";

  const kanal = findeKanal(d, K.ABMELDUNGEN, 0);
  if (!kanal) return `Der Kanal ${K.ABMELDUNGEN} wurde nicht gefunden.`;

  const sp = speicher(env);
  const uid = i.member.user.id;
  const alte = await sp.offeneAbmeldungen(uid);
  for (const a of alte) await beenden(env, a, "ersetzt");

  const jetzt = Date.now();
  const status = von.ts <= jetzt ? "aktiv" : "geplant";
  const a = {
    nutzer_id: uid, von_ts: von.ts, bis_ts: bis.ts + TAG, von_text: von.text, bis_text: bis.text,
    grund: opt.grund, status,
  };
  a.id = await sp.abmeldungAnlegen({
    nutzerId: uid, vonTs: a.von_ts, bisTs: a.bis_ts, vonText: a.von_text, bisText: a.bis_text, grund: a.grund, status,
  });
  if (status === "aktiv") await rolle(env, uid, true);

  const n = await api(env, "POST", `/channels/${kanal.id}/messages`, {
    embeds: [abmeldungEmbed(a, status)],
    allowed_mentions: { parse: [] },
  });
  await sp.abmeldungNachricht(a.id, kanal.id, n.id);

  return status === "aktiv"
    ? `✅ Du bist bis einschließlich **${bis.text}** abgemeldet. Danach wird die Rolle automatisch entfernt. ` +
        "Früher zurück? → `/zurueckmelden`"
    : `✅ Deine Abmeldung vom **${von.text}** bis **${bis.text}** ist eingetragen.`;
}

export async function zurueckmelden(env, i) {
  const offen = await speicher(env).offeneAbmeldungen(i.member.user.id);
  if (!offen.length) return "Du bist gerade nicht abgemeldet.";
  for (const a of offen) await beenden(env, a, "vorzeitig");
  return "✅ Willkommen zurück! Deine Abmeldung ist beendet.";
}

// Vom Cron aufgerufen
export async function abmeldungenPruefen(env) {
  const sp = speicher(env);
  const { starten, beenden: ende } = await sp.faelligeAbmeldungen(Date.now());
  for (const a of ende) await beenden(env, a);
  for (const a of starten) {
    await sp.abmeldungStatus(a.id, "aktiv");
    await rolle(env, a.nutzer_id, true);
    await nachrichtAktualisieren(env, a, "aktiv");
  }
}
