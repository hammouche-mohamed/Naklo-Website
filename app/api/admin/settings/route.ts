import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getValidatedSession } from "@/lib/auth";

export async function GET(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: session.restaurantId },
      include: { settings: true },
    });

    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    return NextResponse.json({ success: true, restaurant });
  } catch (error) {
    console.error("[GET_SETTINGS]", error);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await getValidatedSession(request);
    if (!session || !session.restaurantId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { name, phone, address, cuisine, logo, coverPhoto, kitchenCode, waiterCode, qrBaseUrl, settings } = body;

    const dataUpdate: any = {
      name,
      phone,
      address,
      cuisine,
      logo,
      coverPhoto,
    };

    if (qrBaseUrl !== undefined) {
      dataUpdate.qrBaseUrl = qrBaseUrl ? qrBaseUrl.trim() : null;
    }

    if (kitchenCode !== undefined) {
      dataUpdate.kitchenCode = kitchenCode ? kitchenCode.trim() : null;
    }
    if (waiterCode !== undefined) {
      dataUpdate.waiterCode = waiterCode ? waiterCode.trim() : null;
    }

    if (settings) {
      dataUpdate.settings = {
        upsert: {
          create: {
            vatRate: settings.vatRate,
            serviceCharge: settings.serviceCharge,
            openingHours: settings.openingHours,
            customFilters: settings.customFilters,
            notifNewOrder: settings.notifNewOrder,
            notifLowStock: settings.notifLowStock,
            notifStaffLogin: settings.notifStaffLogin,
            notifSoundAlerts: settings.notifSoundAlerts,
            notifDailySummary: settings.notifDailySummary,
          },
          update: {
            vatRate: settings.vatRate,
            serviceCharge: settings.serviceCharge,
            openingHours: settings.openingHours,
            customFilters: settings.customFilters,
            notifNewOrder: settings.notifNewOrder,
            notifLowStock: settings.notifLowStock,
            notifStaffLogin: settings.notifStaffLogin,
            notifSoundAlerts: settings.notifSoundAlerts,
            notifDailySummary: settings.notifDailySummary,
          },
        },
      };
    }

    // Update restaurant info
    const restaurant = await prisma.restaurant.update({
      where: { id: session.restaurantId },
      data: dataUpdate,
      include: { settings: true },
    });

    return NextResponse.json({ success: true, restaurant });
  } catch (error: any) {
    console.error("[PATCH_SETTINGS]", error);
    if (error.code === "P2002") {
      return NextResponse.json(
        { error: "Access codes must be unique across all restaurants." },
        { status: 400 }
      );
    }
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
