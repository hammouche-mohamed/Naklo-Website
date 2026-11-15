import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { addDays, dayKey, parseRange } from "@/lib/reportRange";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

const HEAD = {
  fr: ["Date", "Heure", "Commande", "Table", "Type", "Plat", "Options", "Qté", "Prix unitaire", "Total ligne", "Statut", "Payée"],
  en: ["Date", "Time", "Order", "Table", "Type", "Dish", "Options", "Qty", "Unit price", "Line total", "Status", "Paid"],
  ar: ["التاريخ", "الوقت", "الطلب", "الطاولة", "النوع", "الطبق", "خيارات", "الكمية", "سعر الوحدة", "إجمالي السطر", "الحالة", "مدفوع"],
} as const;
const WORDS = {
  fr: { dine: "Sur place", take: "À emporter", yes: "Oui", no: "Non", status: { new: "Nouvelle", preparing: "En préparation", ready: "Prête", completed: "Terminée", cancelled: "Annulée" } },
  en: { dine: "Dine-in", take: "Takeaway", yes: "Yes", no: "No", status: { new: "New", preparing: "Preparing", ready: "Ready", completed: "Completed", cancelled: "Cancelled" } },
  ar: { dine: "في المطعم", take: "سفري", yes: "نعم", no: "لا", status: { new: "جديد", preparing: "قيد التحضير", ready: "جاهز", completed: "مكتمل", cancelled: "ملغى" } },
} as const;

/** Text starting with = + - @ would run as a formula in Excel; quotes, semicolons and newlines need escaping. */
const cell = (v: string | number) => {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@]/.test(s)) s = "'" + s;
  return /[";\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
};
const pad = (n: number) => String(n).padStart(2, "0");

/** Sales as a spreadsheet: one row per dish line, for the accountant. Semicolon-separated so French Excel opens it correctly. */
export async function GET(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "DSH-001" }, { status: 401 });
    if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "DSH-002" }, { status: 403 });

    const sp = request.nextUrl.searchParams;
    const lang = (["fr", "en", "ar"].includes(sp.get("lang") ?? "") ? sp.get("lang") : "fr") as "fr" | "en" | "ar";
    const { start, end } = parseRange(sp);

    const orders = await prisma.order.findMany({
      where: { restaurantId: session.restaurantId, createdAt: { gte: start, lt: end } },
      orderBy: { createdAt: "asc" },
      take: 20000,
      select: { id: true, createdAt: true, orderType: true, status: true, paidAt: true, table: { select: { number: true } }, items: { select: { name: true, qty: true, price: true, notes: true } } },
    });

    const w = WORDS[lang];
    const rows: string[] = [HEAD[lang].map(cell).join(";")];
    for (const o of orders) {
      const d = o.createdAt;
      const date = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
      const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
      for (const it of o.items) {
        rows.push(
          [
            date,
            time,
            o.id.slice(-4).toUpperCase(),
            o.table?.number ?? "",
            o.orderType === "takeaway" ? w.take : w.dine,
            it.name,
            it.notes ?? "",
            it.qty,
            it.price,
            it.price * it.qty,
            (w.status as Record<string, string>)[o.status] ?? o.status,
            o.paidAt ? w.yes : w.no,
          ]
            .map(cell)
            .join(";")
        );
      }
    }

    const name = `naklo-ventes-${dayKey(start)}_${dayKey(addDays(end, -1))}.csv`;
    return new NextResponse("﻿" + rows.join("\r\n"), {
      headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${name}"`, "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("[EXPORT_ANALYTICS]", error);
    return NextResponse.json({ error: "Server error", code: "DSH-003" }, { status: 500 });
  }
}
