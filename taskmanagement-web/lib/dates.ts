// <input type="datetime-local"> gives text like "2026-12-20T17:30" with NO time zone.
// It means "17:30 on the user's own clock". new Date(...) reads it as local time,
// and toISOString() converts it to UTC ("2026-12-20T09:30:00.000Z").
export function localInputToUtcIso(value: string): string {
  return new Date(value).toISOString();
}

// The reverse: a UTC timestamp from the API -> the local text a datetime-local input expects.
export function utcIsoToLocalInput(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}`
  );
}

export function isValidLocalInput(value: string): boolean {
  return !Number.isNaN(new Date(value).getTime());
}

export function isInThePast(value: string): boolean {
  return new Date(value).getTime() < Date.now();
}