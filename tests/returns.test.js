import { describe, expect, it } from 'vitest';
import {
  buildNotificationBody, buildReportCsv, buildSummaryText, createDefaultTerminals, getReportPath,
} from '../src/utils/returns.js';

const sg = (time) => new Date(`2026-12-${time}:00+08:00`);
const terminal = (selectedTerminal, values = {}) => ({
  selectedTerminal, bca1: null, bca2: null, bca3: null, rgcBags: null, rgcFlights: 0, people: null, muslimCountries: '', ...values,
});
const filled = [
  terminal('T4', { bca1: 48, bca2: 36, bca3: 36, rgcBags: 35, rgcFlights: 1, people: 9, muslimCountries: 'Malaysia, Indonesia' }),
  terminal('T2', { bca1: 40, bca2: 24, people: 5, muslimCountries: 'Brunei\nTurkey' }),
  terminal('T3', { bca1: 52, bca2: 36, rgcBags: 12, rgcFlights: 1, people: 7 }),
];

describe('formats people rely on', () => {
  it('copies the summary as one line', () => {
    expect(buildSummaryText(filled)).toBe('9 flights, 319 baggage, 21 people');
    expect(buildSummaryText(createDefaultTerminals())).toBe('0 flights, 0 baggage, 0 people');
  });

  it('lists each terminal in the notification', () => {
    expect(buildNotificationBody(filled)).toBe(
      'T4: 4 flights, 155 bags, 9 people\nT2: 2 flights, 64 bags, 5 people\nT3: 3 flights, 100 bags, 7 people');
    expect(buildNotificationBody(createDefaultTerminals())).toBe('No data entered to summarize.');
  });

  it('writes the report file', () => {
    const headers = 'Total flights,bca bags,bca passengers,rgc bags,people,muslim countries';
    expect(buildReportCsv(filled)).toBe([
      'Terminal: T4', headers, '4,120,0,35,9,"Malaysia; Indonesia"', '',
      'Terminal: T2', headers, '2,64,0,0,5,"Brunei, Turkey"', '',
      'Terminal: T3', headers, '3,88,0,12,7,""',
    ].join('\n'));
  });

  it('leaves out terminals with nothing entered', () => {
    expect(buildReportCsv([terminal('T4'), terminal('T1', { people: 2 }), terminal('T3')]))
      .toMatch(/^Terminal: T1\n.*\n0,0,0,0,2,""$/);
    expect(buildReportCsv(createDefaultTerminals())).toBe('');
  });

  it('names the report by UTC date', () => {
    expect(getReportPath(sg('25T07:59'))).toBe('returns/report-2026-12-24.csv');
    expect(getReportPath(sg('25T08:00'))).toBe('returns/report-2026-12-25.csv');
    expect(getReportPath(sg('25T23:59'))).toBe('returns/report-2026-12-25.csv');
  });

  it('starts each shift with its usual terminals', () => {
    const names = (time) => createDefaultTerminals(sg(time)).map((t) => t.selectedTerminal).join();
    expect(names('25T10:00')).toBe('T4,T1,T3');
    expect(names('25T21:59')).toBe('T4,T1,T3');
    expect(names('25T22:00')).toBe('T4,T2,T3');
    expect(names('25T09:59')).toBe('T4,T2,T3');
  });
});
