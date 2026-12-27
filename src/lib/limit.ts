/** A few stories per visitor and hour. Kept in memory per server instance: enough to stop a loop from eating the free allowance. */
const PER_HOUR = 8;
const HOUR = 3_600_000;
const seen = new Map<string, number[]>();

export function allow(request: Request): boolean {
  const who = request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "?";
  const now = Date.now();
  if (seen.size > 5000) seen.clear();
  const recent = (seen.get(who) ?? []).filter((t) => now - t < HOUR);
  if (recent.length >= PER_HOUR) return false;
  seen.set(who, [...recent, now]);
  return true;
}
