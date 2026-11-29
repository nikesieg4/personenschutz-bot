// Rolle „Fraktionsmanagement“: sieht alle Kanäle, hat sonst nur normale Rechte.
// In öffentlichen Bereichen gelten die normalen Rechte, in privaten Bereichen nur Lesen.
import { api, serverDaten, rolleId, cacheLeeren, RECHT, NUR_LESEN } from "./discord.js";
import { R } from "./konfig.js";

const PRO_AUFRUF = 40; // Cloudflare erlaubt nur begrenzt viele Anfragen pro Aufruf

function istPrivat(env, kanal, kategorien) {
  const eigene = kanal.permission_overwrites?.find((o) => o.id === env.GUILD_ID);
  const quelle = eigene ?? kategorien.get(kanal.parent_id)?.permission_overwrites?.find((o) => o.id === env.GUILD_ID);
  return quelle ? (BigInt(quelle.deny) & RECHT.ANSEHEN) === RECHT.ANSEHEN : false;
}

export async function fraktionsmanagementEinrichten(env, ab = 0) {
  let d = await serverDaten(env);
  let id = rolleId(d, R.FRAKTIONSMANAGEMENT);
  if (!id) {
    const rolle = await api(env, "POST", `/guilds/${env.GUILD_ID}/roles`, {
      name: R.FRAKTIONSMANAGEMENT, permissions: "0", color: 0xa855f7, hoist: false, mentionable: false,
    }, { grund: "Fraktionsmanagement: sieht alle Kanäle" });
    id = rolle.id;
    cacheLeeren();
    d = await serverDaten(env);
  }

  // Kategorien zuerst, damit synchronisierte Kanäle synchron bleiben
  const kategorien = new Map(d.kanaele.filter((c) => c.type === 4).map((c) => [c.id, c]));
  const liste = [...d.kanaele].sort((a, b) => (a.type === 4 ? 0 : 1) - (b.type === 4 ? 0 : 1) || a.position - b.position);
  const teil = liste.slice(ab, ab + PRO_AUFRUF);
  for (const kanal of teil) {
    const rechte = istPrivat(env, kanal, kategorien) ? NUR_LESEN : { allow: NUR_LESEN.allow, deny: "0" };
    await api(env, "PUT", `/channels/${kanal.id}/permissions/${id}`, { type: 0, ...rechte }, {
      grund: "Fraktionsmanagement: sieht alle Kanäle",
    });
  }
  const weiter = ab + teil.length;
  return { erledigt: weiter, gesamt: liste.length, fertig: weiter >= liste.length };
}
