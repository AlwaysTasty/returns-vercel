<template>
  <div>
    <section class="section">
      <div class="section-header">
        <h2>Sticky Notes</h2>
        <div class="section-actions">
          <button class="btn btn-secondary" @click="isRecycleBinOpen = true">
            Recycle Bin <span v-if="deletedNotesCount > 0" class="muted">{{ deletedNotesCount }}</span>
          </button>
          <button class="btn btn-primary" :disabled="isCreatingNote" @click="createNewNote">{{ isCreatingNote ? 'Creating...' : '+ New Note' }}</button>
        </div>
      </div>

      <div v-if="isLoadingNotes" class="state">Loading notes...</div>
      <div v-else-if="notesFailed" class="state">Notes could not be loaded. Check your connection, then open this page again.</div>
      <div v-else-if="!activeNotes.length" class="state">No active notes found. Click "+ New Note" to start.</div>
      <div v-else class="notes-grid">
        <article v-for="note in activeNotes" :key="note.id" class="note-card panel">
          <div class="note-content" @focusout="onEditEnd(note.id)">
            <TiptapEditor
              :model-value="drafts.get(note.id) ?? note.content"
              @update:model-value="(newContent) => noteSaver.edit(note.id, newContent)"
            />
          </div>
          <div class="note-footer">
            <span v-if="noteStatus.get(note.id) === 'saving'" class="save-status">Saving...</span>
            <span v-else-if="noteStatus.get(note.id) === 'saved'" class="save-status saved">Saved</span>
            <span v-else-if="noteStatus.get(note.id) === 'error'" class="save-status error" role="alert">
              Not saved. <button class="retry-btn" @click="noteSaver.flush(note.id)">Try again</button>
            </span>
            <button class="btn btn-icon is-delete delete-note-btn" title="Move to Recycle Bin" aria-label="Move to Recycle Bin" @click="moveToRecycleBin(note.id)"><AppIcon name="trash" /></button>
          </div>
        </article>
      </div>
    </section>

    <section class="section">
      <div class="section-header">
        <h2>Image Archive</h2>
        <button v-if="!imagesLoaded" class="btn btn-secondary" @click="loadImages">Load Images</button>
      </div>

      <template v-if="imagesLoaded">
        <div v-if="isLoadingImages" class="state">Loading images...</div>
        <div v-else-if="imagesFailed" class="state">Images could not be loaded. <button class="retry-btn" @click="loadImages">Try again</button></div>
        <div v-else-if="!images.length" class="state">No images found in storage.</div>
        <div v-else class="image-grid">
          <article v-for="image in images" :key="image.path" class="image-card panel">
            <a :href="image.url" target="_blank"><img :src="image.url" :alt="image.name" class="image-preview" loading="lazy" /></a>
            <div class="image-meta">
              <p v-if="image.remarks" class="image-remarks">"{{ image.remarks }}"</p>
              <p><span class="muted">By:</span> {{ image.uploaderEmail.split('@')[0] }}</p>
              <p><span class="muted">On:</span> {{ formatTimestamp(new Date(image.uploadTimestamp)) }}</p>
              <div class="image-actions">
                <button class="btn btn-secondary" @click="handleCopyClick(image)">Copy</button>
                <button class="btn btn-secondary" @click="handleDownloadClick(image)">Download</button>
                <button class="btn btn-secondary delete-btn" @click="deleteImage(image.path)">Delete</button>
              </div>
            </div>
          </article>
        </div>
      </template>
    </section>

    <RecycleBinModal v-if="isRecycleBinOpen" @close="isRecycleBinOpen = false" />
    <StatusMessage :message="statusMessage" :type="statusType" floating />
  </div>
</template>

<script setup>
import { ref, shallowReactive, onMounted, onUnmounted, computed, watch } from 'vue';
import { useAuth } from '../composables/useAuth';
import { useStatus } from '../composables/useStatus';
import { db, storage } from '../services/firebase';
import { collection, query, onSnapshot, addDoc, updateDoc, serverTimestamp, doc, orderBy } from 'firebase/firestore';
import { listAll, getDownloadURL, getMetadata, ref as storageRef, deleteObject } from 'firebase/storage';
import AppIcon from '../components/AppIcon.vue';
import TiptapEditor from '../components/TiptapEditor.vue';
import RecycleBinModal from '../components/RecycleBinModal.vue';
import StatusMessage from '../components/StatusMessage.vue';
import { formatTimestamp, forceFileDownload, copyImageToClipboard } from '../utils/formatters.js';
import { createNoteSaver } from '../utils/noteSaver.js';

const { user } = useAuth();
const { statusMessage, statusType, setStatus } = useStatus();

// --- Notes ---
const allNotes = ref([]);
const isLoadingNotes = ref(true);
const notesFailed = ref(false);
const isCreatingNote = ref(false);
const isRecycleBinOpen = ref(false);
let unsubscribeNotes = null;

const deletedNotesCount = computed(() => allNotes.value.filter(n => n.isDeleted).length);

onMounted(() => {
  const q = query(collection(db, "notes"), orderBy("lastEditedAt", "desc"));
  unsubscribeNotes = onSnapshot(q, (snapshot) => {
    allNotes.value = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    isLoadingNotes.value = false;
  }, (error) => {
    console.error("Error fetching notes:", error);
    notesFailed.value = true;
    isLoadingNotes.value = false;
  });
  document.addEventListener('visibilitychange', saveWhenHidden);
});

onUnmounted(() => {
  if (unsubscribeNotes) unsubscribeNotes();
  document.removeEventListener('visibilitychange', saveWhenHidden);
  noteSaver.flushAll();
});

// Newest first. The order holds still while someone is typing, because moving
// a note on the page would take the cursor out of it.
const noteOrder = ref([]);
const updateNoteOrder = () => {
  const ids = allNotes.value.map(n => n.id);
  if (document.activeElement?.closest('.note-content')) {
    const added = ids.filter(id => !noteOrder.value.includes(id));
    noteOrder.value = [...added, ...noteOrder.value.filter(id => ids.includes(id))];
  } else {
    noteOrder.value = ids;
  }
};
watch(allNotes, updateNoteOrder);
const onEditEnd = (noteId) => {
  noteSaver.flush(noteId);
  // Wait a moment before sorting, so that notes don't move under a click.
  setTimeout(updateNoteOrder, 1500);
};
const activeNotes = computed(() => {
  const byId = new Map(allNotes.value.filter(n => !n.isDeleted).map(n => [n.id, n]));
  return noteOrder.value.filter(id => byId.has(id)).map(id => byId.get(id));
});

// Text that has not been saved yet stays in `drafts`, and is what the editor shows.
const drafts = shallowReactive(new Map());
const noteStatus = shallowReactive(new Map());
const noteSaver = createNoteSaver(
  (id, content) => updateDoc(doc(db, 'notes', id), {
    content,
    lastEditedAt: serverTimestamp(),
    lastEditedBy: user.value.email,
  }),
  {
    drafts,
    onStatus: (id, status) => {
      noteStatus.set(id, status);
      if (status === 'saved') setTimeout(() => { if (noteStatus.get(id) === 'saved') noteStatus.delete(id); }, 2000);
    },
  },
);
const saveWhenHidden = () => { if (document.visibilityState === 'hidden') noteSaver.flushAll(); };

const createNewNote = async () => {
  isCreatingNote.value = true;
  try {
    await addDoc(collection(db, "notes"), {
      content: '<h2>New Note</h2><p></p>', // Start with a title for better UX
      createdAt: serverTimestamp(),
      createdBy: user.value.email,
      lastEditedAt: serverTimestamp(),
      lastEditedBy: user.value.email,
      isDeleted: false,
      deletedAt: null,
    });
  } catch (e) {
    console.error("Error creating note: ", e);
    setStatus('The note could not be created. Please try again.', 'error');
  } finally {
    isCreatingNote.value = false;
  }
};

const moveToRecycleBin = async (noteId) => {
  if (!confirm('Are you sure you want to move this note to the recycle bin?')) return;
  try {
    noteSaver.flush(noteId);
    await updateDoc(doc(db, 'notes', noteId), { isDeleted: true, deletedAt: serverTimestamp() });
  } catch (e) {
    console.error("Error deleting note: ", e);
    setStatus('The note could not be moved to the recycle bin. Please try again.', 'error');
  }
};

// --- Image Explorer State & Logic ---
const images = ref([]);
const imagesLoaded = ref(false);
const isLoadingImages = ref(false);
const imagesFailed = ref(false);

const loadImages = async () => {
  isLoadingImages.value = true;
  imagesFailed.value = false;
  imagesLoaded.value = true;
  const listRef = storageRef(storage, 'images');
  try {
    const res = await listAll(listRef);
    const imagePromises = res.items.map(async (itemRef) => {
      const [url, metadata] = await Promise.all([getDownloadURL(itemRef), getMetadata(itemRef)]);
      const customMeta = metadata.customMetadata || {};
      return {
        name: itemRef.name,
        path: itemRef.fullPath,
        url,
        uploaderEmail: customMeta.uploaderEmail || 'N/A',
        uploadTimestamp: customMeta.uploadTimestamp || metadata.timeCreated,
        remarks: customMeta.remarks || '',
      };
    });
    const fetchedImages = await Promise.all(imagePromises);
    images.value = fetchedImages.sort((a,b) => new Date(b.uploadTimestamp) - new Date(a.uploadTimestamp));
  } catch(e) {
    console.error("Error loading images: ", e);
    imagesFailed.value = true;
  }
  finally { isLoadingImages.value = false; }
};

const deleteImage = async (imagePath) => {
  if (!confirm('Are you sure you want to permanently delete this image?')) return;
  try {
    await deleteObject(storageRef(storage, imagePath));
    images.value = images.value.filter(img => img.path !== imagePath);
  } catch (e) {
    console.error("Error deleting image: ", e);
    setStatus('The image could not be deleted. Please try again.', 'error');
  }
};

const handleCopyClick = async (image) => {
  setStatus(`Copying ${image.name}...`, 'info', 0);
  const { ok, message } = await copyImageToClipboard(image.url);
  setStatus(message, ok ? 'success' : 'error');
};

const handleDownloadClick = async (image) => {
  if (!await forceFileDownload(image.url, image.name)) setStatus(`Failed to download ${image.name}.`, 'error');
};
</script>

<style scoped>
.notes-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(300px, 100%), 1fr)); gap: 12px; padding: 12px; }
.note-card { display: flex; flex-direction: column; background-color: var(--field); }
.note-card:has(.ProseMirror:focus) { outline: 2px solid var(--accent); outline-offset: -1px; }
.note-content { flex: 1; }
.note-footer { display: flex; align-items: center; min-height: var(--control-height); padding-left: 12px; background-color: var(--strip); border-top: 1px solid var(--line); }
.delete-note-btn { margin-left: auto; }

.save-status { font: 12px/20px var(--mono); color: var(--text-muted); }
.save-status.saved { color: var(--success-text); }
.save-status.error { color: var(--danger-text); }
.retry-btn { min-height: var(--control-height); padding: 0 4px; font: inherit; color: var(--text); text-decoration: underline; background: none; border: 0; cursor: pointer; }

.image-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(270px, 100%), 1fr)); gap: 12px; padding: 12px; }
.image-card { display: flex; flex-direction: column; overflow: hidden; }
.image-preview { display: block; width: 100%; height: 160px; object-fit: cover; }
.image-meta { flex: 1; display: flex; flex-direction: column; gap: 2px; padding: 8px 12px 12px; font: 12px/18px var(--mono); border-top: 1px solid var(--line); }
.image-remarks { margin-bottom: 2px; font-size: 13px; overflow-wrap: anywhere; }
.image-actions { display: flex; gap: 8px; margin-top: auto; padding-top: 8px; }
.image-actions .btn { flex: 1 0 auto; padding: 0 8px; }
.delete-btn { color: var(--danger-text); }
</style>
