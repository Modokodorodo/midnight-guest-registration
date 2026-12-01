import { api } from "../src/api.js";
import {
  button,
  display,
  element as el,
  jsonFile,
  visible,
} from "../src/core.js";
import {
  categories,
  counts,
  csv,
  heat,
  markdown,
  summary,
} from "../src/analysis.js";
const root = document.querySelector("#dashboard");
let token = "",
  rows = [],
  qs,
  expiry;
function login(message = "") {
  token = "";
  rows = [];
  clearTimeout(expiry);
  root.className = "login";
  const form = el("form");
  form.append(el("h1", "Organisator aanmelden"));
  const inputs = ["E-mailadres", "Wachtwoord"].map((t, i) => {
    const label = el("label", t),
      input = el("input", null, "field");
    input.type = i ? "password" : "email";
    input.autocomplete = i ? "current-password" : "username";
    input.required = true;
    label.append(input);
    form.append(label);
    return input;
  });
  const submit = el("button", "Aanmelden →", "primary"),
    error = el("p", message, "error");
  error.setAttribute("role", "alert");
  form.append(error, submit);
  root.replaceChildren(form);
  form.onsubmit = async (e) => {
    e.preventDefault();
    submit.disabled = true;
    try {
      const data = await api("/auth/v1/token?grant_type=password", {
        method: "POST",
        body: { email: inputs[0].value.trim(), password: inputs[1].value },
      });
      token = data.access_token;
      if (
        (await api("/rest/v1/rpc/is_midnight_organizer", {
          method: "POST",
          body: {},
          token,
        })) !== true
      )
        throw Error("Alleen toegankelijk voor de organisator.");
      expiry = setTimeout(
        () => login("Uw sessie is verlopen."),
        Math.max(1, data.expires_in - 10) * 1000,
      );
      await refresh();
    } catch (err) {
      login(err.message);
    }
  };
}
async function refresh() {
  const session = token;
  const data = await api(
    "/rest/v1/registrations?select=id,created_at,answers,allergy_consent&order=created_at.desc",
    { token },
  );
  if (session && session === token) {
    rows = data;
    draw();
  }
}
function download(name, data, type) {
  const url = URL.createObjectURL(new Blob([data], { type })),
    a = el("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
function answersList(questions, a) {
  const dl = el("dl");
  for (const q of questions) {
    dl.append(el("dt", q.title), el("dd", display(q, a)));
  }
  return dl;
}
function draw() {
  root.className = "dashboard";
  root.replaceChildren();
  const header = el("div", null, "actions"),
    title = el("h1", "Gastenregister");
  header.append(
    title,
    button("Afmelden", () => {
      const t = token;
      login();
      api("/auth/v1/logout", { method: "POST", token: t }).catch(() => {});
    }),
  );
  const status = el("p", rows.length + " van 10 gasten geregistreerd"),
    progress = el("progress", null, "progress");
  progress.max = 10;
  progress.value = rows.length;
  progress.setAttribute("aria-label", "Ingevulde registraties");
  const error = el("p", null, "error");
  error.setAttribute("role", "alert");
  root.append(header, status, progress, error);
  const safety = el("section");
  safety.id = "safety";
  safety.append(el("h2", "Voedselveiligheid en dieetwensen"));
  let flagged = 0;
  for (const { answers: a } of rows) {
    if (
      a["13"] === "Nee" &&
      !(a["12"] || []).some((v) => v !== "Geen beperkingen")
    )
      continue;
    flagged++;
    const card = el("div", null, "record alertbox");
    card.append(
      el("h3", a["1"]),
      el(
        "strong",
        a["13"] === "Ik bespreek dit rechtstreeks met de organisator"
          ? "Persoonlijke opvolging gevraagd"
          : a["13"] === "Ik ben niet zeker" || a["13C"] === "Ik ben niet zeker"
            ? "Onzeker antwoord · bespreek met de gast"
            : a["13"] === "Ja"
              ? "Allergie of intolerantie gemeld"
              : "Dieetwens gemeld",
      ),
      answersList(
        visible(qs, a).filter((q) =>
          ["12", "13", "13A", "13B", "13C"].includes(q.id),
        ),
        a,
      ),
    );
    safety.append(card);
  }
  if (!flagged)
    safety.append(
      el("p", "Er zijn nog geen dieetwensen of allergieën gemeld."),
    );
  root.append(safety);
  const analysis = el("section");
  analysis.append(
    el("h2", "Culinaire analyse"),
    el("p", "Gemiddelde pikanttolerantie · " + heat(rows)),
  );
  const grid = el("div", null, "admin-grid");
  for (const [id, title] of Object.entries({
    ...categories,
    8: "Favoriete ingrediënten",
    9: "Minder geliefde ingrediënten",
    19: "Favoriete drank",
    20: "Favoriet dessert",
  })) {
    const panel = el("div", null, "panel");
    panel.append(el("h3", title));
    const values = counts(rows, id);
    if (!values.length) panel.append(el("p", "Nog geen antwoorden."));
    for (const [v, n] of values) {
      const row = el("div", null, "stat");
      row.append(el("span", v), el("b", n));
      panel.append(row);
    }
    grid.append(panel);
  }
  analysis.append(grid);
  root.append(analysis);
  const exports = el("section");
  exports.append(
    el("h2", "Exports"),
    el(
      "p",
      "CSV, JSON, Markdown en het veiligheidsoverzicht bevatten persoonlijke antwoorden. De culinaire samenvatting bundelt alleen vaste antwoordkeuzes.",
    ),
  );
  const actions = el("div", null, "tools");
  actions.append(
    button("Volledig CSV", () =>
      download("registraties.csv", csv(rows, qs), "text/csv"),
    ),
    button("Volledig JSON", () =>
      download(
        "registraties.json",
        JSON.stringify(rows, null, 2),
        "application/json",
      ),
    ),
    button("Volledig Markdown", () =>
      download("registraties.md", markdown(rows, qs), "text/markdown"),
    ),
    button("Culinaire samenvatting", () =>
      download("culinaire-samenvatting.md", summary(rows), "text/markdown"),
    ),
    button("Muzieklijst", () =>
      download(
        "afspeellijst.txt",
        rows
          .map((r) => r.answers["23"]?.trim())
          .filter(Boolean)
          .join("\n"),
        "text/plain",
      ),
    ),
    button("Druk voedselveiligheid af", () => {
      document.body.classList.add("print-safety");
      window.print();
    }),
  );
  exports.append(actions);
  root.append(exports);
  const list = el("section");
  list.append(el("h2", "Individuele registraties"));
  for (const r of rows) {
    const details = el("details", null, "record");
    details.append(
      el(
        "summary",
        r.answers["1"] +
          " · " +
          new Intl.DateTimeFormat("nl-BE", {
            dateStyle: "medium",
            timeStyle: "short",
            timeZone: "Europe/Brussels",
          }).format(new Date(r.created_at)),
      ),
      answersList(visible(qs, r.answers), r.answers),
      el(
        "p",
        "Toestemming allergiegegevens · " + (r.allergy_consent ? "Ja" : "Nee"),
      ),
    );
    details.append(
      button("Verwijder registratie", async () => {
        if (!confirm("Wilt u deze registratie definitief verwijderen?")) return;
        try {
          await api(
            "/rest/v1/registrations?id=eq." + encodeURIComponent(r.id),
            { method: "DELETE", token },
          );
          await refresh();
        } catch (err) {
          error.textContent = err.message;
          error.scrollIntoView();
        }
      }),
    );
    list.append(details);
  }
  root.append(list);
}
window.addEventListener("afterprint", () =>
  document.body.classList.remove("print-safety"),
);
window.addEventListener("pagehide", () => login());
try {
  qs = await jsonFile("../src/config/questions.json");
  login();
} catch {
  root.textContent = "Het dashboard kon niet laden. Vernieuw de pagina.";
}
