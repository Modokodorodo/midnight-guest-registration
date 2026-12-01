import { settings } from "../runtime.js";
import {
  button,
  display,
  element as el,
  jsonFile,
  profile,
  visible,
} from "./core.js";
import { api } from "./api.js";
const app = document.querySelector("#app");
const answers = {};
let questions,
  profiles,
  current = "1",
  editing = false,
  consent = false,
  code = "",
  timer;
const requestId = crypto.randomUUID();
const field = (tag = "input") => el(tag, null, "field");
function wrapper() {
  clearTimeout(timer);
  const sheet = el("section", null, "sheet question");
  app.replaceChildren(sheet);
  window.scrollTo(0, 0);
  return sheet;
}
function heading(parent, text) {
  const h = el("h2", text);
  h.tabIndex = -1;
  h.id = "heading";
  parent.append(h);
  h.focus();
}
function advance() {
  const qs = visible(questions, answers),
    i = qs.findIndex((q) => q.id === current);
  const err = document.querySelector("#problem");
  if (qs[i].required && !String(answers[current] ?? "").trim()) {
    err.textContent = "Vul deze vraag in om verder te gaan.";
    return;
  }
  if (editing || i === qs.length - 1) {
    editing = false;
    review();
    return;
  }
  current = qs[i + 1].id;
  render();
}
function setAnswer(q, value) {
  answers[q.id] = value;
  document.querySelector("#problem").textContent = "";
  if (q.id === "13") {
    consent = false;
    for (const hidden of questions.filter(
      (item) => item.when && !visible(questions, answers).includes(item),
    )) {
      delete answers[hidden.id];
      delete answers[hidden.id + "_extra"];
    }
  }
}
function extra(q, area) {
  area.replaceChildren();
  if (!q.custom || ![].concat(answers[q.id] ?? []).includes(q.custom)) {
    delete answers[q.id + "_extra"];
    return;
  }
  const label = el(
    "label",
    q.type === "color" ? "Kies uw kleur" : "Welke andere?",
  );
  const input = field();
  input.type = q.type === "color" ? "color" : "text";
  input.maxLength = 500;
  input.value =
    answers[q.id + "_extra"] || (q.type === "color" ? "#69734b" : "");
  if (q.type === "color") answers[q.id + "_extra"] = input.value;
  input.oninput = () => {
    answers[q.id + "_extra"] = input.value;
  };
  label.append(input);
  area.append(label);
}
function options(q, form) {
  const grid = el("div", null, "choices"),
    area = el("div");
  grid.setAttribute("role", "group");
  grid.setAttribute("aria-labelledby", "heading");
  q.options.forEach((value, i) => {
    const label = el("label", null, "choice"),
      input = el("input");
    input.type = q.type === "multi" ? "checkbox" : "radio";
    input.name = q.id;
    input.value = value;
    input.checked = [].concat(answers[q.id] ?? []).includes(value);
    label.append(input);
    if (q.colors?.[i]) {
      const sw = el("span", null, "swatch");
      sw.style.background = q.colors[i];
      label.append(sw);
    }
    if (q.type === "visual") {
      const icon = el("span", ["🍟", "● ●", "≈", "▤", "◒", "🥔", "◇"][i]);
      icon.setAttribute("aria-hidden", "true");
      label.append(icon);
    }
    label.append(document.createTextNode(value));
    grid.append(label);
    input.onchange = () => {
      clearTimeout(timer);
      if (q.type === "multi") {
        for (const box of grid.querySelectorAll("input")) {
          if (
            input.checked &&
            box !== input &&
            (value === q.exclusive || box.value === q.exclusive)
          )
            box.checked = false;
        }
        setAnswer(
          q,
          [...grid.querySelectorAll(":checked")].map((b) => b.value),
        );
      } else setAnswer(q, value);
      extra(q, area);
      if (
        q.type === "single" &&
        !editing &&
        document.activeElement?.matches(":focus-visible") !== true
      )
        timer = setTimeout(advance, 420);
    };
  });
  form.append(grid, area);
  extra(q, area);
}
function range(q, form) {
  const input = el("input"),
    out = el("output"),
    art = el("div", null, "heat");
  input.type = "range";
  input.min = 0;
  input.max = 5;
  input.value = answers[q.id] ?? 2;
  input.id = "spice";
  input.setAttribute("aria-labelledby", "heading");
  out.htmlFor = "spice";
  art.setAttribute("aria-hidden", "true");
  for (let i = 0; i < 6; i++) {
    const bar = el("i");
    bar.style.height = 20 + i * 15 + "%";
    art.append(bar);
  }
  function paint() {
    const n = Number(input.value);
    out.textContent = n + " / 5 · " + q.options[n];
    input.setAttribute("aria-valuetext", out.textContent);
    [...art.children].forEach(
      (b, i) =>
        (b.style.background =
          i <= n
            ? [
                "#69734b",
                "#88934e",
                "#b3a23d",
                "#c88433",
                "#c75a38",
                "#ac3324",
              ][n]
            : ""),
    );
    answers[q.id] = n;
  }
  input.oninput = paint;
  paint();
  form.append(art, out, input);
}
function render() {
  const sheet = wrapper(),
    qs = visible(questions, answers),
    q = qs.find((x) => x.id === current),
    i = qs.indexOf(q);
  const top = el("div", null, "backline");
  top.append(
    el("span", q.section),
    el("span", "Vraag " + q.id + " · " + (i + 1) + " / " + qs.length),
  );
  const progress = el("progress", null, "progress");
  progress.max = qs.length;
  progress.value = i + 1;
  progress.setAttribute("aria-label", "Voortgang");
  sheet.append(top, progress);
  heading(sheet, q.title);
  sheet.append(
    el(
      "p",
      (q.required ? "Verplicht. " : "Vrijblijvend. ") + (q.hint || ""),
      "hint",
    ),
  );
  const form = el("form");
  sheet.append(form);
  form.onsubmit = (e) => {
    e.preventDefault();
    advance();
  };
  if (["text", "long"].includes(q.type)) {
    const input = field(q.type === "long" ? "textarea" : "input");
    input.maxLength = 1500;
    input.value = answers[q.id] || "";
    input.setAttribute("aria-labelledby", "heading");
    input.placeholder = q.placeholder || "";
    input.oninput = () => setAnswer(q, input.value);
    if (q.id === "3") input.autocomplete = "street-address";
    form.append(input);
  } else if (q.type === "range") range(q, form);
  else options(q, form);
  const error = el("p", null, "error");
  error.id = "problem";
  error.setAttribute("role", "alert");
  const nav = el("div", null, "actions"),
    next = el(
      "button",
      editing
        ? "Terug naar controle"
        : i === qs.length - 1
          ? "Controleer antwoorden →"
          : "Volgende →",
      "primary",
    );
  nav.append(
    button("← Vorige", () => {
      if (editing) {
        editing = false;
        review();
      } else if (i > 0) {
        current = qs[i - 1].id;
        render();
      } else {
        if (confirm("Registratie verlaten en opnieuw beginnen?"))
          location.reload();
      }
    }),
    next,
  );
  form.append(error, nav);
}
function review() {
  const sheet = wrapper();
  heading(sheet, "Uw antwoorden");
  sheet.append(
    el(
      "p",
      "Kijk uw gegevens na en vul de code uit uw persoonlijke uitnodiging in.",
    ),
  );
  const list = el("ul", null, "review");
  for (const q of visible(questions, answers)) {
    const li = el("li"),
      v = el("div");
    v.append(el("small", q.title), el("span", display(q, answers)));
    const edit = button("Wijzig", () => {
      editing = true;
      current = q.id;
      render();
    });
    edit.setAttribute("aria-label", "Wijzig vraag " + q.id);
    li.append(v, edit);
    list.append(li);
  }
  const form = el("form"),
    label = el("label", "Persoonlijke uitnodigingscode"),
    input = field();
  input.required = true;
  input.maxLength = 80;
  input.autocomplete = "off";
  input.spellcheck = false;
  input.value = code;
  input.oninput = () => (code = input.value);
  label.append(input);
  form.append(label);
  if (["Ja", "Ik ben niet zeker"].includes(answers["13"])) {
    const check = el("input");
    check.type = "checkbox";
    check.required = true;
    check.checked = consent;
    check.onchange = () => (consent = check.checked);
    const c = el("label", null, "choice");
    c.append(
      check,
      "Ik geef de organisator uitdrukkelijk toestemming om mijn vrijwillig verstrekte allergie- en intolerantiegegevens voor dit feest te verwerken.",
    );
    form.append(c);
  }
  const submit = el("button", "Verstuur mijn registratie →", "primary"),
    msg = el("p", null, "error");
  msg.setAttribute("role", "alert");
  form.append(msg, submit);
  sheet.append(list, form);
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (submit.disabled) return;
    for (const q of visible(questions, answers))
      if (q.required && !String(answers[q.id] ?? "").trim()) {
        editing = true;
        current = q.id;
        render();
        return;
      }
    const controls = [...sheet.querySelectorAll("button,input")];
    controls.forEach((b) => (b.disabled = true));
    submit.textContent = "Bezig met verzenden…";
    msg.textContent = "";
    try {
      const saved = await api("/rest/v1/rpc/submit_registration", {
        method: "POST",
        body: {
          invite: code.trim(),
          request_id: requestId,
          reply: answers,
          permitted: consent,
        },
      });
      if (saved !== true)
        throw Error("Opslag is nog niet bevestigd. Probeer opnieuw.");
      approved();
    } catch (err) {
      msg.textContent = err.message;
      controls.forEach((b) => (b.disabled = false));
      submit.textContent = "Opnieuw versturen →";
    }
  };
}
function approved() {
  const p = profile(profiles, answers),
    guest = answers["2"]?.trim() || answers["1"].trim(),
    colorQ = questions.find((q) => q.id === "4");
  const accent =
    colorQ.colors[colorQ.options.indexOf(answers["4"])] ||
    answers["4_extra"] ||
    "#e5b94f";
  const sheet = wrapper();
  heading(sheet, "REGISTRATION APPROVED");
  const letter = el("div", null, "letter");
  for (const line of [
    "Geachte gast,",
    "Uw registratie werd succesvol verwerkt door onze afdeling Gastronomie & Feestvreugde.",
    "Ons team zal uw culinaire voorkeuren grondig analyseren en waar mogelijk integreren in onze dienstverlening.",
    "Wij kijken uit naar uw aanwezigheid op 31 december 2026.",
    "Met gastronomische groeten,",
    "The Management · The Midnight Street Food Bar",
  ])
    letter.append(el("p", line));
  const card = el("div", null, "guestcard");
  card.style.setProperty("--accent", accent);
  const initials = p.title
    .split(" ")
    .slice(1)
    .map((w) => w[0])
    .join("");
  card.append(
    el("small", "Gastenkaart / 31.12.2026"),
    el("br"),
    el("span", initials, "badge"),
    el("h3", p.title),
    el("p", guest),
    el("p", p.description),
  );
  sheet.append(
    letter,
    card,
    button("Bewaar mijn gastenkaart", () => {
      const canvas = el("canvas");
      canvas.width = 1080;
      canvas.height = 570;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#191919";
      ctx.fillRect(0, 0, 1080, 570);
      ctx.fillStyle = accent;
      ctx.fillRect(0, 0, 1080, 30);
      ctx.fillStyle = "#e5b94f";
      ctx.beginPath();
      ctx.arc(925, 118, 62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#191919";
      ctx.textAlign = "center";
      ctx.font = "bold 32px Georgia";
      ctx.fillText(initials, 925, 128);
      ctx.textAlign = "left";
      ctx.fillStyle = "#f2efe6";
      ctx.font = "26px monospace";
      ctx.fillText("THE MIDNIGHT STREET FOOD BAR", 60, 110);
      ctx.font = "bold 56px Arial";
      ctx.fillText(p.title, 60, 270, 960);
      ctx.font = "44px Georgia";
      ctx.fillText(guest, 60, 365, 960);
      ctx.font = "26px monospace";
      ctx.fillText("GASTENKAART  /  31.12.2026", 60, 510);
      const a = el("a");
      a.download = "midnight-gastenkaart.png";
      a.href = canvas.toDataURL();
      a.click();
    }),
  );
  code = "";
  consent = false;
  Object.keys(answers).forEach((k) => delete answers[k]);
}
try {
  [questions, profiles] = await Promise.all(
    ["questions", "profiles"].map((name) =>
      jsonFile(new URL("./config/" + name + ".json", import.meta.url)),
    ),
  );
  const start = document.querySelector("#start");
  start.disabled = false;
  start.onclick = render;
  if (settings.url) {
    document.querySelector("#load").remove();
  } else {
    document.querySelector("#load").textContent =
      "Voorvertoning · u kunt de vragen verkennen. Verzenden wordt beschikbaar zodra de organisator de registratie opent.";
  }
} catch {
  document.querySelector("#load").textContent =
    "De vragenlijst kon niet laden. Vernieuw de pagina om opnieuw te proberen.";
}
