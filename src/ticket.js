// Tickets: Art wählen → Formular → privater Kanal mit dem Management
import {
  api, anzeigeName, kurzname, kategorieSichern, privatenKanalAnlegen, formularWerte, textfeld, knopf, reihe,
} from "./discord.js";
import { formular, nachricht } from "./antwort.js";
import { speicher } from "./speicher.js";
import { kanalExistiert } from "./kanaele.js";
import { avatar } from "./bewerbung.js";
import { KAT, TEAM_TICKET, TICKET_ARTEN, FARBE } from "./konfig.js";

export function ticketFormular(art) {
  const a = TICKET_ARTEN[art];
  if (!a) return nachricht("Unbekannte Ticket-Art.");
  return formular(`ticm:${art}`, `${a.emoji} Ticket: ${a.name}`, [
    textfeld("betreff", "Betreff", { max: 100 }),
    textfeld("beschreibung", "Beschreibe dein Anliegen", { lang: true, max: 2000 }),
  ]);
}

export async function ticketErstellen(env, i, art) {
  const a = TICKET_ARTEN[art];
  if (!a) return "Unbekannte Ticket-Art.";
  const w = formularWerte(i);
  const m = i.member;
  const uid = m.user.id;
  const sp = speicher(env);

  const offen = await sp.offenerKanal(uid, "ticket");
  if (offen) {
    if (await kanalExistiert(env, offen)) return `Du hast bereits ein offenes Ticket: <#${offen}>`;
    await sp.kanalSchliessen(offen);
  }

  const nummer = await sp.naechsteNummer("ticket");
  const katId = await kategorieSichern(env, KAT.TICKETS, TEAM_TICKET);
  const kanal = await privatenKanalAnlegen(env, {
    name: `ticket-${String(nummer).padStart(4, "0")}-${kurzname(anzeigeName(m))}`,
    kategorieId: katId,
    nutzerId: uid,
    teamRollen: TEAM_TICKET,
    thema: `${a.name}: ${w.betreff}`,
  });
  await sp.kanalSpeichern({ kanalId: kanal.id, art: "ticket", nutzerId: uid, nummer });

  await api(env, "POST", `/channels/${kanal.id}/messages`, {
    content: `<@${uid}> Danke für dein Ticket! Das Management kümmert sich so schnell wie möglich darum.`,
    allowed_mentions: { users: [uid] },
    embeds: [{
      title: `${a.emoji} ${a.name} – Ticket #${nummer}`,
      color: FARBE.GOLD,
      author: { name: anzeigeName(m), icon_url: avatar(m.user) },
      fields: [
        { name: "Betreff", value: w.betreff || "–" },
        { name: "Anliegen", value: (w.beschreibung || "–").slice(0, 1024) },
      ],
      footer: { text: "Mit 🔒 Schließen wird das Ticket archiviert." },
      timestamp: new Date().toISOString(),
    }],
    components: [reihe(knopf("kanal:zu", "Schließen", "🔒", 2))],
  });
  return `✅ Dein Ticket wurde erstellt: <#${kanal.id}>`;
}
