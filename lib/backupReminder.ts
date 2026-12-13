import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { backupDir, backupHealth } from "@/lib/backups";
import { securityRecipients } from "@/lib/security";
import { sendMail } from "@/lib/mailer";

/**
 * Daily (called by the subscription cron): when the newest backup is older than the warning threshold, e-mail the platform owner
 * (at most once every 20 hours). A missed manual backup becomes a message instead of a surprise on the day it is needed.
 */
export async function runBackupReminder(baseUrl: string): Promise<"ok" | "skipped" | "sent" | "failed"> {
  const h = await backupHealth();
  if (!h.overdue) return "ok";
  const marker = path.join(backupDir(), ".reminded");
  try {
    if (existsSync(marker) && Date.now() - Number(readFileSync(marker, "utf8")) < 20 * 3_600_000) return "skipped";
  } catch {}
  const to = await securityRecipients();
  if (!to.length) return "failed";
  const when = h.ageDays === null ? "Aucune sauvegarde n'existe encore." : `La dernière sauvegarde date d'il y a ${h.ageDays} jour(s) (seuil : ${h.warn} jours).`;
  const text = `${when}\n\nOuvrez la console plateforme > Sauvegardes, cliquez sur « Sauvegarder maintenant », puis téléchargez le fichier et gardez-le hors du serveur.\n${baseUrl}/admin-panel`;
  let sent = false;
  for (const addr of to) {
    const r = await sendMail({ to: addr, subject: "Naklo  -  pensez à faire une sauvegarde", html: `<p>${text.replace(/\n/g, "<br>")}</p>`, text });
    sent = sent || r.ok;
  }
  if (!sent) return "failed"; // e-mail not set up yet: tried again tomorrow
  try {
    mkdirSync(backupDir(), { recursive: true });
    writeFileSync(marker, String(Date.now()));
  } catch {}
  return "sent";
}
