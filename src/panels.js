// Panels mit Buttons (über /panel oder automatisch gepostet)
import { knopf, reihe } from "./discord.js";
import { TICKET_ARTEN, FARBE } from "./konfig.js";

export const PANELS = {
  bewerbung: {
    embeds: [{
      title: "📝 Bewerbung",
      color: FARBE.GOLD,
      description:
        "Du möchtest Teil von **Titan Personenschutz** werden?\n\n" +
        "Klicke auf **Jetzt bewerben** und fülle das Formular aus. Danach öffnet sich ein privater Kanal, " +
        "in dem sich die Personalabteilung bei dir meldet.\n\n" +
        "**Bitte lies vorher die Bewerbungsregeln oben.**",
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
      title: "💼 Schutz anfragen",
      color: FARBE.GOLD,
      description:
        "**🛡️ Personenschutz** – Schutz für Sie, Ihre Veranstaltung oder Ihren Transport.\n" +
        "**🏠 Objektschutz** – Bewachung Ihres Grundstücks, Ihrer Firma oder Ihrer Basis.\n\n" +
        "Wählen Sie die passende Anfrage. Unsere Leitstelle meldet sich umgehend bei Ihnen.",
    }],
    components: [reihe(
      knopf("auf:start", "Personenschutz anfragen", "🛡️", 3),
      knopf("obj:start", "Objektschutz anfragen", "🏠", 1),
    )],
  },
};
