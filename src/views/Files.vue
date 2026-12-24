<template>
  <section class="section">
    <h2>File Explorer</h2>
    <p class="intro">Browse, preview, and manage all uploaded files from your storage.</p>

    <div class="file-explorer-container">
      <div class="file-list-panel">
        <div v-if="isLoading" class="panel-state">Loading files...</div>
        <div v-else-if="loadFailed" class="panel-state">Files could not be loaded. Check your connection, then open this page again.</div>
        <div v-else-if="!allFiles.length" class="panel-state">No files found in the archive.</div>
        <table v-else class="data-table item-table">
          <thead>
            <tr>
              <th>Name</th>
              <th class="size-cell">Size</th>
              <th class="uploaded-cell">Uploaded</th>
              <th class="actions-cell">Actions</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="file in allFiles" :key="file.path" :class="{ selected: selectedFile?.path === file.path }" @click="handleFileSelect(file)">
              <!-- The name is a button so that it can be reached with the keyboard. Its click is handled by the row. -->
              <td class="name-cell" :title="file.name"><button class="file-name" :aria-pressed="selectedFile?.path === file.path">{{ file.name }}</button></td>
              <td class="size-cell">{{ formatFileSize(file.size) }}</td>
              <td class="uploaded-cell">{{ formatTimestamp(file.created) }}</td>
              <td class="actions-cell">
                <button class="btn btn-icon is-delete delete-btn" title="Delete File" :aria-label="`Delete ${file.name}`" @click.stop="deleteFile(file.path, file.name)"><AppIcon name="trash" /></button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <div ref="previewPanel" class="file-preview-panel">
        <div v-if="!selectedFile" class="panel-state">Select a file from the list to preview it here.</div>
        <template v-else>
          <div class="preview-header">
            <span class="preview-filename" :title="selectedFile.name">{{ selectedFile.name }}</span>
            <button class="btn btn-secondary" @click="handleDownload(selectedFile)">{{ isDownloading ? 'Downloading...' : 'Download' }}</button>
          </div>
          <div class="preview-content">
            <div v-if="isLoadingPreview" class="panel-state">Loading preview...</div>
            <img v-else-if="preview.type === 'image'" :src="preview.content" alt="Image preview" />
            <pre v-else-if="preview.type === 'text'"><code>{{ preview.content }}</code></pre>
            <iframe v-else-if="preview.type === 'pdf'" :src="preview.content" title="PDF preview"></iframe>
            <audio v-else-if="preview.type === 'audio'" :src="preview.content" controls></audio>
            <video v-else-if="preview.type === 'video'" :src="preview.content" controls></video>
            <div v-else class="panel-state">
              <p>Preview is not available for this file type.</p>
              <span>(.{{ selectedFile.name.split('.').pop() }})</span>
            </div>
          </div>
        </template>
      </div>
    </div>
  </section>
</template>

<script setup>
import { ref, onMounted } from 'vue';
import { storage } from '../services/firebase';
import { listAll, getMetadata, getDownloadURL, deleteObject, ref as storageRef } from 'firebase/storage';
import { forceFileDownload, formatFileSize, formatTimestamp } from '../utils/formatters.js';
import AppIcon from '../components/AppIcon.vue';

const isDownloading = ref(false);

const handleDownload = async (file) => {
  if (!file?.url || isDownloading.value) return;
  isDownloading.value = true;
  if (!await forceFileDownload(file.url, file.name)) alert("Could not download the file. Please try again.");
  isDownloading.value = false;
};

const allFiles = ref([]);
const selectedFile = ref(null);
const previewPanel = ref(null);
const isLoading = ref(true);
const loadFailed = ref(false);
const isLoadingPreview = ref(false);
const preview = ref({ type: 'none', content: '' });

onMounted(() => { fetchAllFiles(); });
const deleteFile = async (filePath, fileName) => {
  if (!confirm(`Are you sure you want to permanently delete "${fileName}"? This cannot be undone.`)) return;
  
  try {
    await deleteObject(storageRef(storage, filePath));
    // Remove file from the local list for an instant UI update
    allFiles.value = allFiles.value.filter(f => f.path !== filePath);
    // If the deleted file was the selected one, clear the preview
    if (selectedFile.value && selectedFile.value.path === filePath) {
      selectedFile.value = null;
    }
  } catch (error) {
    console.error("Error deleting file:", error);
    alert("Failed to delete file. Please try again.");
  }
};

// --- File Fetching & Handling ---
const fetchAllFiles = async () => {
  isLoading.value = true;
  
  const filesFolderRef = storageRef(storage, 'files/');
  
  try {
    const res = await listAll(filesFolderRef);
    
    const fileDetailPromises = res.items.map(async (itemRef) => {
      const metadata = await getMetadata(itemRef);
      const customMeta = metadata.customMetadata || {};
      
      return {
        name: itemRef.name,
        path: itemRef.fullPath,
        size: metadata.size,
        created: new Date(customMeta.uploadTimestamp || metadata.timeCreated),
        contentType: metadata.contentType,
        url: null,
      };
    });

    const fetchedFiles = await Promise.all(fileDetailPromises);
    allFiles.value = fetchedFiles.sort((a, b) => b.created - a.created);

  } catch (error) {
    console.error("Error fetching files:", error);
    loadFailed.value = true;
  } finally {
    isLoading.value = false;
  }
};

const handleFileSelect = async (file) => {
  selectedFile.value = file;
  // On small screens the preview is below the list, out of view.
  if (window.matchMedia('(max-width: 900px)').matches) previewPanel.value.scrollIntoView({ behavior: 'smooth' });
  isLoadingPreview.value = true;
  preview.value = { type: 'none', content: '' };

  let result;
  try {
    if (!file.url) file.url = await getDownloadURL(storageRef(storage, file.path));
    result = await buildPreview(file);
  } catch (error) {
    console.error("Error generating preview:", error);
    result = { type: 'unsupported', content: '' };
  }

  // Another file may have been chosen while this one was loading.
  if (selectedFile.value?.path !== file.path) return;
  preview.value = result;
  isLoadingPreview.value = false;
};

const buildPreview = async ({ url, contentType = '' }) => {
  const kind = contentType.split('/')[0];
  if (['image', 'audio', 'video'].includes(kind)) return { type: kind, content: url };
  if (contentType === 'application/pdf') return { type: 'pdf', content: url };
  if (kind === 'text') return { type: 'text', content: await (await fetch(url)).text() };
  return { type: 'unsupported', content: '' };
};
</script>

<style scoped>
.intro { padding: 8px 12px; color: var(--text-muted); border-bottom: 1px solid var(--line); }
.file-explorer-container { display: grid; grid-template-columns: minmax(0, 3fr) minmax(0, 2fr); height: calc(100vh - 220px); min-height: 480px; }
.file-list-panel { overflow-y: auto; }
.file-preview-panel { display: flex; flex-direction: column; min-height: 0; overflow: hidden; background-color: var(--field); border-left: 1px solid var(--line); }
.panel-state { display: flex; flex-direction: column; justify-content: center; align-items: center; height: 100%; padding: 16px; text-align: center; color: var(--text-muted); }

/* The name takes whatever width is left, so the date and delete button always show */
.item-table { table-layout: fixed; }
.item-table th { position: sticky; top: 0; z-index: 1; }
.size-cell { width: 96px; white-space: nowrap; }
.uploaded-cell { width: 160px; white-space: nowrap; }
.item-table .actions-cell { width: 72px; padding: 0; text-align: center; }
.item-table tbody tr { cursor: pointer; }
@media (hover: hover) { .item-table tbody tr:hover { background-color: var(--strip); } }
.item-table tbody tr.selected { background-color: var(--raised); box-shadow: inset 2px 0 var(--accent); }
.file-name { display: block; width: 100%; padding: 6px 0; font: inherit; color: inherit; text-align: left; background: none; border: 0; cursor: pointer; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.file-name:focus-visible { outline-offset: -2px; }

.preview-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 4px 4px 4px 12px; background-color: var(--strip); border-bottom: 1px solid var(--line); }
.preview-filename { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-family: var(--mono); font-weight: 600; }
.preview-content { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.preview-content img, .preview-content video, .preview-content audio { max-width: 100%; max-height: 100%; margin: auto; padding: 12px; object-fit: contain; }
.preview-content audio { width: 100%; }
.preview-content iframe, .preview-content pre { flex: 1; width: 100%; margin: 0; border: 0; }
.preview-content pre { padding: 12px; overflow: auto; white-space: pre-wrap; overflow-wrap: anywhere; font: 13px/20px var(--mono); }
.preview-content code { font: inherit; }

@media (max-width: 900px) {
  .file-explorer-container { grid-template-columns: minmax(0, 1fr); height: auto; min-height: 0; }
  .file-list-panel { max-height: 60vh; min-height: 160px; }
  .file-preview-panel { height: 70vh; border-left: 0; border-top: 1px solid var(--line); scroll-margin-top: 12px; }
}
@media (max-width: 560px) {
  /* Two lines for each file: the name, then its size and date */
  .item-table, .item-table tbody { display: block; }
  .item-table thead { display: none; }
  .item-table tbody tr { display: grid; grid-template-columns: auto 1fr 44px; column-gap: 16px; align-items: center; padding: 4px 4px 4px 12px; border-bottom: 1px solid var(--line); }
  .item-table tbody td, .item-table tbody .actions-cell { width: auto; height: auto; padding: 0; border: 0; }
  .name-cell { grid-column: 1 / 3; min-width: 0; }
  .file-name { padding: 8px 0 4px; }
  .item-table tbody :is(.size-cell, .uploaded-cell) { grid-row: 2; padding-bottom: 8px; color: var(--text-muted); }
  .item-table tbody .actions-cell { grid-column: 3; grid-row: 1 / 3; }
}
</style>
