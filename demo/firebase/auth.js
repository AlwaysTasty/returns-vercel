// Demo stand-in for firebase/auth. Any email works; the password "wrong" is
// refused and "offline" behaves like a lost connection.
import { demo, wait } from './state.js';

const SIGNED_OUT = 'demo:signedOut';
const demoUser = () => ({ uid: 'demo-user', email: 'charlie.tan@example.com' });
let currentUser = localStorage.getItem(SIGNED_OUT) ? null : demoUser();
const listeners = new Set();
const notify = () => listeners.forEach((listener) => listener(currentUser));
const failure = (code) => Object.assign(new Error(code), { code });

export const getAuth = () => ({});

export const onAuthStateChanged = (_auth, callback) => {
  listeners.add(callback);
  setTimeout(() => listeners.has(callback) && callback(currentUser), 0);
  return () => listeners.delete(callback);
};

export const signInWithEmailAndPassword = async (_auth, email, password) => {
  await wait(600);
  if (password === 'wrong') throw failure('auth/invalid-credential');
  if (password === 'offline') throw failure('auth/network-request-failed');
  localStorage.removeItem(SIGNED_OUT);
  currentUser = { ...demoUser(), email };
  notify();
};

export const signOut = async () => {
  localStorage.setItem(SIGNED_OUT, '1');
  currentUser = null;
  notify();
};

export const updatePassword = async () => { await wait(300); demo.log.push(['updatePassword']); };
export const deleteUser = async () => { await wait(300); demo.log.push(['deleteUser']); };
export const createUserWithEmailAndPassword = async () => {};
