// Finding and reading the uploaded returns reports.
import { startOfDay } from './dates.js';
import { getShiftStart } from './returns.js';

// Today, and during Shift 2 also since the shift began.
const getWindowStart = (now) => new Date(Math.min(startOfDay(now), getShiftStart(now)));

/** False only when the date in the name proves that the report is too old to be shown. */
export function mayBeCurrentReport(name, now = new Date()) {
  const [, date] = name.match(/^report-(\d{4}-\d{2}-\d{2})\.csv$/) ?? [];
  return !date || date >= getWindowStart(now).toISOString().split('T')[0];
}

/**
 * The newest report uploaded today. During Shift 2 this also covers anything
 * uploaded since the shift began, so a report does not vanish at midnight.
 * @param {{ created: Date }[]} files
 */
export function pickLatestReport(files, now = new Date()) {
  const since = getWindowStart(now);
  return files
    .filter((file) => file.created >= since)
    .sort((a, b) => b.created - a.created)[0];
}

/**
 * Turns a report file into one table with the terminal on each row.
 * The last column is free text and may itself contain commas.
 */
export function parseReport(text) {
  let headers = [];
  let terminal = '';
  let expectHeaders = true;
  const rows = [];

  for (const line of text.split('\n').map((value) => value.trim())) {
    if (!line || line.startsWith('===')) continue;
    if (line.startsWith('Terminal:')) {
      terminal = line.slice('Terminal:'.length).trim();
      expectHeaders = true;
      continue;
    }
    const cells = line.split(',');
    if (expectHeaders) {
      headers = cells;
      expectHeaders = false;
      continue;
    }
    const lastIndex = headers.length - 1;
    const values = [...cells.slice(0, lastIndex), cells.slice(lastIndex).join(',')];
    rows.push([terminal, ...values.map((value) => value.replace(/"/g, ''))]);
  }

  return { headers: headers.length ? ['Terminal', ...headers] : [], rows };
}
