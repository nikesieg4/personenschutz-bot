// Gemeinsame Funktionen für private Kanäle (Bewerbungen und Tickets):
// Schließen mit Verlauf ins Archiv, Personen hinzufügen, Knöpfe deaktivieren
import {
  api, serverDaten, findeKanal, hatRolle, anzeigeName, rollenIds, VOLLZUGRIFF, RECHT, formatZeit, cacheLeeren,
} from "./discord.js";
import { speicher } from "./speicher.js";
import { K, KAT, MANAGEMENT, TEAM_BEWERBUNG, TEAM_TICKET, FARBE } from "./konfig.js";

export const teamFuer = (art) => (art === "bewerbung" ? TEAM_BEWERBUNG : TEAM_TICKET);

export async function kanalExistiert(env, kanalId) {
  try {
    await api(env, "GET", `/channels/${kanalId}`);
    return true;
  } catch (e) {
    if (e.status === 404) return false;
    throw e;
  }
}

// Alle Knöpfe einer Nachricht deaktivieren, nur „Schließen“ bleibt aktiv
export async function knoepfeDeaktivieren(env, kanalId, nachricht) {
  const components = (nachricht.components ?? []).map((zeile) => ({
    type: 1,
    components: zeile.components.map((k) => ({ ...k, disabled: k.custom_id !== "kanal:zu" })),
  }));
  await api(env, "PATCH", `/channels/${kanalId}/messages/${nachricht.id}`, { components });
}

async function archivSichern(env) {
  const d = await serverDaten(env);
  const vorhanden = findeKanal(d, K.ARCHIV, 0);
  if (vorhanden) return vorhanden.id;
  const kat = findeKanal(d, KAT.MANAGEMENT, 4);
  const rechte = kat?.permission_overwrites?.length
    ? kat.permission_overwrites
    : [
        { id: env.GUILD_ID, type: 0, deny: String(RECHT.ANSEHEN), allow: "0" },
        ...rollenIds(d, MANAGEMENT).map((id) => ({ id, type: 0, allow: VOLLZUGRIFF, deny: "0" })),
      ];
  const kanal = await api(env, "POST", `/guilds/${env.GUILD_ID}/channels`, {
    name: K.ARCHIV,
    type: 0,
    parent_id: kat?.id,
    topic: "Verläufe geschlossener Bewerbungen und Tickets",
    permission_overwrites: rechte,
  }, { grund: "Bot: Archiv angelegt" });
  cacheLeeren();
  return kanal.id;
}

async function verlaufHolen(env, kanalId) {
  const alle = [];
  let vor;
  for (let seite = 0; seite < 10; seite++) {
    const teil = await api(env, "GET", `/channels/${kanalId}/messages?limit=100${vor ? `&before=${vor}` : ""}`);
    alle.push(...teil);
    if (teil.length < 100) break;
    vor = teil[teil.length - 1].id;
  }
  alle.reverse();
  const zeilen = [];
  for (const m of alle) {
    zeilen.push(`[${formatZeit(m.timestamp)}] ${m.author.global_name || m.author.username}: ${m.content || ""}`);
    for (const e of m.embeds ?? []) {
      if (e.title) zeilen.push(`    ┃ ${e.title}`);
      if (e.description) zeilen.push(...e.description.split("\n").map((z) => `    ┃ ${z}`));
      for (const f of e.fields ?? []) zeilen.push(`    ┃ ${f.name}: ${f.value.replace(/\n/g, " / ")}`);
    }
    for (const a of m.attachments ?? []) zeilen.push(`    📎 ${a.filename}: ${a.url}`);
  }
  return { text: zeilen.join("\n") || "(keine Nachrichten)", anzahl: alle.length };
}

export async function kanalSchliessen(env, i) {
  const sp = speicher(env);
  const eintrag = await sp.kanalHolen(i.channel_id);
  if (!eintrag) return "Dieser Kanal wird nicht vom Bot verwaltet.";
  const d = await serverDaten(env);
  const darf =
    hatRolle(d, i.member, teamFuer(eintrag.art)) ||
    (eintrag.art === "ticket" && i.member.user.id === eintrag.nutzer_id);
  if (!darf) return "Du darfst diesen Kanal nicht schließen.";

  await api(env, "POST", `/channels/${i.channel_id}/messages`, {
    content: `🔒 Wird von <@${i.member.user.id}> geschlossen …`,
    allowed_mentions: { parse: [] },
  });

  const kanal = await api(env, "GET", `/channels/${i.channel_id}`);
  const verlauf = await verlaufHolen(env, i.channel_id);
  const archivId = await archivSichern(env);
  const titel = eintrag.art === "bewerbung" ? "Bewerbung" : "Ticket";
  await api(env, "POST", `/channels/${archivId}/messages`, {
    embeds: [{
      title: `📁 ${titel} #${eintrag.nummer ?? "?"} geschlossen`,
      color: FARBE.GRAU,
      fields: [
        { name: "Kanal", value: kanal.name, inline: true },
        { name: "Eröffnet von", value: `<@${eintrag.nutzer_id}>`, inline: true },
        { name: "Geschlossen von", value: `<@${i.member.user.id}>`, inline: true },
        { name: "Eröffnet am", value: formatZeit(eintrag.erstellt), inline: true },
        { name: "Nachrichten", value: String(verlauf.anzahl), inline: true },
      ],
      timestamp: new Date().toISOString(),
    }],
    attachments: [{ id: 0, filename: `${kanal.name}.txt` }],
    allowed_mentions: { parse: [] },
  }, { dateien: [{ name: `${kanal.name}.txt`, inhalt: verlauf.text }] });

  await sp.kanalSchliessen(i.channel_id);
  await api(env, "DELETE", `/channels/${i.channel_id}`, undefined, {
    grund: `${titel} geschlossen von ${anzeigeName(i.member)}`,
  });
  return null; // Kanal ist weg, keine Antwort nötig
}

export async function personHinzufuegen(env, i) {
  const eintrag = await speicher(env).kanalHolen(i.channel_id);
  if (!eintrag || !eintrag.offen) return "Das geht nur in einem offenen Ticket- oder Bewerbungskanal.";
  const d = await serverDaten(env);
  if (!hatRolle(d, i.member, teamFuer(eintrag.art))) return "Dazu hast du keine Berechtigung.";
  const nutzerId = i.data.options.find((o) => o.name === "nutzer").value;
  await api(env, "PUT", `/channels/${i.channel_id}/permissions/${nutzerId}`, {
    type: 1, allow: VOLLZUGRIFF, deny: "0",
  }, { grund: `Hinzugefügt von ${anzeigeName(i.member)}` });
  await api(env, "POST", `/channels/${i.channel_id}/messages`, {
    content: `➕ <@${nutzerId}> wurde von <@${i.member.user.id}> hinzugefügt.`,
    allowed_mentions: { users: [nutzerId] },
  });
  return "Hinzugefügt.";
}
