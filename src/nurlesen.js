// Kanäle, in denen nur noch der Bot postet (Panels und Info-Nachrichten):
// Schreiben und Threads für alle sperren, Lesen bleibt wie es ist.
import { api, serverDaten, findeKanal, RECHT } from "./discord.js";
import { K } from "./konfig.js";

export const NUR_BOT_KANAELE = [
  K.WILLKOMMEN, K.REGELWERK, K.HIERARCHIE, K.BEWERBUNGSINFO, K.PREISE, K.AUFTRAGSANFRAGEN,
];

const SCHREIBEN = RECHT.SCHREIBEN | (1n << 38n) | (1n << 35n) | (1n << 36n);

export async function nurLesenSetzen(env) {
  const d = await serverDaten(env);
  const ergebnis = [];
  for (const name of NUR_BOT_KANAELE) {
    const k = findeKanal(d, name, 0);
    if (!k) { ergebnis.push(`⚠️ ${name} nicht gefunden`); continue; }
    const kanal = await api(env, "GET", `/channels/${k.id}`);
    const ow = [...(kanal.permission_overwrites ?? [])];
    if (!ow.some((o) => o.id === env.GUILD_ID)) ow.push({ id: env.GUILD_ID, type: 0, allow: "0", deny: "0" });
    const neu = ow.map((o) => ({
      id: o.id,
      type: o.type,
      allow: String(BigInt(o.allow) & ~SCHREIBEN),
      deny: String(BigInt(o.deny) | SCHREIBEN),
    }));
    await api(env, "PATCH", `/channels/${k.id}`, { permission_overwrites: neu, rate_limit_per_user: 0 }, {
      grund: "Nur noch der Bot postet hier",
    });
    ergebnis.push(`🔒 ${name}`);
  }
  return ergebnis.join("\n");
}
