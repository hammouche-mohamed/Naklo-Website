import { NextRequest, NextResponse } from "next/server";
import { sendMail } from "@/lib/mailer";
import { getPlatformSettings } from "@/lib/platform";
import { rateLimit, clientIp } from "@/lib/rateLimit";
import { NAKLO } from "@/lib/brand";

const esc = (value: string) =>
  value.replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;",
  })[char]!);

export async function POST(request: NextRequest) {
  if (!(await rateLimit(`contact:${clientIp(request.headers)}`, 5, 60 * 60_000))) {
    return NextResponse.json({ sent: false, error: "Too many requests. Please try again later." }, { status: 429 });
  }

  const body = await request.json().catch(() => ({}));
  const restaurant = typeof body.restaurant === "string" ? body.restaurant.trim().slice(0, 80) : "";
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 80) : "";
  const phone = typeof body.phone === "string" ? body.phone.trim().slice(0, 30) : "";
  const city = typeof body.city === "string" ? body.city.trim().slice(0, 60) : "";
  const message = typeof body.message === "string" ? body.message.trim().slice(0, 2000) : "";

  if (!restaurant || !name || !phone) {
    return NextResponse.json({ sent: false, error: "Restaurant, name and phone are required." }, { status: 400 });
  }

  const settings = await getPlatformSettings();
  const destination = settings.supportEmail?.trim() || NAKLO.email;
  if (!destination) {
    return NextResponse.json({ sent: false, error: "Contact email is not configured." }, { status: 503 });
  }

  const lines: string[] = [
    `Restaurant: ${restaurant}`,
    `Name: ${name}`,
    `Phone: ${phone}`,
  ];
  if (city) lines.push(`City: ${city}`);

  const result = await sendMail({
    to: destination,
    subject: `Naklo demo request - ${restaurant}`,
    html: `
      <p><b>New Naklo demo request</b></p>
      ${lines.map((line) => `<p>${esc(line)}</p>`).join("")}
      ${message ? `<p><b>Message</b></p><blockquote style="white-space:pre-wrap">${esc(message)}</blockquote>` : ""}
    `,
    text: `${lines.join("\n")}${message ? `\n\nMessage:\n${message}` : ""}`,
  });

  if (!result.ok) {
    return NextResponse.json({ sent: false, error: "The email could not be sent. Please try again." }, { status: 502 });
  }
  return NextResponse.json({ sent: true });
}
