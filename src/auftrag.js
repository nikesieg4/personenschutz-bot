// Auftragsanfragen: Formular → Leitstelle mit Knopf „Übernehmen“
import {
  api, serverDaten, findeKanal, rolleId, hatRolle, anzeigeName, formularWerte, textfeld, knopf, reihe, dmSenden,
} from "./discord.js";
import { formular, json, nachricht } from "./antwort.js";
import { avatar } from "./bewerbung.js";
import { K, R, TEAM_AUFTRAG, FARBE } from "./konfig.js";

export function auftragFormular() {
  return formular("auf:modal", "Personenschutz anfragen", [
    textfeld("klient", "Name des Klienten (RP)", { max: 80 }),
    textfeld("zeit", "Datum und Uhrzeit", { max: 80, platzhalter: "z. B. Samstag, 20 Uhr" }),
    textfeld("ort", "Ort / Route", { max: 200 }),
    textfeld("umfang", "Anzahl Schutzpersonen und Gefährdung", { max: 200 }),
    textfeld("details", "Weitere Details", { lang: true, pflicht: false, max: 1000 }),
  ]);
}

export async function auftragEinreichen(env, i) {
  const w = formularWerte(i);
  const d = await serverDaten(env);
  const kanal = findeKanal(d, K.LEITSTELLE, 0);
  if (!kanal) return `Der Kanal ${K.LEITSTELLE} wurde nicht gefunden. Bitte melde dich beim Management.`;
  const leitstelle = rolleId(d, R.LEITSTELLE);
  const uid = i.member.user.id;

  await api(env, "POST", `/channels/${kanal.id}/messages`, {
    content: leitstelle ? `<@&${leitstelle}> Neue Auftragsanfrage` : "Neue Auftragsanfrage",
    allowed_mentions: { roles: leitstelle ? [leitstelle] : [] },
    embeds: [{
      title: "💼 Auftragsanfrage",
      color: FARBE.LEITSTELLE,
      author: { name: anzeigeName(i.member), icon_url: avatar(i.member.user) },
      fields: [
        { name: "Klient", value: w.klient || "–", inline: true },
        { name: "Wann", value: w.zeit || "–", inline: true },
        { name: "Angefragt von", value: `<@${uid}>`, inline: true },
        { name: "Ort / Route", value: w.ort || "–" },
        { name: "Umfang / Gefährdung", value: w.umfang || "–" },
        ...(w.details ? [{ name: "Details", value: w.details.slice(0, 1024) }] : []),
        { name: "Status", value: "🟡 Offen" },
      ],
      timestamp: new Date().toISOString(),
    }],
    components: [reihe(knopf(`auf:nehmen:${uid}`, "Übernehmen", "🛡️", 3))],
  });
  return "✅ Deine Anfrage wurde an die Leitstelle weitergeleitet. Wir melden uns bei dir.";
}

// ---- Objektschutz (Grundstücke, Firmen, Basen) ----

export function objektFormular() {
  return formular("obj:modal", "Objektschutz anfragen", [
    textfeld("auftraggeber", "Auftraggeber (Name / Firma / Fraktion)", { max: 80 }),
    textfeld("objekt", "Objekt / Adresse", { max: 150, platzhalter: "z. B. Villa am Wannsee, Lagerhalle Nord" }),
    textfeld("zeit", "Zeitraum", { max: 100, platzhalter: "z. B. Samstag 18–22 Uhr" }),
    textfeld("umfang", "Anzahl Wachposten und Gefährdung", { max: 200 }),
    textfeld("details", "Weitere Details (Zugänge, Besonderheiten)", { lang: true, pflicht: false, max: 1000 }),
  ]);
}

export async function objektEinreichen(env, i) {
  const w = formularWerte(i);
  const d = await serverDaten(env);
  const kanal = findeKanal(d, K.LEITSTELLE, 0);
  if (!kanal) return `Der Kanal ${K.LEITSTELLE} wurde nicht gefunden. Bitte melde dich beim Management.`;
  const leitstelle = rolleId(d, R.LEITSTELLE);
  const uid = i.member.user.id;

  await api(env, "POST", `/channels/${kanal.id}/messages`, {
    content: leitstelle ? `<@&${leitstelle}> Neue Objektschutz-Anfrage` : "Neue Objektschutz-Anfrage",
    allowed_mentions: { roles: leitstelle ? [leitstelle] : [] },
    embeds: [{
      title: "🏠 Objektschutz-Anfrage",
      color: FARBE.BLAU,
      author: { name: anzeigeName(i.member), icon_url: avatar(i.member.user) },
      fields: [
        { name: "Auftraggeber", value: w.auftraggeber || "–", inline: true },
        { name: "Zeitraum", value: w.zeit || "–", inline: true },
        { name: "Angefragt von", value: `<@${uid}>`, inline: true },
        { name: "Objekt / Adresse", value: w.objekt || "–" },
        { name: "Wachposten / Gefährdung", value: w.umfang || "–" },
        ...(w.details ? [{ name: "Details", value: w.details.slice(0, 1024) }] : []),
        { name: "Status", value: "🟡 Offen" },
      ],
      timestamp: new Date().toISOString(),
    }],
    components: [reihe(knopf(`auf:nehmen:${uid}`, "Übernehmen", "🛡️", 3))],
  });
  return "✅ Ihre Objektschutz-Anfrage wurde an die Leitstelle weitergeleitet. Wir melden uns bei Ihnen.";
}

// Knopf „Übernehmen“ – aktualisiert die Nachricht direkt
export async function auftragUebernehmen(env, ctx, i, anfragerId) {
  const d = await serverDaten(env);
  if (!hatRolle(d, i.member, TEAM_AUFTRAG)) return nachricht("Nur Leitstelle, Detail Leader und Management.");
  const embed = { ...i.message.embeds[0], color: FARBE.GRUEN };
  embed.fields = embed.fields.map((f) =>
    f.name === "Status" ? { name: "Status", value: `🟢 Übernommen von <@${i.member.user.id}>` } : f,
  );
  ctx.waitUntil(dmSenden(env, anfragerId, {
    content: `🛡️ Deine Anfrage bei Titan wurde von **${anzeigeName(i.member)}** übernommen. ` +
      "Du wirst in Kürze kontaktiert.",
  }));
  return json({
    type: 7,
    data: {
      embeds: [embed],
      components: [reihe(knopf("auf:erledigt", "Übernommen", "✅", 2, true))],
      allowed_mentions: { parse: [] },
    },
  });
}
