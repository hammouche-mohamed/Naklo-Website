/**
 * Manual kitchen ticket printing: builds a clean, black-and-white ticket (80 mm wide,
 * also fine on A4) and prints it through a hidden frame, so the app itself never changes.
 * One call can hold several tickets; each starts on its own sheet.
 */
import type { StaffOrder } from "@/components/staff/types";

export type TicketLang = "fr" | "en" | "ar";

export interface TicketLabels {
  kitchen: string; // "Ticket cuisine"
  order: string; // "Commande"
  table: string; // "Table"
  takeaway: string; // "À emporter"
  dineIn: string; // "Sur place"
  note: string; // "Note"
  printedAt: string; // "Imprimé le"
}

const LOCALES: Record<TicketLang, string> = { fr: "fr-DZ", en: "en-GB", ar: "ar-DZ" };

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function ticketHtml(o: StaffOrder, restaurant: string, lang: TicketLang, L: TicketLabels, printedAt: string) {
  const loc = LOCALES[lang];
  const d = new Date(o.createdAt);
  const day = new Intl.DateTimeFormat(loc, { weekday: "long", day: "numeric", month: "long", year: "numeric", numberingSystem: "latn" }).format(d);
  const hour = new Intl.DateTimeFormat(loc, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", numberingSystem: "latn" }).format(d);
  const ref = o.id.slice(-4).toUpperCase();
  const where = o.table ? `${L.table} ${o.table.number}` : L.takeaway;

  const items = o.items
    .map(
      (it) => `
      <li>
        <div class="line"><span class="qty">${it.qty}×</span><span class="name">${esc(it.name)}</span></div>
        ${(it.notes ?? "")
          .split(" • ")
          .filter(Boolean)
          .map((n) => `<div class="opt">${esc(n)}</div>`)
          .join("")}
      </li>`
    )
    .join("");

  return `
  <section class="ticket">
    <header>
      <p class="resto">${esc(restaurant)}</p>
      <p class="kind">${esc(L.kitchen)}</p>
    </header>
    <div class="where">${esc(where)}</div>
    <p class="meta">${esc(L.order)} #${ref} · ${esc(o.orderType === "takeaway" ? L.takeaway : L.dineIn)}</p>
    <div class="when">
      <span>${esc(day)}</span>
      <strong>${esc(hour)}</strong>
    </div>
    <hr>
    <ul>${items}</ul>
    ${o.specialInstructions ? `<div class="note"><b>${esc(L.note)}</b> ${esc(o.specialInstructions)}</div>` : ""}
    <hr>
    <footer>${esc(L.printedAt)} ${esc(printedAt)} · Naklo</footer>
  </section>`;
}

const CSS = `
  @page { size: 80mm auto; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; background: #fff; color: #000; }
  body { width: 80mm; font-family: "Segoe UI", system-ui, -apple-system, Arial, sans-serif; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .ticket { padding: 5mm 5mm 6mm; break-after: page; page-break-after: always; }
  .ticket:last-child { break-after: auto; page-break-after: auto; }
  header { text-align: center; }
  .resto { margin: 0; font-family: Georgia, "Times New Roman", serif; font-size: 21px; font-weight: 700; line-height: 1.15; }
  .kind { margin: 3px 0 0; font-size: 10.5px; letter-spacing: .22em; text-transform: uppercase; }
  .where { margin: 12px 0 2px; padding: 7px 0; border: 2px solid #000; border-radius: 4px; text-align: center; font-size: 28px; font-weight: 800; line-height: 1; }
  .meta { margin: 6px 0 0; text-align: center; font-size: 12px; }
  .when { margin-top: 8px; display: flex; justify-content: space-between; align-items: baseline; gap: 8px; font-size: 12px; }
  .when strong { font-size: 20px; font-variant-numeric: tabular-nums; }
  hr { border: 0; border-top: 1.5px dashed #000; margin: 10px 0; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { margin: 0 0 9px; break-inside: avoid; }
  .line { display: flex; gap: 8px; align-items: baseline; font-size: 17px; font-weight: 700; line-height: 1.25; }
  .qty { min-width: 2.2em; font-variant-numeric: tabular-nums; }
  .opt { margin: 2px 0 0; padding-inline-start: calc(2.2em + 8px); font-size: 12.5px; font-weight: 600; }
  .note { margin-top: 4px; padding: 6px 8px; border: 1.5px solid #000; border-radius: 4px; font-size: 13px; }
  footer { text-align: center; font-size: 10px; }
`;

/** Print one or several kitchen tickets. Nothing is sent anywhere: the browser's own print dialog opens. */
export function printOrderTickets(orders: StaffOrder[], opts: { restaurant?: string; lang: TicketLang; labels: TicketLabels }) {
  if (!orders.length || typeof document === "undefined") return;
  const restaurant = opts.restaurant || "Naklo";
  const loc = LOCALES[opts.lang];
  const printedAt = new Intl.DateTimeFormat(loc, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: "h23", numberingSystem: "latn" }).format(new Date());
  const body = orders.map((o) => ticketHtml(o, restaurant, opts.lang, opts.labels, printedAt)).join("");
  const html = `<!doctype html><html lang="${opts.lang}" dir="${opts.lang === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8"><title>${esc(restaurant)}</title><style>${CSS}</style></head><body>${body}</body></html>`;

  const frame = document.createElement("iframe");
  frame.setAttribute("aria-hidden", "true");
  frame.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden";
  const cleanup = () => setTimeout(() => frame.remove(), 1000);
  frame.onload = () => {
    const w = frame.contentWindow;
    if (!w) return cleanup();
    w.addEventListener("afterprint", cleanup);
    // Let fonts and layout settle before the dialog opens
    setTimeout(() => {
      w.focus();
      w.print();
      setTimeout(cleanup, 60_000);
    }, 150);
  };
  frame.srcdoc = html;
  document.body.appendChild(frame);
}
