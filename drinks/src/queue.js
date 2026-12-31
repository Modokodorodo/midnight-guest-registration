// Wijzigingen verschijnen meteen, maar tellen pas als bewaard na bevestiging.
import { applyOp } from "./store.js";
const lasting = (e) => e.status >= 400 && ![401, 408, 429].includes(e.status) && e.status < 500;
const keyOf = (op) => (op.type === "patch" ? [op.table, op.id, Object.keys(op.patch).sort()].join(":") : null);

export function createQueue(store, { onChange, onRejected }) {
  let items = [], running = false;
  const api = {
    get items() { return items; },
    get failed() { return items.filter((i) => i.error); },
    // Bewaarde toestand plus alles wat nog onderweg is.
    view() {
      if (!items.length) return store.state;
      const s = structuredClone(store.state);
      for (const i of items) try { applyOp(s, i.op); } catch {}
      return s;
    },
    pending: (table, id) => items.find((i) => i.op.id === id && (i.op.table === table || (table === "ingredients" && i.op.type === "stock"))),
    add(op) {
      const key = keyOf(op);
      // Een nieuwere keuze vervangt een oudere die nog niet verstuurd is.
      if (key) items = items.filter((i) => i.key !== key || i.sending);
      return new Promise((resolve) => { items.push({ op, key, resolve }); onChange(); run(); });
    },
    drop(op) { const n = items.length; items = items.filter((i) => i.op !== op || i.sending); if (items.length !== n) onChange(); return items.length !== n; },
    retry() { items.forEach((i) => { i.error = null; }); onChange(); run(); },
  };
  async function run() {
    if (running) return;
    running = true;
    let item;
    while ((item = items.find((i) => !i.error))) {
      item.sending = true;
      try {
        await store.write(item.op);
        items = items.filter((i) => i !== item);
        item.resolve(true);
      } catch (e) {
        if (lasting(e)) { items = items.filter((i) => i !== item); item.resolve(false); onRejected(e, item.op); }
        else if (item.key && items.some((i) => i !== item && i.key === item.key)) items = items.filter((i) => i !== item);
        else item.error = e;
      }
      item.sending = false;
      onChange();
    }
    running = false;
  }
  return api;
}
