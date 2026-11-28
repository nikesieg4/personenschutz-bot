// Bewerbungen: Formular → privater Kanal → Annehmen / Ablehnen
import {
  api, serverDaten, rolleId, rollenIds, hatRolle, anzeigeName, kurzname, kategorieSichern, privatenKanalAnlegen,
  formularWerte, textfeld, knopf, reihe, dmSenden,
} from "./discord.js";
import { formular, nachricht } from "./antwort.js";
import { speicher } from "./speicher.js";
import { kanalExistiert, knoepfeDeaktivieren } from "./kanaele.js";
import { R, KAT, TEAM_BEWERBUNG, ROLLEN_BEI_ANNAHME, FARBE } from "./konfig.js";

export const avatar = (u) =>
  u.avatar ? `https://cdn.discordapp.com/avatars/${u.id}/${u.avatar}.png` : undefined;

export function bewerbungFormular() {
  return formular("bew:modal", "Bewerbung", [
    textfeld("rpname", "Name im RP (Vor- und Nachname)", { max: 60 }),
    textfeld("alter", "Alter (OOC)", { max: 3 }),
    textfeld("erfahrung", "Bisherige RP-Erfahrung", { lang: true, platzhalter: "Fraktionen, Server, Dauer …" }),
    textfeld("motivation", "Warum möchtest du zum Personenschutz?", { lang: true }),
    textfeld("verfuegbarkeit", "Verfügbarkeit (Tage / Uhrzeiten)", { max: 200 }),
  ]);
}

export async function bewerbungEinreichen(env, i) {
  const w = formularWerte(i);
  const m = i.member;
  const uid = m.user.id;
  const sp = speicher(env);

  const offen = await sp.offenerKanal(uid, "bewerbung");
  if (offen) {
    if (await kanalExistiert(env, offen)) return `Du hast bereits eine offene Bewerbung: <#${offen}>`;
    await sp.kanalSchliessen(offen);
  }

  const nummer = await sp.naechsteNummer("bewerbung");
  const katId = await kategorieSichern(env, KAT.BEWERBUNGEN, TEAM_BEWERBUNG);
  const kanal = await privatenKanalAnlegen(env, {
    name: `bewerbung-${String(nummer).padStart(3, "0")}-${kurzname(anzeigeName(m))}`,
    kategorieId: katId,
    nutzerId: uid,
    teamRollen: TEAM_BEWERBUNG,
    thema: `Bewerbung von ${anzeigeName(m)}`,
  });
  await sp.kanalSpeichern({ kanalId: kanal.id, art: "bewerbung", nutzerId: uid, nummer });

  const d = await serverDaten(env);
  const hr = rolleId(d, R.HR);
  await api(env, "POST", `/channels/${kanal.id}/messages`, {
    content: `<@${uid}>${hr ? ` <@&${hr}>` : ""}`,
    allowed_mentions: { users: [uid], roles: hr ? [hr] : [] },
    embeds: [{
      title: `📝 Bewerbung #${nummer}`,
      color: FARBE.BLAU,
      author: { name: anzeigeName(m), icon_url: avatar(m.user) },
      fields: [
        { name: "Name im RP", value: w.rpname || "–", inline: true },
        { name: "Alter", value: w.alter || "–", inline: true },
        { name: "Discord", value: `<@${uid}>`, inline: true },
        { name: "Erfahrung", value: (w.erfahrung || "–").slice(0, 1024) },
        { name: "Motivation", value: (w.motivation || "–").slice(0, 1024) },
        { name: "Verfügbarkeit", value: w.verfuegbarkeit || "–" },
      ],
      footer: { text: `Nutzer-ID ${uid}` },
      timestamp: new Date().toISOString(),
    }],
    components: [reihe(
      knopf("bew:ja", "Annehmen", "✅", 3),
      knopf("bew:nein", "Ablehnen", "❌", 4),
      knopf("kanal:zu", "Schließen", "🔒", 2),
    )],
  });
  await api(env, "POST", `/channels/${kanal.id}/messages`, {
    content: "Danke für deine Bewerbung! Die Personalabteilung meldet sich hier bei dir. " +
      "Du kannst in diesem Kanal auch Fragen stellen.",
  });
  return `✅ Deine Bewerbung ist eingegangen: <#${kanal.id}>`;
}

async function pruefen(env, i) {
  const d = await serverDaten(env);
  if (!hatRolle(d, i.member, TEAM_BEWERBUNG))
    return { fehler: "Nur die Personalabteilung und das Management dürfen Bewerbungen bearbeiten." };
  const eintrag = await speicher(env).kanalHolen(i.channel_id);
  if (!eintrag || !eintrag.offen || eintrag.art !== "bewerbung")
    return { fehler: "Zu diesem Kanal gibt es keine offene Bewerbung." };
  return { d, eintrag };
}

export async function bewerbungAnnehmen(env, i) {
  const { fehler, d, eintrag } = await pruefen(env, i);
  if (fehler) return fehler;
  const ids = rollenIds(d, ROLLEN_BEI_ANNAHME);
  try {
    for (const id of ids)
      await api(env, "PUT", `/guilds/${env.GUILD_ID}/members/${eintrag.nutzer_id}/roles/${id}`, undefined, {
        grund: `Bewerbung angenommen von ${anzeigeName(i.member)}`,
      });
  } catch (e) {
    if (e.status === 404) return "Der Bewerber ist nicht mehr auf dem Server.";
    throw e;
  }
  await knoepfeDeaktivieren(env, i.channel_id, i.message);
  await api(env, "POST", `/channels/${i.channel_id}/messages`, {
    content: `✅ <@${eintrag.nutzer_id}>, deine Bewerbung wurde von <@${i.member.user.id}> **angenommen**. ` +
      `Willkommen im Team! Du hast die Rollen **${ROLLEN_BEI_ANNAHME.join("**, **")}** erhalten.`,
    allowed_mentions: { users: [eintrag.nutzer_id] },
  });
  await dmSenden(env, eintrag.nutzer_id, {
    content: "✅ Deine Bewerbung beim Personenschutz wurde **angenommen**. Willkommen im Team!",
  });
  return "Bewerbung angenommen.";
}

// Knopf „Ablehnen“: erst nach dem Grund fragen
export async function ablehnenFormular(env, i) {
  const { fehler } = await pruefen(env, i);
  if (fehler) return nachricht(fehler);
  return formular(`bew:grund:${i.message.id}`, "Bewerbung ablehnen", [
    textfeld("grund", "Grund (sieht der Bewerber)", { lang: true, max: 1000 }),
  ]);
}

export async function bewerbungAblehnen(env, i, nachrichtId) {
  const { fehler, eintrag } = await pruefen(env, i);
  if (fehler) return fehler;
  const { grund } = formularWerte(i);
  const original = await api(env, "GET", `/channels/${i.channel_id}/messages/${nachrichtId}`);
  await knoepfeDeaktivieren(env, i.channel_id, original);
  await api(env, "POST", `/channels/${i.channel_id}/messages`, {
    content: `❌ <@${eintrag.nutzer_id}>, deine Bewerbung wurde leider **abgelehnt**.`,
    embeds: [{ title: "Begründung", description: grund, color: FARBE.ROT }],
    allowed_mentions: { users: [eintrag.nutzer_id] },
  });
  await dmSenden(env, eintrag.nutzer_id, {
    content: "❌ Deine Bewerbung beim Personenschutz wurde leider **abgelehnt**.",
    embeds: [{ title: "Begründung", description: grund, color: FARBE.ROT }],
  });
  return "Bewerbung abgelehnt. Mit 🔒 Schließen kommt der Verlauf ins Archiv.";
}
