<template>
  <div>
    <section class="section">
      <h2>Image Staging Area</h2>
      <div class="section-body">
        <h4>Select images</h4>
        <div class="actions">
          <button class="btn" :class="stagedFiles.length ? 'btn-secondary' : 'btn-primary'" @click="imageInput.click()">+ Add Images to Stage</button>
          <button class="btn" :class="stagedFiles.length ? 'btn-primary' : 'btn-secondary'" :disabled="!stagedFiles.length || isUploading" @click="uploadImages">
            {{ isUploading ? 'Uploading Images...' : `Upload All ${stagedFiles.length} Image(s)` }}
          </button>
        </div>
        <StatusMessage class="progress" :message="imageProgress.message" :type="imageProgress.type" />
        <input id="imageInput" ref="imageInput" type="file" accept="image/*" multiple hidden @change="handleFileSelection" />

        <div v-if="!stagedFiles.length" class="state staging-empty">Your selected images will appear here.</div>
        <div v-else class="file-grid">
          <article v-for="item in stagedFiles" :key="item.id" class="file-card panel">
            <div class="card-preview">
              <img :src="item.previewUrl" :alt="item.file.name" />
              <button class="overlay-btn remove-btn-corner" title="Remove file" aria-label="Remove file" @click="removeFile(item.id)"><AppIcon name="close" /></button>
              <div class="preview-tools">
                <button class="overlay-btn crop-btn" title="Crop Image" @click="openCropper(item)"><AppIcon name="crop" /> Crop</button>
                <a class="overlay-btn view-btn" :href="item.previewUrl" target="_blank" title="View Full Image"><AppIcon name="expand" /> View</a>
              </div>
            </div>

            <div class="card-body">
              <div v-if="!item.isEditingName" class="filename-display">
                <span class="name">{{ item.editableName }}</span><span class="muted">{{ item.extension }}</span>
                <button class="btn btn-icon edit-name-btn" title="Edit name" aria-label="Edit name" @click="startNameEdit(item)"><AppIcon name="pencil" /></button>
              </div>
              <div v-else class="filename-edit">
                <input
                  :ref="el => { if (el) item.inputRef = el }"
                  v-model="item.editableName"
                  type="text"
                  aria-label="Image name"
                  @blur="saveName(item)"
                  @keydown.enter.prevent="saveName(item)"
                  @keydown.esc.prevent="cancelNameEdit(item)"
                />
                <span class="muted">{{ item.extension }}</span>
              </div>
              <button class="btn btn-secondary timestamp-btn" title="Set Timestamp" @click="openPicker(item)">
                <AppIcon name="calendar" /> {{ formatTimestamp(item.uploadDate) }}
              </button>
              <textarea v-model="item.remarks" rows="2" placeholder="Optional remarks..." aria-label="Remarks"></textarea>
            </div>
          </article>
        </div>
      </div>
    </section>

    <section class="section">
      <h2>Other File Uploader</h2>
      <div class="section-body">
        <p class="muted">Upload other file types to 'Files'.</p>

        <div
          class="drop-zone"
          :class="{ 'is-dragover': isDragOver }"
          @dragover.prevent="isDragOver = true"
          @dragleave.prevent="isDragOver = false"
          @drop.prevent="handleGeneralFileDrop"
        >
          <template v-if="!generalFilesToUpload.length">
            <p>Drag & Drop Files Here</p>
            <span>or</span>
          </template>
          <ul v-else class="general-file-list">
            <li v-for="{ id, file } in generalFilesToUpload" :key="id">
              <span class="name">{{ file.name }}</span>
              <span class="muted">{{ formatFileSize(file.size) }}</span>
              <button class="btn btn-icon" title="Remove file" aria-label="Remove file" @click="removeGeneralFile(id)"><AppIcon name="close" /></button>
            </li>
          </ul>
          <button class="btn btn-secondary browse-btn" @click="generalInput.click()">Browse Files</button>
        </div>
        <input id="generalFileInput" ref="generalInput" type="file" multiple hidden @change="handleGeneralFileSelection" />

        <div class="actions actions-end">
          <button class="btn btn-primary" :disabled="!generalFilesToUpload.length || isUploadingGeneralFiles" @click="uploadGeneralFiles">
            {{ isUploadingGeneralFiles ? 'Uploading...' : `Upload ${generalFilesToUpload.length} File(s)` }}
          </button>
        </div>
        <StatusMessage class="progress" :message="fileProgress.message" :type="fileProgress.type" />
      </div>
    </section>

    <section v-if="uploadLog.length" class="section">
      <h4>Upload Log</h4>
      <div class="status-log">
        <p v-for="(entry, index) in uploadLog" :key="index" :class="entry.type">{{ entry.message }}</p>
      </div>
    </section>

    <DateTimePicker v-if="isPickerOpen" :initial-date="editingFile.uploadDate" @close="closePicker" @update="handleDateUpdate" />
    <ImageCropperModal v-if="isCropperOpen" :src="editingFileForCrop.previewUrl" @close="closeCropper" @crop="handleCrop" />
  </div>
</template>

<script setup>
import { ref, reactive, nextTick, onUnmounted } from 'vue';
import { useAuth } from '../composables/useAuth';
import { storage } from '../services/firebase';
import { ref as storageRef, uploadBytes } from 'firebase/storage';
import { cleanFileName, formatFileSize, formatTimestamp } from '../utils/formatters.js';
import AppIcon from '../components/AppIcon.vue';
import StatusMessage from '../components/StatusMessage.vue';
import DateTimePicker from '../components/DateTimePicker.vue';
import ImageCropperModal from '../components/ImageCropperModal.vue';

const { user } = useAuth();
const uploaderEmail = () => user.value?.email || 'unknown';

const uploadLog = ref([]);
const log = (type, message) => uploadLog.value.push({ type, message });

// The latest step, shown right beside the button that was pressed
const imageProgress = reactive({ message: '', type: '' });
const fileProgress = reactive({ message: '', type: '' });

// --- Image staging ---
const imageInput = ref(null);
const stagedFiles = ref([]);
const isUploading = ref(false);

const handleFileSelection = (event) => {
  const newFiles = Array.from(event.target.files).map((file) => {
    const parts = file.name.split('.');
    const extension = parts.length > 1 ? `.${parts.pop()}` : '';
    const name = parts.join('.');
    return {
      id: Date.now() + Math.random(),
      file,
      previewUrl: URL.createObjectURL(file),
      uploadDate: new Date(),
      remarks: '',
      editableName: name,
      originalName: name,
      extension,
      isEditingName: false,
      inputRef: null,
    };
  });
  stagedFiles.value.push(...newFiles);
  event.target.value = '';
};

const removeFile = (id) => {
  const fileToRemove = stagedFiles.value.find((item) => item.id === id);
  if (fileToRemove) URL.revokeObjectURL(fileToRemove.previewUrl);
  stagedFiles.value = stagedFiles.value.filter((item) => item.id !== id);
};

onUnmounted(() => stagedFiles.value.forEach((item) => URL.revokeObjectURL(item.previewUrl)));

// --- Names ---
const startNameEdit = async (item) => {
  item.isEditingName = true;
  await nextTick();
  if (item.inputRef) { item.inputRef.focus(); item.inputRef.select(); }
};
const saveName = (item) => {
  item.editableName = cleanFileName(item.editableName) || item.originalName;
  item.originalName = item.editableName;
  item.isEditingName = false;
};
const cancelNameEdit = (item) => {
  item.editableName = item.originalName;
  item.isEditingName = false;
};

// --- Date picker ---
const editingFile = ref(null);
const isPickerOpen = ref(false);
const openPicker = (item) => { editingFile.value = item; isPickerOpen.value = true; };
const closePicker = () => { isPickerOpen.value = false; editingFile.value = null; };
const handleDateUpdate = (newDate) => { if (editingFile.value) editingFile.value.uploadDate = newDate; };

// --- Cropper ---
const isCropperOpen = ref(false);
const editingFileForCrop = ref(null);
const openCropper = (item) => { editingFileForCrop.value = item; isCropperOpen.value = true; };
const closeCropper = () => { isCropperOpen.value = false; editingFileForCrop.value = null; };
const handleCrop = (croppedBlob) => {
  const item = editingFileForCrop.value;
  if (item) {
    URL.revokeObjectURL(item.previewUrl);
    item.previewUrl = URL.createObjectURL(croppedBlob);
    item.file = new File([croppedBlob], `${item.editableName}${item.extension}`, { type: croppedBlob.type });
  }
  closeCropper();
};

// --- Image upload ---
const loadImage = (file) => new Promise((resolve, reject) => {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.onload = () => { URL.revokeObjectURL(url); resolve(image); };
  image.onerror = () => { URL.revokeObjectURL(url); reject(new Error('This image could not be read.')); };
  image.src = url;
});

/** Shrinks to at most 1920 px wide, then lowers the quality until the image is about 150 KB. */
const compressImage = async (file, targetSizeKB = 150, maxWidth = 1920) => {
  const image = await loadImage(file);
  const scale = Math.min(1, maxWidth / image.width);
  const canvas = document.createElement('canvas');
  canvas.width = image.width * scale;
  canvas.height = image.height * scale;
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);

  for (let quality = 0.8; ; quality -= 0.1) {
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob) throw new Error('Canvas to Blob conversion failed');
    if (blob.size / 1024 <= targetSizeKB || quality <= 0.4) return blob;
  }
};

const uploadImages = async () => {
  isUploading.value = true;
  uploadLog.value = [];
  log('info', 'Starting image uploads...');
  let failed = 0;

  // Work from a copy, because each image leaves the page once it is uploaded.
  const items = [...stagedFiles.value];
  for (const [index, item] of items.entries()) {
    Object.assign(imageProgress, { message: `Uploading image ${index + 1} of ${items.length}...`, type: 'info' });
    const finalName = `${cleanFileName(item.editableName) || item.originalName}${item.extension}`;
    const metadata = {
      customMetadata: {
        uploaderEmail: uploaderEmail(),
        uploadTimestamp: item.uploadDate.toISOString(),
        remarks: item.remarks || '',
      },
    };
    log('info', `Compressing ${finalName}...`);
    try {
      const compressedBlob = await compressImage(item.file);
      await uploadBytes(storageRef(storage, `images/${item.uploadDate.getTime()}_${finalName}`), compressedBlob, metadata);
      log('success', `Uploaded ${finalName}`);
      removeFile(item.id);
    } catch (error) {
      console.error('Upload failed for', finalName, error);
      log('error', `Failed ${finalName}`);
      failed++;
    }
  }

  isUploading.value = false;
  if (failed) Object.assign(imageProgress, { message: `${failed} image(s) did not upload. They are still on this page, so you can try again.`, type: 'error' });
  else Object.assign(imageProgress, { message: 'All image uploads finished.', type: 'success' });
  log(failed ? 'error' : 'info', imageProgress.message);
};

// --- Other files ---
const generalInput = ref(null);
const generalFilesToUpload = ref([]);
const isUploadingGeneralFiles = ref(false);
const isDragOver = ref(false);

const addGeneralFiles = (files) => {
  generalFilesToUpload.value.push(...Array.from(files || []).map((file) => ({ id: Date.now() + Math.random(), file })));
};
const handleGeneralFileDrop = (event) => { isDragOver.value = false; addGeneralFiles(event.dataTransfer.files); };
const handleGeneralFileSelection = (event) => { addGeneralFiles(event.target.files); event.target.value = ''; };
const removeGeneralFile = (id) => { generalFilesToUpload.value = generalFilesToUpload.value.filter((item) => item.id !== id); };

const uploadGeneralFiles = async () => {
  isUploadingGeneralFiles.value = true;
  log('info', 'Starting general file uploads...');
  const metadata = { customMetadata: { uploaderEmail: uploaderEmail() } };
  let failed = 0;

  const items = [...generalFilesToUpload.value];
  for (const [index, { id, file }] of items.entries()) {
    Object.assign(fileProgress, { message: `Uploading file ${index + 1} of ${items.length}...`, type: 'info' });
    log('info', `Uploading ${file.name}...`);
    try {
      await uploadBytes(storageRef(storage, `files/${Date.now()}_${file.name}`), file, metadata);
      log('success', `Uploaded ${file.name}`);
      removeGeneralFile(id);
    } catch (error) {
      console.error('General upload failed for', file.name, error);
      log('error', `Failed ${file.name}`);
      failed++;
    }
  }

  isUploadingGeneralFiles.value = false;
  if (failed) Object.assign(fileProgress, { message: `${failed} file(s) did not upload. They are still on this page, so you can try again.`, type: 'error' });
  else Object.assign(fileProgress, { message: 'All general file uploads finished.', type: 'success' });
  log(failed ? 'error' : 'info', fileProgress.message);
};
</script>

<style scoped>
.actions { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
.actions-end { justify-content: flex-end; }
.progress { margin-top: 12px; }

.staging-empty, .file-grid, .drop-zone { margin-top: 12px; }
.staging-empty { padding: 72px 16px; background-color: var(--field); border: 1px solid var(--line); }
.file-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 12px; }
.file-card { overflow: hidden; }

.card-preview { position: relative; aspect-ratio: 16 / 10; background-color: var(--field); }
.card-preview img { display: block; width: 100%; height: 100%; object-fit: cover; }
.overlay-btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; height: var(--control-height); padding: 0 12px; font: 600 13px var(--sans); color: var(--text); text-decoration: none; background-color: var(--strip); border: 1px solid var(--field-line); border-radius: var(--radius); cursor: pointer; }
.preview-tools { position: absolute; left: 8px; bottom: 8px; display: flex; gap: 8px; }
.remove-btn-corner { position: absolute; top: 8px; right: 8px; width: var(--control-height); padding: 0; }
@media (hover: hover) {
  .overlay-btn:hover { background-color: var(--raised-hover); }
  .remove-btn-corner:hover { color: var(--danger-text); background-color: var(--danger-raised); }
}

.card-body { display: flex; flex-direction: column; gap: 8px; padding: 8px 12px 12px; border-top: 1px solid var(--line); }
.name { min-width: 0; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.filename-display, .filename-edit { display: flex; align-items: center; min-height: var(--control-height); font-family: var(--mono); }
.filename-edit { gap: 8px; }
.edit-name-btn { flex-shrink: 0; margin: 0 -8px 0 auto; }
.timestamp-btn { justify-content: flex-start; padding: 0 10px; font: 13px/20px var(--mono); }

.drop-zone { display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 24px 16px; color: var(--text-muted); background-color: var(--field); border: 1px dashed var(--field-line); border-radius: var(--radius); }
.drop-zone.is-dragover { border-color: var(--accent); background-color: var(--strip); }
.general-file-list { align-self: stretch; max-height: 300px; margin: -16px 0 0; padding: 0; overflow-y: auto; list-style: none; font-family: var(--mono); color: var(--text); }
.general-file-list li { display: flex; align-items: center; gap: 12px; padding: 2px 0; border-bottom: 1px solid var(--line); }
.general-file-list .muted { margin-left: auto; white-space: nowrap; }

.status-log { max-height: 200px; padding: 8px 12px; overflow-y: auto; font-family: var(--mono); background-color: var(--field); }
.status-log .info { color: var(--text-muted); }
.status-log .success { color: var(--success-text); }
.status-log .error { color: var(--danger-text); }
</style>
