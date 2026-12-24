import { describe, expect, it } from 'vitest';
import { fromDateValue, toDateValue } from '../src/utils/dates.js';

describe('dates chosen in the picker', () => {
  it('stay on the same day at every hour', () => {
    for (let hour = 0; hour < 24; hour++) {
      const date = new Date(2026, 11, 25, hour, 45);
      expect(toDateValue(date)).toBe('2026-12-25');
      expect(fromDateValue(toDateValue(date), hour, 45)).toEqual(date);
    }
  });
});
