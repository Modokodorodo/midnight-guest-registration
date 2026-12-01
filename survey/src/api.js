import { settings } from "../runtime.js";
export async function api(path, { method = "GET", body, token, signal } = {}) {
  if (!settings.url || !settings.key)
    throw Error("De organisatie moet de registratieverbinding nog activeren.");
  let response;
  try {
    const headers = {
      apikey: settings.key,
      "Content-Type": "application/json",
    };
    if (token) headers.Authorization = "Bearer " + token;
    response = await fetch(settings.url + path, {
      method,
      headers,
      body: JSON.stringify(body),
      cache: "no-store",
      signal: signal || AbortSignal.timeout(20000),
      referrerPolicy: "no-referrer",
    });
  } catch {
    throw Error(
      "De verbinding viel weg. Controleer uw internet en probeer opnieuw.",
    );
  }
  if (!response.ok) {
    const messages = {
      400: "Controleer uw gegevens en probeer opnieuw.",
      401: "Aanmelden mislukt of uw sessie is verlopen.",
      403: "U hebt geen toegang tot deze gegevens.",
      404: "De registratie is nog niet beschikbaar. Neem contact op met de organisator.",
      429: "Even geduld. Probeer het straks opnieuw.",
    };
    throw Error(
      messages[response.status] ||
        "De dienst is tijdelijk onbereikbaar. Probeer het opnieuw.",
    );
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}
