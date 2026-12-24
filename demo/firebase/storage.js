// Demo stand-in for firebase/storage, holding made-up files in memory.
// Everything resets when the page is reloaded.
import { demo, wait } from './state.js';

const HOUR = 3600e3;
const now = Date.now();
const files = new Map();
const put = (path, body, type, created, customMetadata = {}) =>
  files.set(path, { blob: new Blob([body], { type }), type, created, customMetadata });

const picture = (title, color) => `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600">
<rect width="960" height="600" fill="${color}"/><rect x="60" y="60" width="840" height="480" fill="#fff"/>
<text x="100" y="150" font-family="Arial" font-size="44" fill="#222">${title}</text>
<g fill="#bbb"><rect x="100" y="200" width="620" height="18"/><rect x="100" y="250" width="700" height="18"/><rect x="100" y="300" width="540" height="18"/></g></svg>`;

const addImage = (hoursAgo, name, uploader, remarks, color) => {
  const taken = now - hoursAgo * HOUR;
  const path = name === 'telegram' ? `images/telegram_${taken}.jpg` : `images/${taken}_${name}`;
  put(path, picture(`Sample ${files.size + 1}`, color), 'image/svg+xml', taken, {
    uploaderEmail: `${uploader}@example.com`,
    uploadTimestamp: new Date(taken).toISOString(),
    remarks,
  });
};
addImage(1, 'IMG_4471.jpg', 'charlie.tan', 'T4 counter 7', '#cfd8dc');
addImage(4, 'IMG_4470.jpg', 'dana.lim', '', '#d7ccc8');
addImage(9, 'telegram', 'charlie.tan', 'Second page', '#c8e6c9');
addImage(12, 'scan morning shift terminal 3 page 2 of 4 signed copy.jpg', 'dana.lim', '', '#ffe0b2');
addImage(80, 'IMG_4388.jpg', 'dana.lim', 'Older', '#d1c4e9');
addImage(130, 'IMG_4102.jpg', 'sam.ong', '', '#b3e5fc');

put(`files/${now - 3 * HOUR}_Roster week 52 final version with amendments.pdf`, '%PDF-1.4', 'application/pdf', now - 3 * HOUR);
put(`files/${now - 28 * HOUR}_notes.txt`, 'Belt 3 out of service until 0600.\nUse belt 5.', 'text/plain', now - 28 * HOUR);
put(`files/${now - 50 * HOUR}_counts.xlsx`, 'demo', 'application/vnd.ms-excel', now - 50 * HOUR);

const headers = 'Total flights,bca bags,bca passengers,rgc bags,people,muslim countries';
put(`returns/report-${new Date(now).toISOString().split('T')[0]}.csv`, [
  'Terminal: T4', headers, '4,120,0,35,9,"Malaysia; Indonesia"', '',
  'Terminal: T2', headers, '2,64,0,0,5,"Brunei, Turkey"', '',
  'Terminal: T3', headers, '3,88,0,12,7,""',
].join('\n'), 'text/csv', now - 5 * 60e3);

const fail = (flag) => { if (demo[flag]) throw new Error('Demo: storage refused'); };

export const getStorage = () => ({});
export const ref = (_storage, path = '') => {
  const fullPath = path.replace(/\/$/, '');
  return { fullPath, name: fullPath.split('/').pop() };
};
export const uploadBytes = async (target, blob, metadata = {}) => {
  await wait(300);
  demo.log.push(['upload', target.fullPath, blob.type, metadata]);
  if (demo.failUploads === true || (demo.failUploads && target.fullPath.includes(demo.failUploads))) {
    throw new Error('Demo: upload refused');
  }
  files.set(target.fullPath, { blob, type: blob.type, created: Date.now(), customMetadata: metadata.customMetadata || {} });
};
export const uploadString = async (target, text, _format, metadata = {}) => {
  await wait(300);
  demo.log.push(['uploadString', target.fullPath, text]);
  fail('failUploads');
  put(target.fullPath, text, metadata.contentType, Date.now());
};
export const listAll = async (target) => {
  demo.log.push(['list', target.fullPath]);
  await wait(100);
  fail('failLoads');
  const prefix = `${target.fullPath}/`;
  // Like the real service, only direct children are listed; deeper paths are folders.
  const items = [...files.keys()].sort()
    .filter((path) => path.startsWith(prefix) && !path.slice(prefix.length).includes('/'))
    .map((path) => ref(null, path));
  return { items, prefixes: [] };
};
export const getDownloadURL = async (target) => {
  demo.log.push(['url', target.fullPath]);
  return URL.createObjectURL(files.get(target.fullPath).blob);
};
export const getMetadata = async (target) => {
  demo.log.push(['metadata', target.fullPath]);
  const file = files.get(target.fullPath);
  return {
    size: file.blob.size,
    contentType: file.type,
    timeCreated: new Date(file.created).toISOString(),
    customMetadata: file.customMetadata,
  };
};
export const deleteObject = async (target) => {
  demo.log.push(['delete', target.fullPath]);
  files.delete(target.fullPath);
};

demo.files = files;
demo.putFile = put;
