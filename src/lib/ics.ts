// A one-event calendar file (RFC 5545) for a due date reminder (PRD F4, T-014).
// All-day event on the due date with a reminder at 09:00 the day before (COPY.md N-101).

export type IcsEvent = { uid: string; date: string; title: string; note: string };

const escape = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds a line to 75 octets: continuation lines start with one space (RFC 5545 3.1). */
function fold(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let size = 0;
  const limit = () => (out.length === 0 ? 75 : 74);
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > limit()) {
      out.push(out.length === 0 ? cur : ` ${cur}`);
      cur = "";
      size = 0;
    }
    cur += ch;
    size += n;
  }
  out.push(out.length === 0 ? cur : ` ${cur}`);
  return out;
}

const compact = (date: string) => date.replaceAll("-", "");

function nextDay(date: string): string {
  const t = new Date(`${date}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
}

export function buildIcs(ev: IcsEvent, now: Date): string {
  const stamp = now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//ScoreUp demo//Due date reminder//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${ev.uid}@scoreup.demo`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(ev.date)}`,
    `DTEND;VALUE=DATE:${compact(nextDay(ev.date))}`,
    `SUMMARY:${escape(ev.title)}`,
    `DESCRIPTION:${escape(ev.note)}`,
    "TRANSP:TRANSPARENT",
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${escape(ev.title)}`,
    "TRIGGER:-PT15H",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.flatMap(fold).join("\r\n") + "\r\n";
}

/** "Card A", "2027-01-12" → "scoreup-card-a-2027-01-12.ics". */
export function icsFileName(name: string, date: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return `scoreup-${slug}-${date}.ics`;
}
