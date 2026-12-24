// The Returns form's rules and text formats, in one place.
// People and other tools rely on these exact formats: tests/returns.test.js
// fails if any of them changes.

export const TERMINAL_OPTIONS = ['T1', 'T2', 'T3', 'T4'];

export const SHIFT_HOURS = { 1: '10:00–21:59', 2: '22:00–09:59' };

/** Shift 1 runs 10:00 to 21:59, Shift 2 runs 22:00 to 09:59. */
export function getShift(date) {
  const hour = date.getHours();
  return hour >= 10 && hour < 22 ? 1 : 2;
}

export function getShiftStart(date) {
  const start = new Date(date);
  start.setHours(getShift(date) === 1 ? 10 : 22, 0, 0, 0);
  if (start > date) start.setDate(start.getDate() - 1);
  return start;
}

export function createDefaultTerminals(date = new Date()) {
  const terminals = getShift(date) === 1 ? ['T4', 'T1', 'T3'] : ['T4', 'T2', 'T3'];
  return terminals.map((selectedTerminal) => ({
    selectedTerminal, bca1: null, bca2: null, bca3: null, rgcBags: null, rgcFlights: 0, people: null, muslimCountries: '',
  }));
}

export function getTerminalTotals(terminal) {
  const bcaBags = [terminal.bca1, terminal.bca2, terminal.bca3];
  const totalBca = bcaBags.reduce((sum, bags) => sum + (bags || 0), 0);
  // Each BCA field with bags in it counts as one flight.
  const bcaFlights = bcaBags.filter((bags) => bags > 0).length;
  return {
    totalBca,
    totalBags: totalBca + (terminal.rgcBags || 0),
    totalFlights: bcaFlights + (terminal.rgcFlights || 0),
  };
}

export function getGlobalTotals(terminals) {
  return terminals.reduce((sum, terminal) => {
    const totals = getTerminalTotals(terminal);
    return {
      totalFlights: sum.totalFlights + totals.totalFlights,
      allTotalBags: sum.allTotalBags + totals.totalBags,
      allPeople: sum.allPeople + (terminal.people || 0),
    };
  }, { totalFlights: 0, allTotalBags: 0, allPeople: 0 });
}

const hasEntries = (terminal) => {
  const { totalFlights, totalBags } = getTerminalTotals(terminal);
  return totalFlights > 0 || totalBags > 0 || (terminal.people || 0) > 0;
};

/** The report file. Terminals with nothing entered are left out. */
export function buildReportCsv(terminals) {
  const headers = 'Total flights,bca bags,bca passengers,rgc bags,people,muslim countries';
  return terminals.filter(hasEntries).map((terminal) => {
    const totals = getTerminalTotals(terminal);
    const countries = `"${(terminal.muslimCountries || '').replace(/,/g, ';').replace(/\n/g, ', ')}"`;
    const row = [totals.totalFlights, totals.totalBca, 0, terminal.rgcBags || 0, terminal.people || 0, countries].join(',');
    return `Terminal: ${terminal.selectedTerminal}\n${headers}\n${row}`;
  }).join('\n\n');
}

/** One report per UTC date, so 00:00 to 07:59 in Singapore belongs to the previous day's file. */
export function getReportPath(date = new Date()) {
  return `returns/report-${date.toISOString().split('T')[0]}.csv`;
}

export function buildSummaryText(terminals) {
  const { totalFlights, allTotalBags, allPeople } = getGlobalTotals(terminals);
  return `${totalFlights} flights, ${allTotalBags} baggage, ${allPeople} people`;
}

export function buildNotificationBody(terminals) {
  const lines = terminals.filter(hasEntries).map((terminal) => {
    const totals = getTerminalTotals(terminal);
    return `${terminal.selectedTerminal}: ${totals.totalFlights} flights, ${totals.totalBags} bags, ${terminal.people || 0} people`;
  });
  return lines.join('\n') || 'No data entered to summarize.';
}
