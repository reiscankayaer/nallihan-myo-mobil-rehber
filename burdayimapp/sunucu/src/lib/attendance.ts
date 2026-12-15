/** Devamsızlık, ders saati üzerinden hesaplanır (3 saatlik ders = 3 saat). Sadece bitmiş oturumlar sayılır. */

export type RecordStatus = "present" | "flagged" | "rejected" | "excused" | "manual";

/** "flagged" kayıtlar hoca karar verene kadar devamsızlık sayılmaz (beklemede). */
export function isAttended(status: RecordStatus | undefined) {
  return status !== undefined && status !== "rejected";
}

export type Risk = "ok" | "warning" | "failed";

export function summarize(
  sessions: { id: string; hours: number }[],
  statusOf: (sessionId: string) => RecordStatus | undefined,
  totalHours: number,
  limitPct: number,
) {
  let heldHours = 0;
  let absentHours = 0;
  let pending = 0;
  for (const s of sessions) {
    heldHours += s.hours;
    const st = statusOf(s.id);
    if (!isAttended(st)) absentHours += s.hours;
    if (st === "flagged") pending++;
  }
  const limitHours = Math.floor((totalHours * limitPct) / 100);
  const risk: Risk = absentHours > limitHours ? "failed" : absentHours >= Math.ceil(limitHours * 0.75) ? "warning" : "ok";
  return { heldHours, absentHours, limitHours, pending, risk };
}
