import fs from "node:fs";
import { execFileSync } from "node:child_process";
execFileSync(process.execPath, ["scripts/schema.js", "--check"]);
const url = (process.env.SUPABASE_URL || "").trim().replace(/\/$/, "");
const key = (process.env.SUPABASE_PUBLISHABLE_KEY || "").trim();
if (Boolean(url) !== Boolean(key))
  throw Error("Stel beide Supabase-variabelen in.");
if (url && new URL(url).protocol !== "https:")
  throw Error("Supabase vereist HTTPS.");
if (key && !key.startsWith("sb_publishable_")) {
  let role;
  try {
    role = JSON.parse(Buffer.from(key.split(".")[1], "base64url")).role;
  } catch {}
  if (role !== "anon")
    throw Error("Alleen een publieke Supabase-sleutel is toegestaan.");
}
fs.mkdirSync("dist", { recursive: true });
for (const f of [
  "src",
  "admin",
  "index.html",
  "favicon.svg",
  "art.webp",
  "og.jpg",
  "style.css",
])
  fs.cpSync("survey/" + f, "dist/" + f, { recursive: true });
fs.writeFileSync(
  "dist/runtime.js",
  "export const settings = " + JSON.stringify({ url, key }) + ";\n",
);
const base =
  process.env.SITE_URL ||
  "https://modokodorodo.github.io/midnight-guest-registration/";
const html = fs
  .readFileSync("dist/index.html", "utf8")
  .replace("__OG_IMAGE__", new URL("og.jpg", base).href);
fs.writeFileSync("dist/index.html", html);
if (!url) console.log("Frontend gebouwd. Supabase moet nog gekoppeld worden.");
