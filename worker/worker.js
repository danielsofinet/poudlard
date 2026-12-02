/* Le grimoire partagé : un petit magasin clé/valeur pour quatre personnes.
   GET  /all  -> { coll: { id: data } }
   POST /set  -> { coll, id, data }
   POST /del  -> { coll, id }                                               */

const COLLS = new Set(["guests", "votes", "dates", "feast", "films", "lang"]);
const ALLOWED = new Set([
  "https://danielsofinet.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);

const MAX_DOC_BYTES = 2000;   // one entry
const MAX_PER_COLL  = 300;    // stops anyone filling the table

function cors(req) {
  const o = req.headers.get("Origin") || "";
  return {
    "Access-Control-Allow-Origin": ALLOWED.has(o) ? o : "https://danielsofinet.github.io",
    "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  };
}

function json(req, body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store", ...cors(req) },
  });
}

async function body(req) {
  try { return await req.json(); } catch { return null; }
}

function badRef(b) {
  return !b || !COLLS.has(b.coll) ||
         typeof b.id !== "string" || !b.id || b.id.length > 64 ||
         !/^[A-Za-z0-9_-]+$/.test(b.id);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);

    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(req) });

    if (url.pathname === "/all" && req.method === "GET") {
      const { results } = await env.DB.prepare("SELECT coll, id, data FROM kv").all();
      const out = {};
      for (const c of COLLS) out[c] = {};
      for (const r of results || []) {
        if (!out[r.coll]) continue;
        try { out[r.coll][r.id] = JSON.parse(r.data); } catch { /* skip a bad row */ }
      }
      return json(req, out);
    }

    if (url.pathname === "/set" && req.method === "POST") {
      const b = await body(req);
      if (badRef(b)) return json(req, { error: "bad reference" }, 400);

      const data = JSON.stringify(b.data ?? {});
      if (data.length > MAX_DOC_BYTES) return json(req, { error: "entry too large" }, 413);

      const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM kv WHERE coll = ?1")
        .bind(b.coll).first();
      const exists = await env.DB.prepare("SELECT 1 FROM kv WHERE coll = ?1 AND id = ?2")
        .bind(b.coll, b.id).first();
      if (!exists && row && row.n >= MAX_PER_COLL) return json(req, { error: "collection full" }, 409);

      await env.DB.prepare(
        `INSERT INTO kv (coll, id, data, at) VALUES (?1, ?2, ?3, ?4)
         ON CONFLICT(coll, id) DO UPDATE SET data = ?3, at = ?4`
      ).bind(b.coll, b.id, data, Date.now()).run();

      return json(req, { ok: true });
    }

    if (url.pathname === "/del" && req.method === "POST") {
      const b = await body(req);
      if (badRef(b)) return json(req, { error: "bad reference" }, 400);
      await env.DB.prepare("DELETE FROM kv WHERE coll = ?1 AND id = ?2").bind(b.coll, b.id).run();
      return json(req, { ok: true });
    }

    return json(req, { error: "not found" }, 404);
  },
};
