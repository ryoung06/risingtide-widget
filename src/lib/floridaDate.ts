// Today's date in Naples (America/New_York) as YYYY-MM-DD. new Date().toISOString() is UTC,
// which is already "tomorrow" after 7 or 8 PM Florida time.
export function floridaToday(d: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(d);
}
// A local calendar date as YYYY-MM-DD without the UTC shift of toISOString().
export function ymd(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
