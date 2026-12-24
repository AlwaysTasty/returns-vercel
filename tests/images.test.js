import { describe, expect, it } from 'vitest';
import { isRecent, mayBeRecent } from '../src/utils/images.js';
import { mayBeCurrentReport, pickLatestReport } from '../src/utils/reports.js';

const HOUR = 60 * 60 * 1000;
const start = new Date('2026-12-25T00:00:00+08:00').getTime();
const everyHour = Array.from({ length: 48 }, (_, i) => new Date(start + i * HOUR + 17 * 60 * 1000));

describe('skipping old images by name', () => {
  it('keeps exactly the images the full check would show, at every hour', () => {
    for (const now of everyHour) {
      for (let age = -30; age < 80; age++) {
        const taken = new Date(now.getTime() - age * HOUR);
        const shown = isRecent(taken, now);
        expect(mayBeRecent(`${taken.getTime()}_IMG_1.jpg`, now)).toBe(shown);
        expect(mayBeRecent(`telegram_${taken.getTime()}.jpg`, now)).toBe(shown);
      }
    }
  });

  it('still checks anything whose name it does not recognise', () => {
    for (const name of ['photo.jpg', '1234_photo.jpg', 'telegram_photo.jpg', '17981430213510_x.jpg']) {
      expect(mayBeRecent(name)).toBe(true);
    }
  });
});

describe('skipping old reports by name', () => {
  it('never skips a report that would be shown, at every hour', () => {
    for (const now of everyHour) {
      for (let age = 0; age < 80; age++) {
        const created = new Date(now.getTime() - age * HOUR);
        const file = { name: `report-${created.toISOString().split('T')[0]}.csv`, created };
        if (pickLatestReport([file], now)) expect(mayBeCurrentReport(file.name, now)).toBe(true);
      }
    }
  });

  it('skips old reports and still checks unknown names', () => {
    const now = new Date('2026-12-25T09:00:00+08:00');
    expect(mayBeCurrentReport('report-2026-12-20.csv', now)).toBe(false);
    expect(mayBeCurrentReport('something else.csv', now)).toBe(true);
  });
});
