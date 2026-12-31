// Aanmelding met hetzelfde organisatoraccount als het gastenregister.
import { request, ApiError } from "./store.js";
const KEY = "bar.sessie.v1";
let session = null, renewing = null;
try { session = JSON.parse(sessionStorage.getItem(KEY) || localStorage.getItem(KEY)); } catch {}

function keep(data, remember) {
  session = data && { access: data.access_token, refresh: data.refresh_token, until: Date.now() + data.expires_in * 1000, remember };
  try {
    sessionStorage.removeItem(KEY); localStorage.removeItem(KEY);
    if (session) (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(session));
  } catch {}
}
export const signedIn = () => Boolean(session);
export async function signIn(email, password, remember) {
  let data;
  try { data = await request("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password } }); }
  catch (e) { throw e.status ? new ApiError("Aanmelden lukt niet. Controleer uw e-mailadres en wachtwoord.", e.status) : e; }
  const ok = await request("/rest/v1/rpc/is_midnight_organizer", { method: "POST", body: {}, token: data.access_token });
  if (ok !== true) throw new ApiError("Dit account is geen organisator.", 403);
  keep(data, remember);
}
export function signOut() {
  const token = session?.access;
  keep(null);
  if (token) request("/auth/v1/logout?scope=local", { method: "POST", token }).catch(() => {});
}
async function renew() {
  // Een ander tabblad kan de sleutel al vernieuwd hebben.
  renewing ||= (async () => {
    try {
      const old = session;
      const data = await request("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: old.refresh } });
      if (session === old) keep(data, old.remember);
    } catch (e) {
      if (e.status >= 400 && e.status < 500 && e.status !== 429) { keep(null); throw new ApiError("Uw sessie is verlopen. Meld u opnieuw aan.", 401); }
      throw e;
    } finally { renewing = null; }
  })();
  return renewing;
}
export async function authed(path, options = {}) {
  if (!session) throw new ApiError("Meld u aan.", 401);
  if (Date.now() > session.until - 60000) await renew();
  try { return await request(path, { ...options, token: session.access }); }
  catch (e) {
    if (e.status !== 401) throw e;
    await renew();
    return request(path, { ...options, token: session.access });
  }
}
const rpc = (name, body = {}) => authed("/rest/v1/rpc/" + name, { method: "POST", body });
export const fetchState = () => rpc("bar_admin_state");
export async function send(op) {
  if (op.type === "patch") {
    const where = Object.entries({ id: op.id, ...op.expect }).map(([k, v]) => `${k}=eq.${encodeURIComponent(v)}`).join("&");
    const rows = await authed(`/rest/v1/bar_${op.table}?${where}&select=id`, { method: "PATCH", body: op.patch, prefer: "return=representation" });
    if (rows?.length !== 1) throw new ApiError(op.expect ? "Iemand anders heeft dit intussen gewijzigd." : "Deze wijziging is geweigerd.", 409);
    return true;
  }
  if (op.type === "ingredient") return authed("/rest/v1/bar_ingredients", { method: "POST", body: op.ingredient, prefer: "return=minimal" });
  if (op.type === "settings") return rpc("bar_set_settings", { patch: op.patch });
  if (op.type === "order") return rpc("bar_set_order", { ids: op.ids });
  if (op.type === "recipe") return rpc("bar_save_recipe", { recipe: op.recipe });
  if (op.type === "stock") return rpc("bar_stock", { ingredient: op.id, kind: op.kind, amount: op.amount, request_id: op.request });
  if (op.type === "made") return rpc("bar_made", { recipe: op.recipe, uses: op.uses, request_id: op.request });
  if (op.type === "reset") return rpc("bar_reset");
  throw new ApiError("Onbekende bewerking.");
}
