import { describe, expect, it } from 'vitest';
import { cleanFileName, formatFileSize, formatTimestamp } from '../src/utils/formatters.js';

describe('dates and sizes on screen', () => {
  it('shows dates as YYYY-MM-DD HH:mm', () => {
    const date = new Date('2026-12-25T04:45:00+08:00');
    expect(formatTimestamp(date)).toBe('2026-12-25 04:45');
    expect(formatTimestamp({ toDate: () => date })).toBe('2026-12-25 04:45');
    expect(formatTimestamp(new Date('2026-12-25T00:05:00+08:00'))).toBe('2026-12-25 00:05');
    expect(formatTimestamp(null)).toBe('N/A');
    expect(formatTimestamp('nonsense')).toBe('Invalid Date');
  });

  it('shows sizes in the nearest unit', () => {
    expect([0, 45, 1536, 5242880].map(formatFileSize)).toEqual(['0 B', '45 B', '1.5 KB', '5 MB']);
  });

  it('keeps "/" out of stored file names', () => {
    expect(cleanFileName(' T4/T1 form ')).toBe('T4-T1 form');
    expect(cleanFileName('IMG_4471')).toBe('IMG_4471');
  });
});
