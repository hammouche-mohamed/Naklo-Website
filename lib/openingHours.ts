export type OpeningHours = Record<
  "Monday" | "Tuesday" | "Wednesday" | "Thursday" | "Friday" | "Saturday" | "Sunday",
  { open: boolean; from: string; to: string }
>;

const WEEKDAYS: Array<keyof OpeningHours> = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];

function parseTime(value: string) {
  const [hours, minutes] = value.split(":").map((part) => parseInt(part, 10));
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return null;
  return hours * 60 + minutes;
}

export function parseOpeningHours(value: unknown): OpeningHours {
  if (!value || typeof value !== "string") {
    return {} as OpeningHours;
  }

  try {
    const parsed = JSON.parse(value.trim());
    if (typeof parsed === "object" && parsed !== null) {
      return parsed as OpeningHours;
    }
  } catch {
    try {
      const normalized = (value as string)
        .replace(/(['"])?([A-Za-z0-9_]+)\1\s*:/g, '"$2":')
        .replace(/:\s*'([^']*)'/g, ': "$1"');
      const parsed = JSON.parse(normalized);
      if (typeof parsed === "object" && parsed !== null) {
        return parsed as OpeningHours;
      }
    } catch {
      // ignore invalid JSON
    }
  }

  return {} as OpeningHours;
}

export function getTodayDayName(now = new Date()): keyof OpeningHours {
  const dayIndex = now.getDay();
  return dayIndex === 0 ? "Sunday" : WEEKDAYS[dayIndex - 1];
}

export function isOpenNow(openingHours: OpeningHours, now = new Date()): boolean {
  if (!openingHours || Object.keys(openingHours).length === 0) {
    return true;
  }

  const today = getTodayDayName(now);
  const schedule = openingHours[today];
  if (!schedule || !schedule.open) {
    return false;
  }

  const fromMinutes = parseTime(schedule.from);
  const toMinutes = parseTime(schedule.to);
  if (fromMinutes === null || toMinutes === null) {
    return true;
  }

  const currentMinutes = now.getHours() * 60 + now.getMinutes();
  if (fromMinutes <= toMinutes) {
    return currentMinutes >= fromMinutes && currentMinutes < toMinutes;
  }

  return currentMinutes >= fromMinutes || currentMinutes < toMinutes;
}
