// Regelwerk und Hierarchie: werden in ihre Kanäle gepostet und bei
// erneutem Aufruf bearbeitet statt doppelt gepostet.
import { api, serverDaten, findeKanal, rolleId, cacheLeeren } from "./discord.js";
import { speicher } from "./speicher.js";
import { K, KAT } from "./konfig.js";
import { PANELS } from "./panels.js";

const NAME = "Titan Personenschutz";
const MOTTO = "Only the finest will truly succeed.";

// ---------------- Regelwerk ----------------
// Gesamtlänge aller Texte muss unter 6000 Zeichen bleiben (Discord-Grenze pro Nachricht).

const REGELN = [
  ["§1 Grundsätze", [
    "Respektvoller Umgang – intern wie extern, IC wie OOC.",
    "Dein Verhalten repräsentiert ganz Titan. Professionalität steht an erster Stelle.",
    "Anweisungen von Vorgesetzten werden befolgt. Kritik ist erwünscht – sachlich und intern.",
    "Diskriminierung, Beleidigungen und Mobbing führen zum sofortigen Ausschluss.",
  ]],
  ["§2 Auftreten im Dienst", [
    "Im Dienst wird die vorgeschriebene Dienstkleidung getragen.",
    "Personenschützer handeln ruhig, diskret und unauffällig.",
    "Der Schutz des Klienten hat immer oberste Priorität.",
    "Kein Dienst unter Einfluss von Alkohol oder Drogen (IC).",
  ]],
  ["§3 Einsätze", [
    "Einsätze werden von der Leitstelle oder einem Detail Leader zugeteilt.",
    "Im Einsatz hat der Detail Leader die Führung.",
    "Nach jedem Einsatz wird ein Bericht geschrieben – mit `/einsatzbericht`.",
    "Eigenmächtige Aufträge ohne Freigabe sind untersagt.",
  ]],
  ["§4 Funk & Verschwiegenheit", [
    "Im Einsatz wird nur der zugewiesene Funkkanal genutzt – kurz, klar, sachlich.",
    "Informationen über Klienten, Routen und Einsätze bleiben intern – IC wie OOC.",
    "Interne Kanäle, Screenshots und Dokumente werden nicht weitergegeben.",
  ]],
  ["§5 Ausrüstung, Waffen & Fahrzeuge", [
    "Waffen werden nur zur Abwehr einer konkreten Gefahr eingesetzt.",
    "Ausgabe und Rückgabe aus der Waffenkammer werden dokumentiert.",
    "Dienstfahrzeuge nur mit Freigabe, die VIP-Fleet nur mit Fuhrpark-Freigabe.",
    "Schäden werden sofort dem Fuhrpark-Management gemeldet.",
  ]],
  ["§6 Basis & Objektschutz", [
    "Die Titan-Basis wird nur mit **HQ-Zugang** oder in Begleitung betreten.",
    "Die Torwache kontrolliert alle Besucher und trägt sie im Wachbuch ein.",
    "Unbefugte werden angesprochen, des Geländes verwiesen und der Leitstelle gemeldet.",
    "Beim Objektschutz für Klienten gelten deren Hausregeln – sofern sie nicht gegen Gesetze verstoßen.",
  ]],
  ["§7 Aktivität & Abmeldungen", [
    "Wer länger als 3 Tage verhindert ist, meldet sich mit `/abmelden` ab.",
    "Unentschuldigte Inaktivität von mehr als 14 Tagen kann zur Entlassung führen.",
    "Ein Austritt wird der Personalabteilung per Ticket mitgeteilt.",
  ]],
  ["§8 Sanktionen", [
    "Verstöße werden je nach Schwere geahndet: **Ermahnung → Verwarnung → Degradierung → Ausschluss**.",
    "Schwere Verstöße können direkt zum Ausschluss führen.",
    "Über Sanktionen entscheidet das Management.",
  ]],
];

function regelwerk() {
  const heute = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", dateStyle: "medium" }).format(new Date());
  return {
    embeds: [
      {
        title: `📜 Regelwerk – ${NAME}`,
        color: 0xd4af37,
        description:
          "Mit deinem Beitritt zu Titan akzeptierst du dieses Regelwerk.\n" +
          "Es gilt **zusätzlich** zum Regelwerk von NRP – bei Widersprüchen hat das Serverregelwerk Vorrang.\n" +
          "*Unwissenheit schützt nicht vor Konsequenzen.*",
      },
      {
        color: 0x1d4ed8,
        fields: REGELN.map(([titel, punkte]) => ({
          name: titel,
          value: punkte.map((p, i) => `\`${titel.split(" ")[0].slice(1)}.${i + 1}\` ${p}`).join("\n"),
        })),
        footer: { text: `${MOTTO}  ·  Stand: ${heute}` },
      },
    ],
  };
}

// ---------------- Hierarchie ----------------

const HIERARCHIE = [
  ["👑 Executive Board", 0xd4af37, [
    ["[CEO] Chief Executive Officer", "Gesamtleitung von Titan, letzte Entscheidungsinstanz"],
    ["[COO] Chief Operational Officer", "Leitung des operativen Tagesgeschäfts"],
    ["[CFO] Chief Financial Officer", "Finanzen, Tresor und Gehälter"],
    ["[CISO] Chief Informational Security Officer", "Informationssicherheit und Intelligence"],
  ]],
  ["🎖️ Management", 0x991b1b, [
    ["[HOP] Head of Operations", "Leitung aller Einsätze und der Einsatzplanung"],
    ["[HOT] Head of Training", "Leitung der Ausbildung und Prüfungen"],
  ]],
  ["🛡️ Operative Einheit", 0x1d4ed8, [
    ["[DT] Detail Leader", "Führt ein Schutzteam im Einsatz"],
    ["[SPO] Senior Protection Officer", "Erfahrener Personenschützer, Vertretung des Detail Leaders"],
    ["[CPO] Close Protection Officer", "Personenschützer im aktiven Dienst"],
    ["[TRN] Trainee", "Neues Mitglied in der Ausbildung"],
  ]],
  ["🎯 Spezialisierung", 0x0d9488, [
    ["[DRV] Security Driver", "Konvoi- und Schutzfahrten"],
    ["[INT] Intelligence Analyst", "Aufklärung und Gefährdungsanalysen"],
    ["[MED] Tactical Medic", "Medizinische Erstversorgung im Einsatz"],
  ]],
  ["🏢 Abteilungen", 0x0284c7, [
    ["Personalabteilung", "Bewerbungen, Einstellungen und Personalakten"],
    ["Ausbilder", "Schulungen und Prüfungen"],
    ["Leitstelle", "Einsatzkoordination und Auftragsannahme"],
    ["Fuhrpark-Management", "Fahrzeuge, Wartung und Freigaben"],
  ]],
  ["🔑 Zugänge & Schlüssel", 0x854d0e, [
    ["Tresor-Zugang", "Zugriff auf Tresor und Finanzen"],
    ["Waffenkammer-Zugang", "Ausgabe und Rücknahme von Ausrüstung"],
    ["Fuhrpark-Freigabe", "Darf Fahrzeuge der VIP-Fleet führen"],
    ["HQ-Zugang", "Schlüssel für das Hauptquartier"],
  ]],
  ["📌 Status & Externe", 0x9ca3af, [
    ["On-Duty", "Aktuell im Dienst"],
    ["Beurlaubt", "Abgemeldet – wird über `/abmelden` automatisch vergeben"],
    ["Klient", "Kunde von Titan Personenschutz"],
  ]],
];

function hierarchie(d) {
  const zeile = ([name, text]) => {
    const id = rolleId(d, name);
    return `${id ? `<@&${id}>` : `**${name}**`}\n└ ${text}`;
  };
  return {
    embeds: [
      {
        title: `🏛️ Hierarchie – ${NAME}`,
        color: 0xd4af37,
        description: "Von oben nach unten: Wer bei Titan wofür zuständig ist.",
      },
      ...HIERARCHIE.map(([titel, farbe, rollen], n) => ({
        title: titel,
        color: farbe,
        description: rollen.map(zeile).join("\n"),
        ...(n === HIERARCHIE.length - 1 ? { footer: { text: MOTTO } } : {}),
      })),
    ],
    allowed_mentions: { parse: [] },
  };
}


// ---------------- Bewerbungsregeln ----------------

function bewerbungsregeln() {
  return {
    embeds: [{
      title: `📋 Bewerbungsregeln – ${NAME}`,
      color: 0x0284c7,
      description:
        "Bevor du dich bewirbst, lies dir diese Regeln bitte vollständig durch.\n" +
        "⚠️ **Bei jeder Bewerbung wird ein Backgroundcheck durchgeführt.**",
      fields: [
        { name: "✅ Voraussetzungen", value: [
          "• Mindestens **14 Jahre** alt",
          "• Funktionierendes **Mikrofon**",
          "• Aktiver Spieler auf **NRP**",
          "• Keine offenen schweren Sanktionen auf dem Server",
          "• **Keine offenen Haftbefehle** oder sonstigen Fahndungen bei der Polizei (IC)",
        ].join("\n") },
        { name: "📝 Deine Bewerbung", value: [
          "• Beantworte alle Fragen **ehrlich und vollständig**.",
          "• Schreib in **eigenen Worten** – kopierte oder KI-Texte werden abgelehnt.",
          "• Achte auf Rechtschreibung und einen ordentlichen Ausdruck.",
          "• Pro Person ist nur **eine offene Bewerbung** möglich.",
        ].join("\n") },
        { name: "⏳ Ablauf", value: [
          "`1` Formular über den Button unten ausfüllen",
          "`2` Es öffnet sich ein privater Kanal für dich",
          "`3` Die Personalabteilung prüft deine Bewerbung (in der Regel innerhalb von **72 Stunden**)",
          "`4` **Backgroundcheck**: Überprüfung deiner Akte bei der Polizei (IC)",
          "`5` Bewerbungsgespräch im Sprachkanal",
          "`6` Bei Erfolg: Aufnahme als **Trainee** und Start der Ausbildung",
        ].join("\n") },
        { name: "🚫 Bitte nicht", value: [
          "• Teammitglieder per DM nach dem Stand fragen – nutze deinen Bewerbungskanal.",
          "• Mehrfach oder unter anderem Namen bewerben.",
          "• Nach einer Ablehnung vor Ablauf von **7 Tagen** erneut bewerben.",
        ].join("\n") },
      ],
      footer: { text: MOTTO },
    }],
  };
}


// ---------------- Willkommen ----------------

function willkommen(d) {
  const k = (name) => {
    const c = findeKanal(d, name, 0);
    return c ? `<#${c.id}>` : `#${name}`;
  };
  return {
    embeds: [
      {
        title: `🛡️ Willkommen bei ${NAME}`,
        color: 0xd4af37,
        description:
          `*${MOTTO}*\n\n` +
          "**Titan Personenschutz** ist die Personenschutz-Fraktion auf **NRP**. " +
          "Wir sorgen für die Sicherheit von VIPs, Politikern, Geschäftsleuten und Veranstaltungen – " +
          "professionell, diskret und immer einen Schritt voraus.\n\n" +
          "Bei uns zählen **Disziplin, Teamgeist und ernsthaftes Roleplay**. " +
          "Jeder fängt als Trainee an und arbeitet sich durch Ausbildung und Leistung nach oben.",
      },
      {
        title: "🔰 Was wir machen",
        color: 0x1d4ed8,
        description: [
          "🕴️ **Close Protection** – Begleitschutz für Klienten",
          "🚘 **Security Driver** – Konvoifahrten und VIP-Fleet",
          "🕵️ **Intelligence** – Aufklärung und Gefährdungsanalysen",
          "🩺 **Tactical Medic** – Erstversorgung im Einsatz",
          "📻 **Leitstelle** – Einsatzkoordination und Auftragsannahme",
        ].join("\n"),
      },
      {
        title: "🧭 Erste Schritte",
        color: 0x0284c7,
        description: [
          `📜 Lies das ${k(K.REGELWERK)}`,
          `🏛️ Wer wofür zuständig ist: ${k(K.HIERARCHIE)}`,
          `📢 Neuigkeiten findest du in ${k(K.ANKUENDIGUNGEN)}`,
        ].join("\n"),
        fields: [
          {
            name: "📝 Du willst Teil von Titan werden?",
            value: `Lies die Bewerbungsregeln und bewirb dich direkt in ${k(K.BEWERBUNGSINFO)}.`,
          },
          {
            name: "💼 Du brauchst Personenschutz?",
            value: `Stell deine Anfrage in ${k(K.AUFTRAGSANFRAGEN)} – unsere Leitstelle meldet sich bei dir.`,
          },
          {
            name: "🎫 Fragen oder Probleme?",
            value: "Öffne ein Ticket – das Management hilft dir gerne weiter.",
          },
        ],
        footer: { text: `${NAME}  ·  NRP` },
      },
    ],
    allowed_mentions: { parse: [] },
  };
}


// ---------------- Preisliste ----------------

const euro = (n) => `${n.toLocaleString("de-DE")} €`;

const PREIS_PERSONENSCHUETZER = 2500; // pro Person und 30 Minuten

// Fahrzeugklassen (NRP) – stark gepanzert, deshalb teurer als ein Personenschützer
const FAHRZEUGE = [
  ["🏎️ Sportwagen", "Maximale Geschwindigkeit und Wendigkeit", 9000],
  ["💎 Premium & Luxus", "Repräsentative Oberklasse für VIPs", 7500],
  ["🚙 SUV & Geländewagen", "Viel Platz, hohe Sitzposition, robust", 6000],
  ["🚗 Standard", "Unauffällige Limousinen und Kombis – ideal für diskrete Fahrten", 4500],
];

function preisliste() {
  const teams = [1, 2, 3, 4, 5].map((n) => {
    const zusatz = n >= 3 ? " · inkl. Detail Leader" : "";
    return `**${n} Personenschützer**${zusatz} — ${euro(n * PREIS_PERSONENSCHUETZER)}`;
  });
  const beispielAuto = FAHRZEUGE[1];
  const beispiel = 3 * PREIS_PERSONENSCHUETZER + beispielAuto[2];
  return {
    embeds: [
      {
        title: `💶 Preisliste – ${NAME}`,
        color: 0xd4af37,
        description:
          "Professioneller Personenschutz für Privatpersonen, Unternehmen und Veranstaltungen.\n\n" +
          "**So funktioniert's:**\n" +
          "`1` Du buchst die gewünschte Anzahl an **Personenschützern**.\n" +
          "`2` Ab **3 Personenschützern** übernimmt einer davon als **Detail Leader** die Einsatzleitung – ohne Aufpreis.\n" +
          "`3` Optional buchst du ein **Fahrzeug** dazu. Einer deiner Personenschützer fährt dann als **Security Driver**.\n\n" +
          "*Alle Preise gelten pro **30 Minuten**.*",
      },
      {
        title: "👤 Personenschützer",
        color: 0x1d4ed8,
        description: [
          `Pro Personenschützer: **${euro(PREIS_PERSONENSCHUETZER)}** / 30 Min.`,
          "",
          ...teams,
          "*… größere Teams auf Anfrage*",
        ].join("\n"),
      },
      {
        title: "🚘 Fahrzeuge – optional",
        color: 0x475569,
        description: [
          "🛡️ **Alle Fahrzeuge sind zu 80 % gepanzert** – maximaler Schutz auf jeder Fahrt.",
          "Ein gebuchter Personenschützer fährt das Fahrzeug als Security Driver.",
          "",
          ...FAHRZEUGE.map(([name, art, preis]) => `**${name}** · ${art} — + ${euro(preis)}`),
          "*Vom Sportwagen bis zum unauffälligen Alltagsauto – das passende Fahrzeug stimmen wir mit Ihnen ab.*",
        ].join("\n"),
      },
      {
        title: "🧮 Beispiel",
        color: 0x0d9488,
        description:
          `3 Personenschützer (inkl. Detail Leader) + Fahrzeug ${beispielAuto[0]}\n` +
          `${euro(3 * PREIS_PERSONENSCHUETZER)} + ${euro(beispielAuto[2])} = **${euro(beispiel)}** / 30 Min.\n` +
          `Bezahlung: **${euro(beispiel / 2)}** vorher · **${euro(beispiel / 2)}** nachher\n` +
          "└ einer fährt als Security Driver, einer leitet den Einsatz",
      },
      {
        title: "🏠 Objektschutz – Grundstücke, Firmen & Basen",
        color: 0x1e3a8a,
        description: [
          "Wir bewachen Ihr Grundstück, Ihre Firma oder die Basis Ihrer Fraktion.",
          "",
          `🧍 **Wachposten** (Tor, Eingang oder Streife) — ${euro(PREIS_PERSONENSCHUETZER)} / 30 Min. pro Person`,
          "🎖️ Ab **3 Wachposten** übernimmt einer als **Detail Leader** die Leitung – ohne Aufpreis.",
          `🔍 **Sicherheitsbegehung** – Schwachstellen-Check Ihres Objekts (einmalig) — ${euro(5000)}`,
          "🌙 **Langzeit- & Nachtbewachung** — auf Anfrage",
        ].join("\n"),
      },
      {
        title: "🎪 Veranstaltungen",
        color: 0xe11d48,
        description:
          "Bei Veranstaltungen können zusätzlich Spezialkräfte eingesetzt werden:\n\n" +
          "🩺 **Tactical Medic** – medizinische Erstversorgung vor Ort\n" +
          "🕵️ **Intelligence Analyst** – Gefährdungsanalyse und Aufklärung\n\n" +
          "Ob sie benötigt werden, entscheidet das **Titan-Management** oder die **Leitstelle**. " +
          "Sie sind ausschließlich bei Veranstaltungen verfügbar und werden im individuellen Angebot berücksichtigt.",
      },
      {
        title: "ℹ️ Hinweise",
        color: 0x9ca3af,
        description: [
          "• 💳 **Bezahlung: immer die Hälfte vorher, die Hälfte nachher** – bei allen Leistungen",
          "• Mindestbuchung: **30 Minuten**",
          "• Kurzfristige Aufträge (unter 2 Stunden Vorlauf): **+25 %**",
          "• Hochrisiko-Einsätze: **+50 %** (Einschätzung durch die Leitstelle)",
          "",
          `💼 Buchung über ${"__AUFTRAG__"}`,
        ].join("\n"),
        footer: { text: MOTTO },
      },
    ],
    allowed_mentions: { parse: [] },
  };
}

// Kanal anlegen, falls er fehlt – übernimmt die Rechte der Kategorie
async function kanalSichern(env, name, kategorieName, thema) {
  const d = await serverDaten(env);
  if (findeKanal(d, name, 0)) return;
  const kat = findeKanal(d, kategorieName, 4);
  await api(env, "POST", `/guilds/${env.GUILD_ID}/channels`, {
    name, type: 0, topic: thema, parent_id: kat?.id,
    permission_overwrites: kat?.permission_overwrites ?? [],
  }, { grund: "Bot: Kanal angelegt" });
  cacheLeeren();
}

// ---------------- Basis-Wache ----------------

function basisWache() {
  return {
    embeds: [{
      title: "🏰 Basis-Wache – Titan HQ",
      color: 0x1e3a8a,
      description:
        "Hier wird alles rund um den Schutz **unserer eigenen Basis** organisiert.\n\n" +
        "**Wofür dieser Kanal da ist:**\n" +
        "• 📋 Wachplan – wer wann Torwache oder Streife übernimmt\n" +
        "• 🚨 Vorfälle – Unbefugte, Einbruchsversuche, verdächtige Fahrzeuge\n" +
        "• 📝 Wachbuch – Besucher mit Name, Uhrzeit und Grund\n\n" +
        "**Ablauf bei einem Vorfall:**\n" +
        "`1` Person ansprechen und Zutritt verweigern\n" +
        "`2` Leitstelle informieren\n" +
        "`3` Bei Gefahr Verstärkung anfordern\n" +
        "`4` Danach Vorfall hier dokumentieren",
      footer: { text: "Aufträge zum Schutz fremder Grundstücke laufen über die Leitstelle." },
    }],
  };
}

// Bestehende Panels des Bots auf den aktuellen Stand bringen (Texte und Knöpfe)
async function panelsAktualisieren(env) {
  const d = await serverDaten(env);
  const kanal = findeKanal(d, K.AUFTRAGSANFRAGEN, 0);
  if (!kanal) return "⚠️ Auftrags-Panel: Kanal nicht gefunden";
  const nachrichten = await api(env, "GET", `/channels/${kanal.id}/messages?limit=50`);
  const panel = nachrichten.find(
    (m) => m.author.id === env.DISCORD_APP_ID &&
      (m.components ?? []).some((z) => z.components?.some((k) => k.custom_id === "auf:start")),
  );
  if (!panel) {
    await api(env, "POST", `/channels/${kanal.id}/messages`, PANELS.auftrag);
    return "✅ Auftrags-Panel gepostet";
  }
  await api(env, "PATCH", `/channels/${kanal.id}/messages/${panel.id}`, PANELS.auftrag);
  return "✏️ Auftrags-Panel aktualisiert";
}

// ---------------- Posten / Aktualisieren ----------------

async function postenOderBearbeiten(env, kanalName, schluessel, inhalt) {
  const d = await serverDaten(env);
  const kanal = findeKanal(d, kanalName, 0);
  if (!kanal) return { text: `⚠️ Kanal ${kanalName} nicht gefunden` };
  const sp = speicher(env);
  const gespeichert = await sp.wert(schluessel);
  if (gespeichert) {
    const [kanalId, nachrichtId] = gespeichert.split(":");
    if (kanalId === kanal.id) {
      try {
        await api(env, "PATCH", `/channels/${kanalId}/messages/${nachrichtId}`, inhalt);
        return { text: `✏️ ${kanalName} aktualisiert`, kanalId, neu: false };
      } catch (e) {
        if (e.status !== 404) throw e; // Nachricht gelöscht → neu posten
      }
    }
  }
  const n = await api(env, "POST", `/channels/${kanal.id}/messages`, { ...inhalt, allowed_mentions: { parse: [] } });
  await sp.setzeWert(schluessel, `${kanal.id}:${n.id}`);
  return { text: `✅ ${kanalName} gepostet`, kanalId: kanal.id, neu: true };
}

export async function infosAktualisieren(env) {
  const d = await serverDaten(env);
  const a = await postenOderBearbeiten(env, K.REGELWERK, "info:regelwerk", regelwerk());
  const b = await postenOderBearbeiten(env, K.HIERARCHIE, "info:hierarchie", hierarchie(d));
  const c = await postenOderBearbeiten(env, K.BEWERBUNGSINFO, "info:bewerbungsregeln", bewerbungsregeln());
  const w = await postenOderBearbeiten(env, K.WILLKOMMEN, "info:willkommen", willkommen(d));
  await kanalSichern(env, K.PREISE, KAT.KLIENTEN, "Preise für Personenschutz und Fahrzeuge");
  const d2 = await serverDaten(env);
  const auftrag = findeKanal(d2, K.AUFTRAGSANFRAGEN, 0);
  const pl = JSON.parse(JSON.stringify(preisliste()).replace("__AUFTRAG__", auftrag ? `<#${auftrag.id}>` : K.AUFTRAGSANFRAGEN));
  const p = await postenOderBearbeiten(env, K.PREISE, "info:preise", pl);
  await kanalSichern(env, K.BASIS, KAT.OPERATIV, "Wachplan, Vorfälle und Wachbuch der Titan-Basis");
  await kanalSichern(env, K.OBJEKTSCHUTZ, KAT.OPERATIV, "Laufende Objektschutz-Aufträge für Klienten");
  const bw = await postenOderBearbeiten(env, K.BASIS, "info:basis", basisWache());
  const pa = await panelsAktualisieren(env);
  const zeilen = [w.text, a.text, b.text, c.text, p.text, bw.text, pa];
  if (c.neu) zeilen.push(await bewerbungsPanelNachUnten(env, c.kanalId));
  return zeilen.join("\n");
}

// Das Bewerbungs-Panel soll unter den Regeln stehen: altes Panel löschen, neues posten
async function bewerbungsPanelNachUnten(env, kanalId) {
  const nachrichten = await api(env, "GET", `/channels/${kanalId}/messages?limit=50`);
  const alte = nachrichten.filter(
    (m) => m.author.id === env.DISCORD_APP_ID &&
      (m.components ?? []).some((z) => z.components?.some((k) => k.custom_id === "bew:start")),
  );
  for (const m of alte) await api(env, "DELETE", `/channels/${kanalId}/messages/${m.id}`);
  await api(env, "POST", `/channels/${kanalId}/messages`, PANELS.bewerbung);
  return alte.length ? "↕️ Bewerbungs-Panel unter die Regeln verschoben" : "✅ Bewerbungs-Panel gepostet";
}
