// Namen der Rollen, Kanäle und Kategorien auf dem Server.
// Müssen exakt so heißen wie auf Discord.

export const R = {
  CEO: "[CEO] Chief Executive Officer",
  COO: "[COO] Chief Operational Officer",
  CFO: "[CFO] Chief Financial Officer",
  CISO: "[CISO] Chief Informational Security Officer",
  HOP: "[HOP] Head of Operations",
  HOT: "[HOT] Head of Training",
  DL: "[DT] Detail Leader",
  TRN: "[TRN] Trainee",
  HR: "Personalabteilung",
  LEITSTELLE: "Leitstelle",
  BEURLAUBT: "Beurlaubt",
  MITARBEITER: "Mitarbeiter",
  FRAKTIONSMANAGEMENT: "Fraktionsmanagement",
};

export const MANAGEMENT = [R.CEO, R.COO, R.CFO, R.CISO, R.HOP, R.HOT];
export const TEAM_BEWERBUNG = [...MANAGEMENT, R.HR]; // sieht und bearbeitet Bewerbungen
export const TEAM_TICKET = [...MANAGEMENT]; // sieht und bearbeitet Tickets
export const TEAM_AUFTRAG = [...MANAGEMENT, R.DL, R.LEITSTELLE]; // übernimmt Aufträge
export const ROLLEN_BEI_ANNAHME = [R.TRN, R.MITARBEITER];

export const K = {
  ABMELDUNGEN: "🏖️・abmeldungen",
  REGELWERK: "📜・regelwerk",
  BEWERBUNGSINFO: "📋・bewerbungsinfo",
  WILLKOMMEN: "👋・willkommen",
  PREISE: "💶・preise",
  BASIS: "🏰・basis-wache",
  OBJEKTSCHUTZ: "🏠・objektschutz",
  ANKUENDIGUNGEN: "📢・ankündigungen",
  AUFTRAGSANFRAGEN: "💼・auftragsanfragen",
  ALLGEMEIN: "💬・allgemein",
  HIERARCHIE: "🏛️・hierarchie",
  BERICHTE: "📄・einsatzberichte",
  LEITSTELLE: "📞・leitstelle",
  ARCHIV: "📁・archiv",
};

export const KAT = {
  BEWERBUNGEN: "📨 BEWERBUNGEN",
  TICKETS: "🎫 TICKETS",
  MANAGEMENT: "👔 MANAGEMENT",
  KLIENTEN: "📝 BEWERBUNG & KLIENTEN",
  OPERATIV: "🛡️ OPERATIVE EINHEIT",
};

export const TICKET_ARTEN = {
  support: { name: "Support", emoji: "🛠️" },
  beschwerde: { name: "Beschwerde", emoji: "⚠️" },
  sonstiges: { name: "Sonstiges", emoji: "📌" },
};

export const FARBE = {
  GOLD: 0xd4af37,
  BLAU: 0x1d4ed8,
  GRUEN: 0x22c55e,
  ROT: 0xe11d48,
  GRAU: 0x9ca3af,
  LEITSTELLE: 0x059669,
};

// Bei jeder Änderung an BEFEHLE die Version erhöhen – dann registriert
// der Bot die Slash-Befehle beim nächsten Cron-Lauf automatisch neu.
export const BEFEHLE_VERSION = 4;

export const BEFEHLE = [
  {
    name: "panel",
    description: "Postet ein Panel mit Button in diesen Kanal",
    default_member_permissions: "8",
    options: [
      {
        type: 3, name: "typ", description: "Art des Panels", required: true,
        choices: [
          { name: "Bewerbung", value: "bewerbung" },
          { name: "Tickets", value: "ticket" },
          { name: "Auftragsanfrage", value: "auftrag" },
        ],
      },
    ],
  },
  {
    name: "abmelden",
    description: "Meldet dich für einen Zeitraum ab",
    options: [
      { type: 3, name: "bis", description: "Letzter Tag der Abwesenheit, z. B. 24.12.2026", required: true, max_length: 10 },
      { type: 3, name: "grund", description: "Grund der Abmeldung", required: true, max_length: 200 },
      { type: 3, name: "von", description: "Erster Tag (Standard: heute)", required: false, max_length: 10 },
    ],
  },
  {
    name: "infos-aktualisieren",
    description: "Postet oder aktualisiert die Info-Nachrichten (Willkommen, Regeln, Hierarchie)",
    default_member_permissions: "8",
  },
  { name: "zurueckmelden", description: "Beendet deine Abmeldung vorzeitig" },
  { name: "einsatzbericht", description: "Einsatzbericht schreiben" },
  {
    name: "hinzufuegen",
    description: "Fügt jemanden zu diesem Ticket oder dieser Bewerbung hinzu",
    options: [{ type: 6, name: "nutzer", description: "Wer hinzugefügt werden soll", required: true }],
  },
];
