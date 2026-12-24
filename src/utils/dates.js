// Calendar dates in the user's own time zone. Date.toISOString() must not be
// used for these: it gives the UTC date, which is yesterday until 08:00 in Singapore.

/** "YYYY-MM-DD" for the date on the user's calendar. */
export function toDateValue(date) {
  const pad = (number) => String(number).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromDateValue(value, hour = 0, minute = 0) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, hour, minute);
}

export function startOfDay(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}
