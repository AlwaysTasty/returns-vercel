import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createNoteSaver } from '../src/utils/noteSaver.js';

describe('saving notes', () => {
  let saved; let statuses; let drafts; let fail; let saver;
  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    saved = []; statuses = {}; drafts = new Map(); fail = false;
    saver = createNoteSaver(async (id, content) => {
      await new Promise((resolve) => setTimeout(resolve, 400));
      if (fail) throw new Error('refused');
      saved.push([id, content]);
    }, { drafts, onStatus: (id, status) => { statuses[id] = status; } });
  });
  afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

  it('keeps both notes when two are edited within a second', async () => {
    saver.edit('a', 'first');
    await vi.advanceTimersByTimeAsync(300);
    saver.edit('b', 'second');
    await vi.advanceTimersByTimeAsync(2000);
    expect(saved).toEqual([['a', 'first'], ['b', 'second']]);
    expect(statuses).toEqual({ a: 'saved', b: 'saved' });
    expect(drafts.size).toBe(0);
  });

  it('waits until typing stops', async () => {
    for (const text of ['h', 'he', 'hel']) { saver.edit('a', text); await vi.advanceTimersByTimeAsync(500); }
    expect(saved).toEqual([]);
    await vi.advanceTimersByTimeAsync(2000);
    expect(saved).toEqual([['a', 'hel']]);
  });

  it('keeps the text and says so when a save fails, then can retry', async () => {
    fail = true;
    saver.edit('a', 'important');
    await vi.advanceTimersByTimeAsync(2000);
    expect(statuses.a).toBe('error');
    expect(drafts.get('a')).toBe('important');
    fail = false;
    saver.flush('a');
    await vi.advanceTimersByTimeAsync(500);
    expect(saved).toEqual([['a', 'important']]);
    expect(statuses.a).toBe('saved');
  });

  it('does not report "saved" while newer typing is waiting', async () => {
    saver.edit('a', 'one');
    await vi.advanceTimersByTimeAsync(1100);
    saver.edit('a', 'one two');
    await vi.advanceTimersByTimeAsync(500);
    expect(statuses.a).toBe('saving');
    expect(drafts.get('a')).toBe('one two');
    await vi.advanceTimersByTimeAsync(2000);
    expect(saved.at(-1)).toEqual(['a', 'one two']);
    expect(statuses.a).toBe('saved');
  });

  it('saves what is waiting when the page is left', async () => {
    saver.edit('a', 'quick');
    saver.flushAll();
    await vi.advanceTimersByTimeAsync(400);
    expect(saved).toEqual([['a', 'quick']]);
  });
});
