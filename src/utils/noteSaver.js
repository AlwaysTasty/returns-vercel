/**
 * Saves notes shortly after typing stops, with a separate timer for each note
 * so that editing one never drops the changes in another.
 *
 * `drafts` holds text that has not been saved yet. A draft stays there until
 * its save succeeds, so a failed save never loses what was typed.
 *
 * @param {(id: string, content: string) => Promise<void>} save
 * @param {{ delay?: number, drafts?: Map, onStatus?: (id: string, status: 'saving'|'saved'|'error') => void }} options
 */
export function createNoteSaver(save, { delay = 1000, drafts = new Map(), onStatus = () => {} } = {}) {
  const timers = new Map();

  const flush = async (id) => {
    clearTimeout(timers.get(id));
    timers.delete(id);
    if (!drafts.has(id)) return;

    const content = drafts.get(id);
    // Typing may continue during the save. Then a newer save is already on its way.
    const isLatest = () => !timers.has(id) && drafts.get(id) === content;
    onStatus(id, 'saving');
    try {
      await save(id, content);
      if (!isLatest()) return;
      drafts.delete(id);
      onStatus(id, 'saved');
    } catch (error) {
      console.error('Could not save note:', error);
      if (isLatest()) onStatus(id, 'error');
    }
  };

  return {
    edit(id, content) {
      drafts.set(id, content);
      onStatus(id, 'saving');
      clearTimeout(timers.get(id));
      timers.set(id, setTimeout(() => flush(id), delay));
    },
    flush,
    /** Saves anything still waiting, for example when leaving the page. */
    flushAll: () => Promise.all([...timers.keys()].map(flush)),
  };
}
