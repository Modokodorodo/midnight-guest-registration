import fs from "node:fs";
import { execFileSync } from "node:child_process";
import QRCode from "qrcode";
execFileSync(process.execPath, ["scripts/schema.js", "--check"]);
execFileSync(process.execPath, ["scripts/drinks-seed.js", "--check"]);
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
// Drankkaart: enkel publieke bestanden, geen tests of documentatie.
fs.rmSync("dist/drinks", { recursive: true, force: true });
fs.mkdirSync("dist/drinks");
for (const f of [
  "index.html",
  "admin",
  "print",
  "src",
  "fonts",
  "drinks.css",
  "admin.css",
  "print.css",
])
  fs.cpSync("drinks/" + f, "dist/drinks/" + f, { recursive: true });
// De huisstijlvariabelen hebben één bron: het :root-blok in survey/style.css.
const tokens = fs.readFileSync("survey/style.css", "utf8").match(/:root\s*{[^}]*}/);
if (!tokens) throw Error("Huisstijlvariabelen ontbreken in survey/style.css.");
fs.writeFileSync("dist/drinks/tokens.css", tokens[0] + "\n");
fs.writeFileSync(
  "dist/drinks/qr.svg",
  await QRCode.toString(new URL("drinks/", base).href, {
    type: "svg",
    margin: 0,
    color: { dark: "#191919", light: "#0000" },
  }),
);
if (!url) console.log("Frontend gebouwd. Supabase moet nog gekoppeld worden.");
