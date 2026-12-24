<template>
  <div>
    <section class="section">
      <div class="section-header">
        <h2>Today's COI</h2>
        <div class="section-actions">
          <button class="btn btn-secondary" :disabled="!images.length || isLoading.images" @click="downloadAllImages">Download All</button>
          <button class="btn btn-danger" :disabled="isLoading.images" @click="clearFolder('images')">Clear All</button>
        </div>
      </div>

      <div v-if="isLoading.images" class="state">Loading images...</div>
      <div v-else-if="loadFailed.images" class="state">Images could not be loaded. Check your connection, then open this page again.</div>
      <div v-else-if="!images.length" class="state">No images found from today or yesterday.</div>
      <div v-else class="image-grid">
        <article v-for="image in images" :key="image.path" class="image-display-card panel">
          <img :src="image.url" :alt="image.name" class="full-preview-img" />
          <div class="image-details">
            <div class="file-info">
              <strong class="file-name" :title="image.name">{{ image.name }}</strong>
              <span class="meta-item">By {{ image.uploaderEmail.split('@')[0] }} on {{ formatTimestamp(image.uploadTimestamp) }}</span>
              <p v-if="image.remarks" class="remarks-text">"{{ image.remarks }}"</p>
            </div>
            <div class="image-actions">
              <button class="btn btn-secondary btn-small" @click="handleCopyClick(image)">Copy</button>
              <button class="btn btn-primary btn-small" @click="triggerDownload(image)">Download</button>
            </div>
          </div>
        </article>
      </div>
    </section>

    <section class="section">
      <div class="section-header">
        <h2>Today's Returns</h2>
        <button class="btn btn-danger" :disabled="isLoading.returns" @click="clearFolder('returns')">Clear All</button>
      </div>

      <div v-if="isLoading.returns" class="state">Loading returns...</div>
      <div v-else-if="loadFailed.returns" class="state">The returns file could not be loaded. Check your connection, then open this page again.</div>
      <div v-else-if="!csvFile" class="state">No returns file found for today.</div>
      <div v-else>
        <h4>Preview: {{ csvFile.name }}</h4>
        <p class="meta-item">Uploaded {{ formatTimestamp(csvFile.created) }}</p>
        <div class="table-container" tabindex="0" role="region" aria-label="Returns preview">
          <table class="csv-preview-table">
            <thead>
              <tr><th v-for="(header, index) in report.headers" :key="index">{{ header }}</th></tr>
            </thead>
            <tbody>
              <tr v-for="(row, rowIndex) in report.rows" :key="rowIndex">
                <td v-for="(cell, cellIndex) in row" :key="cellIndex">{{ cell }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </section>

    <StatusMessage :message="statusMessage" :type="statusType" floating />
  </div>
</template>

<script setup>
import { ref, onMounted, reactive } from 'vue';
import { storage } from '../services/firebase';
import { listAll, getDownloadURL, getMetadata, deleteObject, ref as storageRef } from 'firebase/storage';
import { formatTimestamp, forceFileDownload, copyImageToClipboard } from '../utils/formatters.js';
import { parseReport, pickLatestReport } from '../utils/reports.js';
import { useStatus } from '../composables/useStatus';
import StatusMessage from '../components/StatusMessage.vue';

// --- Reactive State ---
const images = ref([]);
const csvFile = ref(null);
const report = ref({ headers: [], rows: [] });
const isLoading = reactive({ images: true, returns: true });
const loadFailed = reactive({ images: false, returns: false });
const { statusMessage, statusType, setStatus } = useStatus();

// --- Lifecycle Hook ---
onMounted(() => {
  fetchImages();
  fetchCsv();
});

const handleCopyClick = async (image) => {
  setStatus(`Copying ${image.name}...`, 'info', 0);
  const { ok, message } = await copyImageToClipboard(image.url);
  setStatus(message, ok ? 'success' : 'error');
};

const triggerDownload = async (image) => {
  setStatus(`Preparing to download ${image.name}...`, 'info', 2000);
  if (!await forceFileDownload(image.url, image.name)) setStatus(`Failed to download ${image.name}.`, 'error');
};

// --- Core Fetching Logic ---
const fetchImages = async () => {
  isLoading.images = true;
  loadFailed.images = false;
  images.value = [];
  const imageFolderRef = storageRef(storage, 'images');

  try {
    const res = await listAll(imageFolderRef);
    const filePromises = res.items.map(async (itemRef) => {
      const url = await getDownloadURL(itemRef);
      const metadata = await getMetadata(itemRef);
      
      const uploadTimestamp = metadata.customMetadata?.uploadTimestamp || metadata.timeCreated;
      
      return {
        name: itemRef.name,
        path: itemRef.fullPath,
        url,
        uploadTimestamp: new Date(uploadTimestamp),
        uploaderEmail: metadata.customMetadata?.uploaderEmail || 'N/A',
        remarks: metadata.customMetadata?.remarks || ''
      };
    });

    const allFiles = await Promise.all(filePromises);

    // Today and yesterday
    const now = new Date();
    const todayStr = now.toISOString().split('T')[0]; // "YYYY-MM-DD"
    const yesterday = new Date(now.getTime() - (24 * 60 * 60 * 1000));
    const yesterdayStr = yesterday.toISOString().split('T')[0];

    images.value = allFiles
      .filter(file => {
        const fileDateStr = file.uploadTimestamp.toISOString().split('T')[0];
        return fileDateStr === todayStr || fileDateStr === yesterdayStr;
      })
      .sort((a, b) => b.uploadTimestamp - a.uploadTimestamp);

  } catch (error) {
    console.error("Failed to load images:", error);
    loadFailed.images = true;
  } finally {
    isLoading.images = false;
  }
};

const fetchCsv = async () => {
  isLoading.returns = true;
  loadFailed.returns = false;
  const returnsFolderRef = storageRef(storage, 'returns');
  csvFile.value = null;
  report.value = { headers: [], rows: [] };

  try {
    const res = await listAll(returnsFolderRef);
    if (res.items.length === 0) return;

    const filePromises = res.items.map(async (itemRef) => {
      const metadata = await getMetadata(itemRef);
      return { ref: itemRef, name: itemRef.name, created: new Date(metadata.timeCreated) };
    });
    const allFiles = await Promise.all(filePromises);

    const latest = pickLatestReport(allFiles);
    if (!latest) return;

    const url = await getDownloadURL(latest.ref);
    const response = await fetch(url);
    if (!response.ok) throw new Error(`Report could not be read: ${response.status}`);
    report.value = parseReport(await response.text());
    csvFile.value = latest;

  } catch (error) {
    console.error("Failed to load CSV:", error);
    loadFailed.returns = true;
  } finally {
    isLoading.returns = false;
  }
};

const clearFolder = async (folderPath) => {
  if (folderPath === 'images') {
    if (!images.value.length) {
      setStatus('There are no images from today to delete.', 'info');
      return;
    }

    if (!confirm(`Are you sure you want to permanently delete the ${images.value.length} displayed image(s)? `)) return;

    setStatus(`Deleting ${images.value.length} image(s)...`, 'info');

    try {
      const deletePromises = images.value.map(image => {
        const imageRef = storageRef(storage, image.path); // Use the path stored on the image object
        return deleteObject(imageRef);
      });

      await Promise.all(deletePromises);
      
      setStatus(`Successfully deleted ${images.value.length} image(s).`, 'success');

    } catch (error) {
      console.error(`Failed to delete displayed images:`, error);
      setStatus(`Some images could not be deleted. Please try again.`, 'error');
    } finally {
      fetchImages();
    }

  } else if (folderPath === 'returns') {
    if (!confirm(`Are you sure you want to permanently delete ALL files in the "/${folderPath}" folder?`)) return;

    setStatus(`Clearing /${folderPath}...`, 'info');
    const folderRef = storageRef(storage, folderPath);

    try {
      const res = await listAll(folderRef);
      if (res.items.length === 0) {
        setStatus(`Folder /${folderPath} is already empty.`, 'success');
        return;
      }
      const deletePromises = res.items.map(itemRef => deleteObject(itemRef));
      await Promise.all(deletePromises);
      
      setStatus(`Successfully deleted ${res.items.length} files from /${folderPath}.`, 'success');
    } catch (error) {
      console.error(`Failed to clear folder ${folderPath}:`, error);
      setStatus(`The returns could not be deleted. Please try again.`, 'error');
    } finally {
      fetchCsv();
    }
  }
};

const downloadAllImages = async () => {
  if (!images.value.length) return;
  
  const total = images.value.length;
  setStatus(`Starting batch download of ${total} images...`, 'info', 0);

  let failed = 0;
  for (const image of images.value) {
    if (!await forceFileDownload(image.url, image.name)) failed++;
    await new Promise(resolve => setTimeout(resolve, 300));
  }

  if (failed) setStatus(`${failed} of ${total} images could not be downloaded.`, 'error', 8000);
  else setStatus('Batch download complete!', 'success');
};

</script>

<style scoped>
.image-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(340px, 100%), 1fr)); gap: 20px; }
.image-display-card { overflow: hidden; }
/* 'contain' shows the whole form, never a cropped one */
.full-preview-img { display: block; width: 100%; aspect-ratio: 16 / 10; object-fit: contain; background-color: var(--field); }
.image-details { display: flex; justify-content: space-between; gap: 16px; padding: 16px; border-top: 1px solid var(--line); }
.file-info { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.file-name { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 600; }
.meta-item { font-size: 14px; color: var(--text-muted); }
.remarks-text { margin-top: 4px; white-space: pre-wrap; overflow-wrap: anywhere; }
.image-actions { display: flex; flex-direction: column; gap: 8px; flex-shrink: 0; }

/* Black on white on purpose: the report is read, checked and photographed */
.table-container { margin-top: 12px; overflow-x: auto; }
.csv-preview-table { border-collapse: collapse; font-size: 14px; }
.csv-preview-table th, .csv-preview-table td { padding: 10px 16px; text-align: left; color: #000; background-color: #fff; border: 1px solid #000; }
.csv-preview-table th { font-weight: 700; background-color: #eee; }
@media (max-width: 768px) {
  .csv-preview-table th, .csv-preview-table td { padding: 8px 10px; }
}
</style>
