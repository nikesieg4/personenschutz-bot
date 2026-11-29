// Personenschutz-Bot – läuft komplett als Cloudflare Worker über Discord-Interaktionen (HTTP)
import { api, pruefeSignatur, knopf, reihe } from "./discord.js";
import { json, nachricht, imHintergrund, fehlerText } from "./antwort.js";
import { speicher, Speicher } from "./speicher.js";
import { kanalSchliessen, personHinzufuegen } from "./kanaele.js";
import {
  bewerbungFormular, bewerbungEinreichen, bewerbungAnnehmen, ablehnenFormular, bewerbungAblehnen,
} from "./bewerbung.js";
import { ticketFormular, ticketErstellen } from "./ticket.js";
import { auftragFormular, auftragEinreichen, auftragUebernehmen } from "./auftrag.js";
import { abmelden, zurueckmelden, abmeldungenPruefen } from "./abmeldung.js";
import { berichtFormular, berichtEinreichen } from "./bericht.js";
import { infosAktualisieren } from "./infos.js";
import { BEFEHLE, BEFEHLE_VERSION, TICKET_ARTEN, FARBE } from "./konfig.js";

export { Speicher };

const PANELS = {
  bewerbung: {
    embeds: [{
      title: "📝 Bewerbung",
      color: FARBE.GOLD,
      description:
        "Du möchtest Teil unseres Personenschutz-Teams werden?\n\n" +
        "Klicke auf **Jetzt bewerben** und fülle das Formular aus. Danach öffnet sich ein privater Kanal, " +
        "in dem sich die Personalabteilung bei dir meldet.\n\n" +
        "**Bitte beachte:**\n• Lies vorher das Regelwerk.\n• Pro Person ist nur eine offene Bewerbung möglich.",
    }],
    components: [reihe(knopf("bew:start", "Jetzt bewerben", "📝", 1))],
  },
  ticket: {
    embeds: [{
      title: "🎫 Support & Tickets",
      color: FARBE.GOLD,
      description:
        "Du hast ein Anliegen an das Management? Wähle die passende Art aus. " +
        "Es öffnet sich ein privater Kanal nur für dich und das Management.",
    }],
    components: [reihe(
      ...Object.entries(TICKET_ARTEN).map(([id, a], n) => knopf(`tic:${id}`, a.name, a.emoji, n === 0 ? 1 : 2)),
    )],
  },
  auftrag: {
    embeds: [{
      title: "💼 Personenschutz anfragen",
      color: FARBE.GOLD,
      description:
        "Sie benötigen Schutz für sich, eine Veranstaltung oder einen Transport?\n\n" +
        "Klicken Sie auf **Anfrage stellen**. Unsere Leitstelle meldet sich umgehend bei Ihnen.",
    }],
    components: [reihe(knopf("auf:start", "Anfrage stellen", "💼", 3))],
  },
};

async function befehleRegistrieren(env, erzwingen = false) {
  const sp = speicher(env);
  if (!erzwingen && Number(await sp.wert("befehle_version")) === BEFEHLE_VERSION) return { geaendert: false };
  const r = await api(env, "PUT", `/applications/${env.DISCORD_APP_ID}/guilds/${env.GUILD_ID}/commands`, BEFEHLE);
  await sp.setzeWert("befehle_version", BEFEHLE_VERSION);
  return { geaendert: true, befehle: r.map((b) => `/${b.name}`) };
}

async function befehl(i, env, ctx) {
  switch (i.data.name) {
    case "panel":
      return imHintergrund(ctx, env, i, async () => {
        const typ = i.data.options[0].value;
        await api(env, "POST", `/channels/${i.channel_id}/messages`, PANELS[typ]);
        return "✅ Panel erstellt.";
      });
    case "infos-aktualisieren":
      return imHintergrund(ctx, env, i, () => infosAktualisieren(env));
    case "abmelden":
      return imHintergrund(ctx, env, i, () => abmelden(env, i));
    case "zurueckmelden":
      return imHintergrund(ctx, env, i, () => zurueckmelden(env, i));
    case "einsatzbericht":
      return berichtFormular(env, i);
    case "hinzufuegen":
      return imHintergrund(ctx, env, i, () => personHinzufuegen(env, i));
  }
  return nachricht("Unbekannter Befehl.");
}

async function knopfGedrueckt(i, env, ctx) {
  const [bereich, aktion, extra] = i.data.custom_id.split(":");
  const id = `${bereich}:${aktion}`;
  if (id === "bew:start") return bewerbungFormular();
  if (id === "bew:ja") return imHintergrund(ctx, env, i, () => bewerbungAnnehmen(env, i));
  if (id === "bew:nein") return ablehnenFormular(env, i);
  if (bereich === "tic") return ticketFormular(aktion);
  if (id === "auf:start") return auftragFormular();
  if (id === "auf:nehmen") return auftragUebernehmen(env, ctx, i, extra);
  if (id === "kanal:zu") return imHintergrund(ctx, env, i, () => kanalSchliessen(env, i));
  return nachricht("Dieser Knopf ist nicht mehr aktiv.");
}

async function formularAbgeschickt(i, env, ctx) {
  const [bereich, aktion, extra] = i.data.custom_id.split(":");
  if (bereich === "bew" && aktion === "modal") return imHintergrund(ctx, env, i, () => bewerbungEinreichen(env, i));
  if (bereich === "bew" && aktion === "grund") return imHintergrund(ctx, env, i, () => bewerbungAblehnen(env, i, extra));
  if (bereich === "ticm") return imHintergrund(ctx, env, i, () => ticketErstellen(env, i, aktion));
  if (bereich === "auf") return imHintergrund(ctx, env, i, () => auftragEinreichen(env, i));
  if (bereich === "ber") return imHintergrund(ctx, env, i, () => berichtEinreichen(env, i));
  return nachricht("Unbekanntes Formular.");
}

async function interaktion(request, env, ctx) {
  const body = await pruefeSignatur(request, env.DISCORD_PUBLIC_KEY);
  if (body === null) return new Response("Ungültige Signatur", { status: 401 });
  const i = JSON.parse(body);
  if (i.type === 1) return json({ type: 1 }); // PING von Discord

  if (i.guild_id !== env.GUILD_ID || !i.member)
    return nachricht("Dieser Bot funktioniert nur auf dem Fraktionsserver.");
  try {
    if (i.type === 2) return await befehl(i, env, ctx);
    if (i.type === 3) return await knopfGedrueckt(i, env, ctx);
    if (i.type === 5) return await formularAbgeschickt(i, env, ctx);
  } catch (e) {
    console.error(e.stack || e.message);
    return nachricht(`❌ ${fehlerText(e)}`);
  }
  return nachricht("Nicht unterstützt.");
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (request.method === "POST" && (url.pathname === "/" || url.pathname === "/interactions"))
      return interaktion(request, env, ctx);

    // Interner Aufruf (nur mit geheimem Schlüssel), z. B. nach Textänderungen
    if (url.pathname === "/intern/infos" && request.method === "POST") {
      if (!env.INTERN_KEY || request.headers.get("X-Schluessel") !== env.INTERN_KEY)
        return new Response("Verboten", { status: 403 });
      try {
        return new Response(await infosAktualisieren(env));
      } catch (e) {
        return new Response(e.message, { status: 500 });
      }
    }

    if (url.pathname === "/registrieren") {
      if (!env.DISCORD_TOKEN || !env.GUILD_ID)
        return Response.json({ fehler: "DISCORD_TOKEN oder GUILD_ID fehlt" }, { status: 500 });
      try {
        return Response.json(await befehleRegistrieren(env, true));
      } catch (e) {
        return Response.json({ fehler: e.message }, { status: 500 });
      }
    }

    if (url.pathname === "/")
      return new Response("Personenschutz-Bot läuft.", { headers: { "content-type": "text/plain; charset=utf-8" } });
    return new Response("Nicht gefunden", { status: 404 });
  },

  async scheduled(_controller, env, ctx) {
    if (!env.DISCORD_TOKEN || !env.GUILD_ID) return;
    ctx.waitUntil(
      (async () => {
        try {
          await befehleRegistrieren(env);
        } catch (e) {
          console.error("Befehle registrieren:", e.message);
        }
        await abmeldungenPruefen(env);
      })(),
    );
  },
};
