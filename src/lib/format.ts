import type { Tour } from "@/types";

/** Dates come from the database as YYYY-MM-DD; read them as UTC so no timezone can shift the day. */
const toDate = (day: string) => new Date(`${day}T00:00:00Z`);

const format = (day: string, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }).format(toDate(day));

export const formatDay = (day: string) => format(day, { day: "numeric" });
export const formatMonth = (day: string) => format(day, { month: "short" });
export const formatWeekday = (day: string) => format(day, { weekday: "short" });

export function formatDateRange(start: string, end: string) {
  const last = format(end, { day: "numeric", month: "short", year: "numeric" });
  if (start === end) return last;
  const sameMonth = start.slice(0, 7) === end.slice(0, 7);
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  const first = sameMonth
    ? formatDay(start)
    : format(start, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) });
  return `${first} – ${last}`;
}

export function tripLength(start: string, end: string) {
  const days = Math.round((toDate(end).getTime() - toDate(start).getTime()) / 86_400_000) + 1;
  return days === 1 ? "1 day" : `${days} days`;
}

export const formatTaka = (amount: number) => `৳${amount.toLocaleString("en-IN")}`;

/** YYYY-MM-DD in the visitor's own timezone, optionally some days ahead. */
export function localDay(daysAhead = 0) {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const GROUP_LABELS: Record<Tour["gender_preference"], string> = {
  any: "Mixed group",
  female_only: "Women only",
  male_only: "Men only",
};

export const isWhatsAppLink = (url: string) => url.startsWith("https://chat.whatsapp.com/");

/** Supabase Auth error codes whose own wording wouldn't help a student. */
const AUTH_MESSAGES: Record<string, string> = {
  email_not_confirmed: "Confirm your email first. Type the code we sent you.",
  otp_expired: "That code is wrong or has expired. Check it, or send a new one.",
  same_password: "That's your current password. Choose a different one.",
  over_email_send_rate_limit: "Too many emails were sent just now. Wait a while, then try again.",
  email_address_not_authorized: "We can't send email to this address right now. Try again later.",
};

export function errorMessage(error: unknown, fallback: string) {
  const message =
    error && typeof error === "object" && "message" in error ? String(error.message) : "";
  if (/failed to fetch|networkerror|load failed/i.test(message)) {
    return "We can't reach the server. Check your connection and try again.";
  }
  const code = error && typeof error === "object" && "code" in error ? String(error.code) : "";
  return AUTH_MESSAGES[code] || message || fallback;
}
