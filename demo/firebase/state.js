// Shared switches for demo mode. Set them in the browser console to see how
// the site copes with failures, for example: demo.failUploads = true
export const demo = {
  failUploads: false,
  failWrites: false,
  failLoads: false,
  failCalls: false,
  log: [], // every read and write the page makes, in order
};
window.demo = demo;

export const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
