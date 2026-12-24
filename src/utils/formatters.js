// src/utils/formatters.js

/**
 * Formats a Date object, a Firestore Timestamp, or a string into a readable locale string.
 * @param {Date | object | string} ts - The timestamp to format.
 * @returns {string} - The formatted date string or 'N/A'.
 */
export function formatTimestamp(ts) {
  if (!ts) return 'N/A';

  if (ts.toDate && typeof ts.toDate === 'function') {
    return ts.toDate().toLocaleString('en-CA', {
        year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: false,
    }).replace(',', '');
  }

  const date = new Date(ts);
  if (isNaN(date.getTime())) {
    return 'Invalid Date';
  }
  
  return date.toLocaleString('en-CA', {
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', hour12: false,
  }).replace(',', '');
}

/**
 * Formats a size in bytes into a readable string (KB, MB, GB).
 * @param {number} bytes - The size in bytes.
 * @returns {string} - The formatted size string.
 */
export function formatFileSize(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return `${parseFloat((bytes / Math.pow(k, i)).toFixed(2))} ${sizes[i]}`;
}

/**
 * A "/" in a stored file's name would create a folder, and files inside folders
 * are never listed, so the upload would seem to disappear.
 */
export function cleanFileName(name) {
  return name.trim().replace(/\//g, '-');
}

/** The words of a note without its formatting. Nothing in the note is run or loaded. */
export function htmlToText(html) {
  const spaced = html.replace(/<\/(p|h[1-6]|li|blockquote|pre)>|<br\s*\/?>/gi, ' $&');
  const { body } = new DOMParser().parseFromString(spaced, 'text/html');
  return body.textContent.replace(/\s+/g, ' ').trim();
}

/**
 * Fetches a file and saves it under the given name.
 * @returns {Promise<boolean>} - Whether the download worked.
 */
export async function forceFileDownload(url, fileName) {
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Network response was not ok: ${response.statusText}`);

    const blobUrl = window.URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = blobUrl;
    link.setAttribute('download', fileName);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(blobUrl);
    return true;
  } catch (error) {
    console.error('Download failed:', error);
    return false;
  }
}

/**
 * Fetches an image and copies it to the clipboard as a PNG.
 * @returns {Promise<{ ok: boolean, message: string }>} - The outcome, worded for the user.
 */
export async function copyImageToClipboard(url) {
  if (!navigator.clipboard?.write) {
    return { ok: false, message: 'Your browser does not support copying images.' };
  }

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Failed to fetch image for copying.');
    let blob = await response.blob();

    // Clipboards only reliably accept PNG. If converting fails, try the original.
    try {
      const imageBitmap = await createImageBitmap(blob);
      const canvas = document.createElement('canvas');
      canvas.width = imageBitmap.width;
      canvas.height = imageBitmap.height;
      canvas.getContext('2d').drawImage(imageBitmap, 0, 0);
      const pngBlob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (!pngBlob) throw new Error('Canvas to PNG Blob conversion failed.');
      blob = pngBlob;
    } catch (conversionError) {
      console.warn('Could not convert to PNG. Copying the original type instead.', conversionError);
    }

    await navigator.clipboard.write([new ClipboardItem({ [blob.type]: blob })]);
    return { ok: true, message: 'Image copied to clipboard!' };
  } catch (error) {
    console.error('Failed to copy image to clipboard:', error);
    return {
      ok: false,
      message: error.name === 'NotAllowedError'
        ? 'Copy failed. Click on the page first, then try again.'
        : 'Could not copy image. Try Download instead.',
    };
  }
}
