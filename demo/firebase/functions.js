// Demo stand-in for firebase/functions.
import { demo, wait } from './state.js';

export const getFunctions = () => ({});
export const httpsCallable = (_functions, name) => async (data) => {
  await wait(300);
  demo.log.push(['call', name, data]);
  if (demo.failCalls) throw new Error('Demo: call refused');
  return { data: { success: true } };
};
