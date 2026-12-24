import { describe, expect, it } from 'vitest';
import { parseReport, pickLatestReport } from '../src/utils/reports.js';
import { buildReportCsv } from '../src/utils/returns.js';

const sg = (time) => new Date(`2026-12-${time}:00+08:00`);
const file = (name, time) => ({ name, created: sg(time) });
const pick = (files, now) => pickLatestReport(files, sg(now))?.name;

describe('which report is shown', () => {
  it('is the newest one uploaded today', () => {
    expect(pick([file('older', '25T07:00'), file('newer', '25T09:00')], '25T09:05')).toBe('newer');
    expect(pick([file('newer', '25T09:00'), file('older', '25T07:00')], '25T09:05')).toBe('newer');
  });

  it('stays past midnight until Shift 2 ends', () => {
    const files = [file('late', '24T23:30')];
    expect(pick(files, '24T23:45')).toBe('late');
    expect(pick(files, '25T00:30')).toBe('late');
    expect(pick(files, '25T09:59')).toBe('late');
    expect(pick(files, '25T10:00')).toBeUndefined();
  });

  it('never hides a report that was uploaded today', () => {
    const files = [file('early', '25T00:10')];
    for (const now of ['25T00:20', '25T09:59', '25T10:00', '25T21:59', '25T22:00', '25T23:59']) {
      expect(pick(files, now)).toBe('early');
    }
  });

  it('does not change the files it is given', () => {
    const files = [file('a', '25T07:00')];
    pick(files, '25T09:00');
    expect(files[0].created).toEqual(sg('25T07:00'));
  });
});

describe('the report preview', () => {
  it('names the terminal on every row and shows the headers once', () => {
    const terminal = (selectedTerminal, values) => ({ selectedTerminal, rgcFlights: 0, ...values });
    const csv = buildReportCsv([
      terminal('T4', { bca1: 120, rgcBags: 35, people: 9, muslimCountries: 'Malaysia, Indonesia' }),
      terminal('T2', { bca1: 64, people: 5, muslimCountries: 'Brunei\nTurkey' }),
    ]);
    expect(parseReport(csv)).toEqual({
      headers: ['Terminal', 'Total flights', 'bca bags', 'bca passengers', 'rgc bags', 'people', 'muslim countries'],
      rows: [
        ['T4', '1', '120', '0', '35', '9', 'Malaysia; Indonesia'],
        ['T2', '1', '64', '0', '0', '5', 'Brunei, Turkey'],
      ],
    });
  });

  it('copes with an empty file', () => {
    expect(parseReport('')).toEqual({ headers: [], rows: [] });
  });
});
