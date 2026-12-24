// The Download page shows images from today and yesterday. Their names start
// with the time they were taken, so older ones can be skipped without asking
// the server about each of them.

/** Today or yesterday, by UTC date (the day changes at 08:00 in Singapore). */
export function isRecent(date, now = new Date()) {
  const dayOf = (value) => value.toISOString().split('T')[0];
  return [dayOf(now), dayOf(new Date(now.getTime() - 24 * 60 * 60 * 1000))].includes(dayOf(date));
}

/** False only when the name itself proves that the image is not recent. */
export function mayBeRecent(name, now = new Date()) {
  const [, uploaded, fromTelegram] = name.match(/^(\d{13})_|^telegram_(\d{13})\.jpg$/) ?? [];
  const time = uploaded ?? fromTelegram;
  return !time || isRecent(new Date(Number(time)), now);
}
