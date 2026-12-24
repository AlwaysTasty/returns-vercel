<template>
  <div>
    <!-- Section for COI Images -->
    <div class="card" v-motion-fade-visible-once>
      <div class="card-header">
        <h2>📥 Today's COI</h2>
        <div class="actions">
          <button @click="downloadAllImages" class="btn btn-secondary" :disabled="!images.length || isLoading.images">
            Download All
          </button>
          <button @click="clearFolder('images')" class="btn btn-danger" :disabled="isLoading.images">
            Clear All
          </button>
        </div>
      </div>

      <div v-if="isLoading.images" class="loading-state">Loading images...</div>
      <div v-else-if="loadFailed.images" class="empty-state">Images could not be loaded. Check your connection, then open this page again.</div>
      <div v-else-if="!images.length" class="empty-state">No images found from today or yesterday.</div>
      <div class="image-grid-container">
        <div v-for="image in images" :key="image.path" class="image-display-card">
          <!-- The full-size image is now the main content -->
          <img :src="image.url" :alt="image.name" class="full-preview-img" />
          
          <div class="image-details-footer">
            <div class="file-info">
              <strong class="file-name">{{ image.name }}</strong>
              <span class="meta-item">By {{ image.uploaderEmail.split('@')[0] }} on {{ formatTimestamp(image.uploadTimestamp) }}</span>
              <p v-if="image.remarks" class="remarks-text">"{{ image.remarks }}"</p>
            </div>
            <div class="image-actions">
              <!-- NEW: Copy Image Button -->
              <button @click="handleCopyClick(image)" class="btn btn-secondary btn-small">Copy</button>
              <button @click="triggerDownload(image)" class="btn btn-primary btn-small">Download</button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Section for Today's Returns CSV -->
    <div class="card" v-motion-fade-visible-once>
      <div class="card-header">
        <h2>📄 Today's Returns</h2>
        <div class="actions">
          <button @click="clearFolder('returns')" class="btn btn-danger" :disabled="isLoading.returns">
            Clear All
          </button>
        </div>
      </div>

      <div v-if="isLoading.returns" class="loading-state">Loading returns...</div>
      <div v-else-if="loadFailed.returns" class="empty-state">The returns file could not be loaded. Check your connection, then open this page again.</div>
      <div v-else-if="!csvFile" class="empty-state">No returns file found for today.</div>
      <div v-else class="table-container">
        <h4>Preview: {{ csvFile.name }}</h4>
        <p class="meta-item">Uploaded {{ formatTimestamp(csvFile.created) }}</p>
          <table class="item-table csv-preview-table">
            <thead>
              <tr>
                <th v-for="(header, index) in report.headers" :key="index">{{ header }}</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="(row, rowIndex) in report.rows" :key="rowIndex">
                <td v-for="(cell, cellIndex) in row" :key="cellIndex">{{ cell }}</td>
              </tr>
            </tbody>
          </table>
      </div>
    </div>

    <StatusMessage :message="statusMessage" :type="statusType" />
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
  setStatus(`${ok ? '✅' : '❌'} ${message}`, ok ? 'success' : 'error');
};

const triggerDownload = async (image) => {
  setStatus(`Preparing to download ${image.name}...`, 'info', 2000);
  if (!await forceFileDownload(image.url, image.name)) setStatus(`❌ Failed to download ${image.name}.`, 'error');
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

// --- NEW & ROBUST DATE LOGIC ---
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
  // We only handle the 'images' case for this special logic
  if (folderPath === 'images') {
    // 1. Check if there are any images currently displayed.
    if (!images.value.length) {
      setStatus('There are no images from today to delete.', 'info');
      return;
    }

    // 2. Confirm with the user, stating exactly what will be deleted.
    if (!confirm(`Are you sure you want to permanently delete the ${images.value.length} displayed image(s)? `)) return;

    setStatus(`Deleting ${images.value.length} image(s)...`, 'info');

    try {
      // 3. Create delete promises ONLY for the files in the local 'images' array.
      const deletePromises = images.value.map(image => {
        const imageRef = storageRef(storage, image.path); // Use the path stored on the image object
        return deleteObject(imageRef);
      });

      // 4. Wait for all deletions to complete.
      await Promise.all(deletePromises);
      
      setStatus(`✅ Successfully deleted ${images.value.length} image(s).`, 'success');

    } catch (error) {
      console.error(`Failed to delete displayed images:`, error);
      setStatus(`❌ An error occurred during deletion. See console.`, 'error');
    } finally {
      // 5. Refresh the view. After deletion, the list will be empty.
      fetchImages();
    }

  } else if (folderPath === 'returns') {
    if (!confirm(`Are you sure you want to permanently delete ALL files in the "/${folderPath}" folder?`)) return;

    setStatus(`Clearing /${folderPath}...`, 'info');
    const folderRef = storageRef(storage, folderPath);

    try {
      const res = await listAll(folderRef);
      if (res.items.length === 0) {
        setStatus(`✅ Folder /${folderPath} is already empty.`, 'success');
        return;
      }
      const deletePromises = res.items.map(itemRef => deleteObject(itemRef));
      await Promise.all(deletePromises);
      
      setStatus(`✅ Successfully deleted ${res.items.length} files from /${folderPath}.`, 'success');
    } catch (error) {
      console.error(`Failed to clear folder ${folderPath}:`, error);
      setStatus(`❌ Error clearing folder. See console.`, 'error');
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

  if (failed) setStatus(`❌ ${failed} of ${total} images could not be downloaded.`, 'error', 8000);
  else setStatus('✅ Batch download complete!', 'success');
};


</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  flex-wrap: wrap;
  gap: 1rem;
  margin-bottom: 1.5rem;
  padding-bottom: 1rem;
  border-bottom: 1px solid var(--border-color);
}
.card-header h2 {
  margin: 0;
}
.actions {
  display: flex;
  gap: 1rem;
}
.btn-danger {
  background-color: #d13438;
}
.btn-danger:hover {
  background-color: #a4262c;
}

.loading-state, .empty-state {
  text-align: center;
  padding: 3rem 1rem;
  color: var(--text-secondary);
  background-color: var(--background-secondary);
  border-radius: 8px;
}
.image-grid-container {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(350px, 1fr));
  gap: 1.5rem;
}
.image-display-card {
  background-color: var(--background-secondary);
  border-radius: 12px;
  overflow: hidden;
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
}
.full-preview-img {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: contain; /* Use 'contain' to show the full image without cropping */
  background-color: var(--background-primary); /* Dark background for transparent images */
  display: block;
}
.image-details-footer {
  padding: 1rem;
  border-top: 1px solid var(--border-color);
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 1rem;
}
.file-info {
  display: flex;
  flex-direction: column;
  gap: 0.25rem;
  flex-grow: 1;
  min-width: 0; /* Allows flex items to shrink properly */
}
.file-name {
  font-weight: 600;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.meta-item {
  font-size: 0.85rem;
  color: var(--text-secondary);
}
.remarks-text {
  margin: 0.5rem 0 0;
  font-style: italic;
  font-size: 0.9rem;
  color: var(--text-secondary);
  white-space: pre-wrap;
}
.image-actions {
  display: flex;
  flex-direction: column;
  gap: 0.5rem;
  align-items: flex-end;
}
.btn-small {
  padding: 0.5rem 1rem;
  font-size: 0.9rem;
  min-width: 90px;
  text-align: center;
}
.btn-primary { background-color: var(--accent-primary); }
.btn-secondary { background-color: #4a4a52; }
.csv-preview-table {
  border-collapse: collapse; /* Switch to collapse for borders */
  border-spacing: 0;
  border: 1px solid #555; /* Outer border for the table */
  font-size: 0.9rem;
}

.csv-preview-table th,
.csv-preview-table td {
  /* High-contrast black and white theme */
  background-color: #fff;
  color: #000;
  border: 1px solid #000; /* Black borders for all cells */
  padding: 0.6rem 1rem;
  /* Reset styles from .item-table */
  border-radius: 0; 
}

.csv-preview-table th {
  font-weight: 700;
  background-color: #eee; /* Slightly off-white for the header */
}

/* Override the hover effect from .item-table for our new table */
.csv-preview-table tr:hover td {
  background-color: #f0f0f0; 
}
</style>