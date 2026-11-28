// Dauerhafter Speicher (Durable Object mit SQLite)
import { DurableObject } from "cloudflare:workers";

export class Speicher extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.sql = ctx.storage.sql;
    this.sql.exec(`
      CREATE TABLE IF NOT EXISTS werte (schluessel TEXT PRIMARY KEY, wert TEXT);
      CREATE TABLE IF NOT EXISTS kanaele (
        kanal_id TEXT PRIMARY KEY, art TEXT, nutzer_id TEXT, nummer INTEGER,
        offen INTEGER DEFAULT 1, erstellt INTEGER
      );
      CREATE TABLE IF NOT EXISTS abmeldungen (
        id INTEGER PRIMARY KEY AUTOINCREMENT, nutzer_id TEXT, von_ts INTEGER, bis_ts INTEGER,
        von_text TEXT, bis_text TEXT, grund TEXT, kanal_id TEXT, nachricht_id TEXT,
        status TEXT -- geplant | aktiv | beendet
      );
    `);
  }

  wert(schluessel) {
    return this.sql.exec("SELECT wert FROM werte WHERE schluessel = ?", schluessel).toArray()[0]?.wert ?? null;
  }

  setzeWert(schluessel, wert) {
    this.sql.exec(
      "INSERT INTO werte (schluessel, wert) VALUES (?, ?) ON CONFLICT(schluessel) DO UPDATE SET wert = excluded.wert",
      schluessel, String(wert),
    );
  }

  naechsteNummer(name) {
    const n = Number(this.wert(`zaehler:${name}`) ?? 0) + 1;
    this.setzeWert(`zaehler:${name}`, n);
    return n;
  }

  // ---- private Kanäle (Bewerbungen, Tickets) ----

  offenerKanal(nutzerId, art) {
    return (
      this.sql
        .exec("SELECT kanal_id FROM kanaele WHERE nutzer_id = ? AND art = ? AND offen = 1", nutzerId, art)
        .toArray()[0]?.kanal_id ?? null
    );
  }

  kanalSpeichern({ kanalId, art, nutzerId, nummer }) {
    this.sql.exec(
      "INSERT OR REPLACE INTO kanaele (kanal_id, art, nutzer_id, nummer, offen, erstellt) VALUES (?, ?, ?, ?, 1, ?)",
      kanalId, art, nutzerId, nummer ?? null, Date.now(),
    );
  }

  kanalHolen(kanalId) {
    return this.sql.exec("SELECT * FROM kanaele WHERE kanal_id = ?", kanalId).toArray()[0] ?? null;
  }

  kanalSchliessen(kanalId) {
    this.sql.exec("UPDATE kanaele SET offen = 0 WHERE kanal_id = ?", kanalId);
  }

  // ---- Abmeldungen ----

  abmeldungAnlegen(a) {
    return this.sql
      .exec(
        `INSERT INTO abmeldungen (nutzer_id, von_ts, bis_ts, von_text, bis_text, grund, status)
         VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id`,
        a.nutzerId, a.vonTs, a.bisTs, a.vonText, a.bisText, a.grund, a.status,
      )
      .one().id;
  }

  abmeldungNachricht(id, kanalId, nachrichtId) {
    this.sql.exec("UPDATE abmeldungen SET kanal_id = ?, nachricht_id = ? WHERE id = ?", kanalId, nachrichtId, id);
  }

  offeneAbmeldungen(nutzerId) {
    return this.sql
      .exec("SELECT * FROM abmeldungen WHERE nutzer_id = ? AND status != 'beendet'", nutzerId)
      .toArray();
  }

  abmeldungStatus(id, status) {
    this.sql.exec("UPDATE abmeldungen SET status = ? WHERE id = ?", status, id);
  }

  faelligeAbmeldungen(jetzt) {
    return {
      starten: this.sql
        .exec("SELECT * FROM abmeldungen WHERE status = 'geplant' AND von_ts <= ? AND bis_ts > ?", jetzt, jetzt)
        .toArray(),
      beenden: this.sql
        .exec("SELECT * FROM abmeldungen WHERE status != 'beendet' AND bis_ts <= ?", jetzt)
        .toArray(),
    };
  }
}

export const speicher = (env) => env.SPEICHER.get(env.SPEICHER.idFromName("haupt"));
