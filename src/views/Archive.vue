<template>
  <div>
    <!-- Section 1: Sticky Notes -->
    <div class="card" v-motion-fade-visible-once>
      <div class="card-header">
        <h2>📝 Sticky Notes</h2>
        <div class="header-actions">
          <button class="btn btn-secondary" @click="isRecycleBinOpen = true">
            🗑️ Recycle Bin <span v-if="deletedNotesCount > 0" class="badge">{{ deletedNotesCount }}</span>
          </button>
          <button class="btn btn-primary" @click="createNewNote" :disabled="isCreatingNote">
            {{ isCreatingNote ? 'Creating...' : '+ New Note' }}
          </button>
        </div>
      </div>

      <div v-if="isLoadingNotes" class="loading-state">Loading notes...</div>
      <div v-else-if="notesFailed" class="empty-state">Notes could not be loaded. Check your connection, then open this page again.</div>
      <div v-else>
        <transition-group v-if="activeNotes.length > 0" name="grid" tag="div" class="notes-grid">
          <div v-for="note in activeNotes" :key="note.id" class="note-card">
            <div class="note-content" @focusout="onEditEnd">
              <TiptapEditor
                :model-value="drafts.get(note.id) ?? note.content"
                @update:modelValue="(newContent) => noteSaver.edit(note.id, newContent)"
              />
            </div>
            <div class="note-footer">
              <div class="note-meta">
                <span v-if="noteStatus.get(note.id) === 'saving'" class="save-status">Saving...</span>
                <span v-else-if="noteStatus.get(note.id) === 'saved'" class="save-status saved">✓ Saved</span>
                <span v-else-if="noteStatus.get(note.id) === 'error'" class="save-status error" role="alert">
                  Not saved. <button class="retry-btn" @click="noteSaver.flush(note.id)">Try again</button>
                </span>
              </div>
              <button @click.stop="moveToRecycleBin(note.id)" class="delete-note-btn" title="Move to Recycle Bin">🗑️</button>
            </div>
          </div>
        </transition-group>
        <div v-else class="empty-state">No active notes found. Click "+ New Note" to start.</div>
      </div>
    </div>


    <!-- Section 2: Image Explorer -->
    <div class="card" v-motion-fade-visible-once>
      <div class="card-header">
        <h2>🖼️ Image Archive</h2>
        <button v-if="!imagesLoaded" class="btn btn-secondary" @click="loadImages" :disabled="isLoadingImages">
          {{ isLoadingImages ? 'Loading...' : 'Load Images' }}
        </button>
      </div>
      
      <div v-if="imagesLoaded">
        <div v-if="isLoadingImages" class="loading-state">Loading images...</div>
        <div v-else-if="imagesFailed" class="empty-state">
          Images could not be loaded. <button class="retry-btn" @click="loadImages">Try again</button>
        </div>
        <div v-else-if="!images.length" class="empty-state">No images found in storage.</div>
        <transition-group v-else name="grid" tag="div" class="image-grid">
          <div v-for="image in images" :key="image.path" class="image-card">
            <a :href="image.url" target="_blank"><img :src="image.url" class="image-preview" loading="lazy" /></a>
            <div class="image-meta">
              <!-- FIXED: Display remarks -->
              <p v-if="image.remarks" class="image-remarks">"{{ image.remarks }}"</p>
              <p><strong>By:</strong> {{ image.uploaderEmail.split('@')[0] }}</p>
              <p><strong>On:</strong> {{ formatTimestamp(new Date(image.uploadTimestamp)) }}</p>
              <div class="image-actions">
                <button @click="handleCopyClick(image)" class="btn btn-small">Copy</button>
                <button @click="handleDownloadClick(image)" class="btn btn-small">Download</button>
                <button @click="deleteImage(image.path)" class="btn btn-small btn-danger">Delete</button>
              </div>
            </div>
          </div>
        </transition-group>
      </div>
    </div>
  <RecycleBinModal
    v-if="isRecycleBinOpen"
    @close="isRecycleBinOpen = false"
    @restore="restoreNote"
  />
  <StatusMessage :message="statusMessage" :type="statusType" />
  </div>
</template>

<script setup>
import { ref, shallowReactive, onMounted, onUnmounted, computed, watch } from 'vue';
import { useAuth } from '../composables/useAuth';
import { useStatus } from '../composables/useStatus';
import { db, storage } from '../services/firebase';
import { collection, query, onSnapshot, addDoc, updateDoc, serverTimestamp, doc, orderBy } from 'firebase/firestore';
import { listAll, getDownloadURL, getMetadata, ref as storageRef, deleteObject } from 'firebase/storage';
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
// Wait a moment before sorting, so that notes don't move under a click.
const onEditEnd = () => setTimeout(updateNoteOrder, 1500);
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

const restoreNote = async (noteId) => {
  try {
    await updateDoc(doc(db, 'notes', noteId), { isDeleted: false, deletedAt: null });
    setStatus('Note restored.', 'success');
  } catch (e) {
    console.error("Error restoring note: ", e);
    setStatus('The note could not be restored. Please try again.', 'error');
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
      const url = await getDownloadURL(itemRef);
      const metadata = await getMetadata(itemRef);
      const customMeta = metadata.customMetadata || {};
      return {
        name: itemRef.name,
        path: itemRef.fullPath,
        url,
        uploaderEmail: customMeta.uploaderEmail || 'N/A',
        uploadTimestamp: customMeta.uploadTimestamp || metadata.timeCreated,
        remarks: customMeta.remarks || '', // <-- FIXED: Correctly fetch remarks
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
.note-card {
  background-color: var(--background-secondary);
  border-radius: 8px;
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  transition: box-shadow 0.2s;
}
.note-card:focus-within {
  box-shadow: 0 0 0 2px var(--accent-primary);
  border-color: var(--accent-primary);
}
.note-content { padding: 1rem; flex-grow: 1; }
.note-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--border-color);
  background-color: #111111;
  min-height: 42px; /* Ensure footer has a consistent height */
}
.note-meta {
  font-size: 0.8rem;
  color: var(--text-secondary);
}

/* NEW Save Status Indicator Styles */
.save-status {
  font-size: 0.85rem;
  font-weight: 500;
  color: var(--text-secondary);
  transition: opacity 0.3s ease;
}
.save-status.saved {
  color: #4ade80; /* A success green */
}
.save-status.error { color: var(--error-color); }
.retry-btn { background: none; border: none; padding: 0.25rem; font: inherit; color: var(--text-primary); text-decoration: underline; cursor: pointer; }

.delete-note-btn { background: none; border: none; cursor: pointer; color: var(--text-secondary); font-size: 1.1rem; border-radius: 4px; padding: 0.25rem; }
.delete-note-btn:hover { color: var(--error-color); background-color: rgba(244, 63, 94, 0.1); }
.card { margin-bottom: 2rem; }
.card-header { display: flex; justify-content: space-between; align-items: center; }
.loading-state, .empty-state { padding: 3rem 1rem; text-align: center; color: var(--text-secondary); }

/* --- New Sticky Note Styles --- */
.notes-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 1.5rem;
  margin-top: 1.5rem;
}
.note-card {
  background-color: var(--background-secondary);
  border-radius: 8px;
  border: 1px solid var(--border-color);
  display: flex;
  flex-direction: column;
  transition: box-shadow 0.2s;
}
.note-card:focus-within {
  box-shadow: 0 0 0 2px var(--accent-primary);
  border-color: var(--accent-primary);
}
.note-content { padding: 1rem; flex-grow: 1; }
.note-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 0.75rem 1rem;
  border-top: 1px solid var(--border-color);
  background-color: #111111;
}
.note-meta { display: flex; align-items: center; gap: 0.5rem; font-size: 0.8rem; color: var(--text-secondary); }
.delete-note-btn { background: none; border: none; cursor: pointer; color: var(--text-secondary); font-size: 1.1rem; border-radius: 4px; padding: 0.25rem; }
.delete-note-btn:hover { color: var(--error-color); background-color: rgba(244, 63, 94, 0.1); }


/* --- Image Explorer Styles --- */
.image-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 1rem; margin-top: 1.5rem; }
.image-card { background: var(--background-secondary); border-radius: 8px; overflow: hidden; }
.image-preview { width: 100%; height: 150px; object-fit: cover; display: block; }
.image-meta { padding: 1rem; font-size: 0.9rem; }
.image-meta p { margin: 0 0 0.5rem 0; color: var(--text-secondary); }
.image-meta p strong { color: var(--text-primary); }
.image-remarks {
  font-style: italic;
  padding-left: 0.75rem;
  border-left: 3px solid var(--border-color);
  color: var(--text-primary) !important;
}
.image-actions { display: flex; gap: 0.5rem; margin-top: 1rem; }
.btn-small { padding: 0.4rem 0.8rem; font-size: 0.9rem; }
.btn-danger { background-color: var(--error-color); }

/* --- Grid Animation --- */
.grid-enter-active, .grid-leave-active { transition: all 0.4s ease; }
.grid-enter-from, .grid-leave-to { opacity: 0; transform: scale(0.9); }
</style>