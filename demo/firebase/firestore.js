// Demo stand-in for firebase/firestore, holding made-up notes in memory.
// Like the real SDK, local listeners hear about a write straight away and the
// write's promise settles later. A refused write is rolled back.
import { demo, wait } from './state.js';

class Timestamp {
  constructor(ms) { this.ms = ms; }
  toDate() { return new Date(this.ms); }
  toMillis() { return this.ms; }
}

const HOUR = 3600e3;
const now = Date.now();
const collections = { notes: new Map(), pending_users: new Map() };

const addNote = (id, hoursAgo, content, isDeleted = false) => collections.notes.set(id, {
  content,
  createdAt: new Timestamp(now - (hoursAgo + 24) * HOUR),
  createdBy: 'dana.lim@example.com',
  lastEditedAt: new Timestamp(now - hoursAgo * HOUR),
  lastEditedBy: 'dana.lim@example.com',
  isDeleted,
  deletedAt: isDeleted ? new Timestamp(now - hoursAgo * HOUR) : null,
});
addNote('handover', 1, '<h2>Handover</h2><p>T4 belt 3 is down until 0600. Use belt 5.</p>');
addNote('contacts', 5, '<h2>Contacts</h2><p>Duty desk: ext 2210</p><ul><li><p>T1 counter</p></li><li><p>T3 counter</p></li></ul>');
addNote('reminders', 30, '<h2>RGC reminders</h2><p>Count bags before the last flight closes.</p>');
addNote('roster', 70, '<h2>Old roster</h2><p>Week 50 roster, superseded.</p>', true);

const subscriptions = new Set();
const resolveValue = (value) => (value?.serverTimestamp ? new Timestamp(Date.now()) : value);
const merge = (target, changes) => ({
  ...target,
  ...Object.fromEntries(Object.entries(changes).map(([key, value]) => [key, resolveValue(value)])),
});

const runQuery = ({ name, clauses }) => {
  let docs = [...collections[name].entries()].map(([id, data]) => ({ id, data: () => ({ ...data }) }));
  for (const clause of clauses) {
    if (clause.where) {
      const [field, , expected] = clause.where;
      docs = docs.filter((doc) => doc.data()[field] === expected);
    }
    if (clause.orderBy) {
      const [field, direction] = clause.orderBy;
      const sign = direction === 'desc' ? -1 : 1;
      docs.sort((a, b) => sign * ((a.data()[field]?.ms ?? 0) - (b.data()[field]?.ms ?? 0)));
    }
  }
  return { docs, size: docs.length, empty: docs.length === 0 };
};
const publish = () => subscriptions.forEach(({ query: q, next }) => next(runQuery(q)));

export const getFirestore = () => ({});
export const collection = (_db, name) => ({ name, clauses: [] });
export const query = (source, ...clauses) => ({ name: source.name, clauses });
export const where = (...args) => ({ where: args });
export const orderBy = (...args) => ({ orderBy: args });
export const serverTimestamp = () => ({ serverTimestamp: true });
export const doc = (_db, name, id) => ({ name, id });

export const onSnapshot = (q, next, onError) => {
  const subscription = { query: q, next };
  subscriptions.add(subscription);
  setTimeout(() => {
    if (!subscriptions.has(subscription)) return;
    if (demo.failLoads) onError?.(new Error('Demo: load refused'));
    else next(runQuery(q));
  }, 250);
  return () => subscriptions.delete(subscription);
};

export const addDoc = async (target, data) => {
  if (demo.failWrites) { await wait(300); throw new Error('Demo: write refused'); }
  const id = `demo-${Math.random().toString(36).slice(2, 8)}`;
  collections[target.name].set(id, merge({}, data));
  demo.log.push(['add', target.name, id]);
  publish();
  return { id };
};

export const updateDoc = async (ref, changes) => {
  const previous = collections[ref.name].get(ref.id);
  collections[ref.name].set(ref.id, merge(previous, changes));
  demo.log.push(['update', ref.id, changes]);
  publish();
  await wait(400);
  if (demo.failWrites) {
    collections[ref.name].set(ref.id, previous);
    publish();
    throw new Error('Demo: write refused');
  }
};

export const setDoc = async () => {};

// Lets a test act as a second person editing the same notes.
demo.editNoteAsSomeoneElse = (id, content) => {
  const previous = collections.notes.get(id);
  collections.notes.set(id, { ...previous, content, lastEditedAt: new Timestamp(Date.now()) });
  publish();
};
demo.notes = () => Object.fromEntries(collections.notes);
