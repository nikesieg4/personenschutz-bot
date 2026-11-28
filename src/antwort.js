// Antworten auf Discord-Interaktionen
import { antwortBearbeiten, DiscordFehler } from "./discord.js";

export const json = (d) => Response.json(d);

export const nachricht = (text, privat = true) =>
  json({ type: 4, data: { content: text, flags: privat ? 64 : 0, allowed_mentions: { parse: [] } } });

export const formular = (custom_id, title, components) => json({ type: 9, data: { custom_id, title, components } });

export const aufschieben = () => json({ type: 5, data: { flags: 64 } });

export function fehlerText(e) {
  if (e instanceof DiscordFehler && e.status === 403)
    return "Dem Bot fehlen dafür Rechte. Steht die Bot-Rolle ganz oben und hat sie Administrator?";
  if (e instanceof DiscordFehler && e.status === 404) return "Etwas wurde nicht gefunden (Kanal, Rolle oder Nutzer).";
  return "Unerwarteter Fehler. Bitte später erneut versuchen.";
}

// Antwortet sofort mit „denkt nach …“ und erledigt die Arbeit danach.
// Gibt die Arbeit einen Text zurück, wird er als (private) Antwort angezeigt.
export function imHintergrund(ctx, env, interaktion, arbeit) {
  ctx.waitUntil(
    (async () => {
      try {
        const text = await arbeit();
        if (text) await antwortBearbeiten(env, interaktion, { content: text, allowed_mentions: { parse: [] } });
      } catch (e) {
        console.error(e.stack || e.message);
        await antwortBearbeiten(env, interaktion, { content: `❌ ${fehlerText(e)}` });
      }
    })(),
  );
  return aufschieben();
}
