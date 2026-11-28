// Einsatzberichte: /einsatzbericht → Formular → #einsatzberichte
import { api, serverDaten, findeKanal, hatRolle, anzeigeName, formularWerte, textfeld } from "./discord.js";
import { formular, nachricht } from "./antwort.js";
import { speicher } from "./speicher.js";
import { avatar } from "./bewerbung.js";
import { K, R, MANAGEMENT, FARBE } from "./konfig.js";

export async function berichtFormular(env, i) {
  const d = await serverDaten(env);
  if (!hatRolle(d, i.member, [R.MITARBEITER, ...MANAGEMENT]))
    return nachricht("Einsatzberichte können nur Mitarbeiter schreiben.");
  return formular("ber:modal", "Einsatzbericht", [
    textfeld("einsatz", "Einsatz / Klient", { max: 100 }),
    textfeld("zeit", "Datum und Uhrzeit", { max: 80 }),
    textfeld("kraefte", "Beteiligte Kräfte", { max: 300 }),
    textfeld("verlauf", "Verlauf", { lang: true, max: 3500 }),
    textfeld("besonderheiten", "Besonderheiten / Vorkommnisse", { lang: true, pflicht: false, max: 1000 }),
  ]);
}

export async function berichtEinreichen(env, i) {
  const w = formularWerte(i);
  const d = await serverDaten(env);
  const kanal = findeKanal(d, K.BERICHTE, 0);
  if (!kanal) return `Der Kanal ${K.BERICHTE} wurde nicht gefunden.`;
  const nummer = await speicher(env).naechsteNummer("bericht");
  await api(env, "POST", `/channels/${kanal.id}/messages`, {
    embeds: [{
      title: `📄 Einsatzbericht #${nummer}: ${w.einsatz}`,
      color: FARBE.BLAU,
      author: { name: anzeigeName(i.member), icon_url: avatar(i.member.user) },
      description: w.verlauf,
      fields: [
        { name: "Datum / Uhrzeit", value: w.zeit || "–", inline: true },
        { name: "Verfasser", value: `<@${i.member.user.id}>`, inline: true },
        { name: "Beteiligte Kräfte", value: w.kraefte || "–" },
        ...(w.besonderheiten ? [{ name: "Besonderheiten", value: w.besonderheiten }] : []),
      ],
      timestamp: new Date().toISOString(),
    }],
    allowed_mentions: { parse: [] },
  });
  return `✅ Einsatzbericht #${nummer} wurde in <#${kanal.id}> gespeichert.`;
}
