<template>
  <BaseModal title="Recycle Bin" @close="$emit('close')">
    <div class="bin">
      <p class="muted">Notes in the recycle bin are automatically deleted forever after 14 days.</p>
      <StatusMessage :message="statusMessage" :type="statusType" />
      <div v-if="isLoading" class="state">Loading deleted notes...</div>
      <div v-else-if="loadFailed" class="state">Deleted notes could not be loaded. Check your connection, then try again.</div>
      <div v-else-if="!deletedNotes.length" class="state">The recycle bin is empty.</div>
      <ul v-else>
        <li v-for="note in deletedNotes" :key="note.id">
          <div class="note-info">
            <div class="note-content-preview">{{ previewOf(note) }}</div>
            <small class="muted">Deleted on: {{ formatTimestamp(note.deletedAt) }}</small>
          </div>
          <button class="btn btn-secondary" @click="restoreNote(note.id)">Restore</button>
        </li>
      </ul>
    </div>
  </BaseModal>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { db } from '../services/firebase';
import { collection, doc, query, where, onSnapshot, orderBy, updateDoc } from 'firebase/firestore';
import { useStatus } from '../composables/useStatus';
import { formatTimestamp, htmlToText } from '../utils/formatters.js';
import BaseModal from './BaseModal.vue';
import StatusMessage from './StatusMessage.vue';

defineEmits(['close']);

const { statusMessage, statusType, setStatus } = useStatus();
const deletedNotes = ref([]);
const isLoading = ref(true);
const loadFailed = ref(false);
const previewOf = (note) => htmlToText(note.content || '').slice(0, 150) || 'Empty Note';
let unsubscribe = null;

onMounted(() => {
  const q = query(collection(db, "notes"), where("isDeleted", "==", true), orderBy("deletedAt", "desc"));
  unsubscribe = onSnapshot(q, (snapshot) => {
    deletedNotes.value = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    isLoading.value = false;
  }, (error) => {
    console.error("Error fetching deleted notes:", error);
    loadFailed.value = true;
    isLoading.value = false;
  });
});

onUnmounted(() => {
  if (unsubscribe) unsubscribe();
});

const restoreNote = async (noteId) => {
  try {
    await updateDoc(doc(db, 'notes', noteId), { isDeleted: false, deletedAt: null });
    setStatus('Note restored.', 'success');
  } catch (error) {
    console.error("Error restoring note:", error);
    setStatus('The note could not be restored. Please try again.', 'error');
  }
};
</script>

<style scoped>
.bin { display: flex; flex-direction: column; gap: 12px; padding: 12px; overflow-y: auto; }
ul { list-style: none; margin: 0; padding: 0; }
li { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 8px 0; border-top: 1px solid var(--line); }
.note-info { min-width: 0; font-family: var(--mono); overflow-wrap: anywhere; }
</style>
