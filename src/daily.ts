export function dailyDateAt(now = new Date()): string {
  const utcPlusEight = new Date(now.getTime() + 8 * 60 * 60 * 1000);
  return utcPlusEight.toISOString().slice(0, 10);
}
