import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";
import { subdomainsEnabled } from "@/lib/hosts";

const OWNER_ROLES = ["RESTAURANT_OWNER", "ADMIN"];

/** The owner's "get started" checklist, computed from what exists in their restaurant. */
export async function GET(request: NextRequest) {
  const session = await getValidatedSession(request);
  if (!session?.restaurantId) return NextResponse.json({ error: "Unauthorized", code: "ONB-001" }, { status: 401 });
  if (!OWNER_ROLES.includes(session.selectedRole || session.role)) return NextResponse.json({ error: "Forbidden", code: "ONB-002" }, { status: 403 });
  const rid = session.restaurantId;

  const [restaurant, categories, dishes, withPhoto, tables, staff, orders] = await Promise.all([
    prisma.restaurant.findUnique({ where: { id: rid }, select: { logo: true, slugChosenAt: true } }),
    prisma.category.count({ where: { restaurantId: rid } }),
    prisma.menuItem.count({ where: { category: { restaurantId: rid } } }),
    prisma.menuItem.count({ where: { category: { restaurantId: rid }, image: { not: null } } }),
    prisma.table.count({ where: { restaurantId: rid } }),
    prisma.staffMember.count({ where: { restaurantId: rid } }),
    prisma.order.count({ where: { restaurantId: rid } }),
  ]);

  // "core" steps must be done before the restaurant can really serve; the others make it better
  const steps = [
    ...(subdomainsEnabled ? [{ key: "address", done: !!restaurant?.slugChosenAt, n: restaurant?.slugChosenAt ? 1 : 0, of: 1, href: "/settings", core: false }] : []),
    { key: "logo", done: !!restaurant?.logo, n: restaurant?.logo ? 1 : 0, of: 1, href: "/settings", core: false },
    { key: "categories", done: categories >= 1, n: Math.min(categories, 1), of: 1, href: "/menu-manager", core: true },
    { key: "dishes", done: dishes >= 5, n: Math.min(dishes, 5), of: 5, href: "/menu-manager", core: true },
    { key: "photos", done: withPhoto >= 3, n: Math.min(withPhoto, 3), of: 3, href: "/menu-manager", core: false },
    { key: "tables", done: tables >= 1, n: Math.min(tables, 1), of: 1, href: "/table-manager", core: true },
    { key: "team", done: staff >= 1, n: Math.min(staff, 1), of: 1, href: "/staff", core: false },
    { key: "order", done: orders >= 1, n: Math.min(orders, 1), of: 1, href: "/menu", core: true },
  ];
  const done = steps.filter((s) => s.done).length;
  return NextResponse.json({ steps, done, total: steps.length, coreDone: steps.filter((s) => s.core).every((s) => s.done) });
}
