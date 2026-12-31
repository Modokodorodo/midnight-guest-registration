// Testserver: dist/ plus een kleine nabootsing van Supabase bovenop de echte
// SQL-migraties (PGlite). Rechten en functies zijn dus die van productie.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { WebSocketServer } from "ws";
import { openDatabase } from "./db.js";

const PORT = Number(process.env.PORT || 4174), BASE = "/midnight-guest-registration";
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".woff2": "font/woff2", ".webp": "image/webp", ".jpg": "image/jpeg" };
let world = await openDatabase(), realtime = true;
const sockets = new Set();
const args = { patch: "jsonb", ids: "text[]", recipe: "jsonb", uses: "jsonb", ingredient: "text", kind: "text", amount: "numeric", request_id: "uuid" };
const ident = (s) => { if (!/^[a-z_]+$/.test(s)) throw Error("naam"); return s; };
const revision = async () => Number((await world.db.query("select revision from public.bar_revision")).rows[0].revision);

async function rest(req, url, body) {
  const token = (req.headers.authorization || "").replace("Bearer ", "");
  if (token && !["organizer", "stranger"].includes(token)) return [401, { message: "JWT expired" }];
  const role = token ? "authenticated" : "anon", uid = token ? world[token] : null;
  const name = ident(url.pathname.split("/").pop());
  const run = (sql, params) => world.as(role, uid, (tx) => tx.query(sql, params));
  const before = await revision();
  try {
    let out;
    if (url.pathname.includes("/rpc/")) {
      const keys = Object.keys(body), cast = (k) => (name === "bar_made" && k === "recipe" ? "text" : args[k]);
      const r = await run(`select public.${name}(${keys.map((k, i) => `${ident(k)} := $${i + 1}::${cast(k)}`).join(",")}) as v`, keys.map((k) => (cast(k) === "jsonb" ? JSON.stringify(body[k]) : body[k])));
      out = [200, r.rows[0].v];
    } else if (req.method === "GET") out = [200, (await run(`select ${url.searchParams.get("select")} from public.${name}`)).rows];
    else {
      const keys = Object.keys(body), vals = keys.map((k) => body[k]);
      if (req.method === "POST") { await run(`insert into public.${name}(${keys.map(ident)}) values(${keys.map((_, i) => "$" + (i + 1))})`, vals); out = [201, null]; }
      else {
        const where = [...url.searchParams].filter(([k]) => k !== "select");
        const r = await run(`update public.${name} set ${keys.map((k, i) => `${ident(k)}=$${i + 1}`)} where ${where.map(([k], i) => `${ident(k)}=$${keys.length + i + 1}`).join(" and ")} returning id`, [...vals, ...where.map(([, v]) => v.replace(/^eq\./, ""))]);
        out = [200, r.rows];
      }
    }
    if (realtime && (await revision()) !== before) for (const s of sockets) s.send(JSON.stringify({ topic: "realtime:bar", event: "postgres_changes", payload: {} }));
    return out;
  } catch (e) { return [e.code === "42501" ? (token ? 403 : 401) : e.code === "42883" || e.code === "42P01" ? 404 : 400, { message: e.message, code: e.code }]; }
}
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  const json = (code, v) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(v === null ? "" : JSON.stringify(v)); };
  try {
    let raw = ""; for await (const c of req) raw += c;
    const body = raw ? JSON.parse(raw) : {};
    if (url.pathname === "/test/reset") { const old = world; world = await openDatabase(); realtime = body.realtime !== false; await old.db.close(); return json(200, true); }
    if (url.pathname === "/auth/v1/token") {
      const who = body.refresh_token || { "organisator@bar.test": "organizer", "gast@bar.test": "stranger" }[body.email];
      return who && (body.refresh_token || body.password === "proefwachtwoord") ? json(200, { access_token: who, refresh_token: who, expires_in: 3600 }) : json(400, { message: "Invalid login credentials" });
    }
    if (url.pathname === "/auth/v1/logout") return json(204, null);
    if (url.pathname.startsWith("/rest/v1/")) return json(...(await rest(req, url, body)));
    if (!url.pathname.startsWith(BASE + "/")) return json(404, { message: "buiten het basispad" });
    let file = url.pathname.slice(BASE.length);
    if (file === "/runtime.js") { res.writeHead(200, { "Content-Type": "text/javascript" }); return res.end(`export const settings={url:"http://127.0.0.1:${PORT}",key:"test"};`); }
    if (file.endsWith("/")) file += "index.html";
    const full = path.join("dist", path.normalize(file));
    if (!fs.existsSync(full)) return json(404, {});
    res.writeHead(200, { "Content-Type": types[path.extname(full)] || "application/octet-stream" }); res.end(fs.readFileSync(full));
  } catch (e) { json(500, { message: e.message }); }
});
new WebSocketServer({ server }).on("connection", (ws) => {
  ws.on("close", () => sockets.delete(ws));
  ws.on("message", (m) => {
    const { topic, event, ref } = JSON.parse(m);
    ws.send(JSON.stringify({ topic, event: "phx_reply", ref, payload: { status: "ok", response: {} } }));
    if (event === "phx_join") { ws.send(JSON.stringify({ topic, event: "system", payload: { status: realtime ? "ok" : "error" } })); if (realtime) sockets.add(ws); }
  });
});
server.listen(PORT, "127.0.0.1");
