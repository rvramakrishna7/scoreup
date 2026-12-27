import { istToday } from "@/lib/funnel/dates";
import type { Persona } from "@/lib/personas/personas";

// Due dates for the plan (PRD F4, T-014). Dates are IST calendar days (COPY.md N-103).

export type DueItem = { id: string; kind: "card" | "emi"; name: string; date: string; daysLeft: number };

const DAY_MS = 86_400_000;
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
const iso = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);

/** Next date with this day of the month, from today in IST (today counts). Short months use their last day. */
export function nextDueDate(dueDay: number, now: Date): { date: string; daysLeft: number } {
  if (!Number.isInteger(dueDay) || dueDay < 1 || dueDay > 31) throw new RangeError("due day must be 1 to 31");
  const today = istToday(now);
  const [y, m, d] = today.split("-").map(Number);
  let year = y;
  let month = m - 1;
  let day = Math.min(dueDay, lastDay(year, month));
  if (day < d) {
    month += 1;
    if (month === 12) {
      month = 0;
      year += 1;
    }
    day = Math.min(dueDay, lastDay(year, month));
  }
  const date = iso(year, month, day);
  return { date, daysLeft: Math.round((Date.parse(date) - Date.parse(today)) / DAY_MS) };
}

export function daysLeftText(n: number): string {
  return n === 0 ? "Due today" : n === 1 ? "1 day left" : `${n} days left`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "2027-01-12" → "12 Jan". */
export function shortDate(date: string): string {
  const [, m, d] = date.split("-").map(Number);
  return `${d} ${MONTHS[m - 1]}`;
}

/** The persona's cards and home loan EMI with their next due dates, soonest first. */
export function dueItems(persona: Persona, now: Date): DueItem[] {
  const items: DueItem[] = [
    ...persona.cards.map((c) => ({ id: c.id, kind: "card" as const, name: c.name, ...nextDueDate(c.dueDay, now) })),
    {
      id: `${persona.id.toLowerCase()}-emi`,
      kind: "emi" as const,
      name: `Home loan EMI · ${persona.loan.lender}`,
      ...nextDueDate(persona.loan.emiDueDay, now),
    },
  ];
  return items.sort((a, b) => a.daysLeft - b.daysLeft);
}
