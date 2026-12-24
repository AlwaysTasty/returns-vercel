<template>
  <!-- The browser's own dialog keeps the keyboard inside it and gives the focus back when it closes. -->
  <dialog
    ref="dialog"
    class="modal panel"
    :aria-label="title"
    @cancel.prevent="$emit('close')"
    @pointerdown="pressedOutside = $event.target === dialog"
    @click.self="pressedOutside && $emit('close')"
  >
    <div class="modal-body">
      <div class="modal-header">
        <h3>{{ title }}</h3>
        <button class="btn btn-icon close-btn" title="Close" aria-label="Close" @click="$emit('close')"><AppIcon name="close" /></button>
      </div>
      <slot />
      <div v-if="$slots.footer" class="modal-footer"><slot name="footer" /></div>
    </div>
  </dialog>
</template>

<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue';
import AppIcon from './AppIcon.vue';

defineProps({ title: { type: String, required: true } });
defineEmits(['close']);

const dialog = ref(null);
// A drag that starts inside and ends outside must not close the pop-up.
const pressedOutside = ref(false);

onMounted(() => dialog.value.showModal());
onBeforeUnmount(() => dialog.value.close());
</script>

<style scoped>
.modal { width: calc(100% - 32px); max-width: 600px; max-height: calc(100% - 32px); padding: 0; color: var(--text); border-color: var(--field-line); overflow: hidden; animation: appear 0.12s var(--ease); }
.modal::backdrop { background-color: rgba(5, 8, 11, 0.75); animation: appear 0.12s var(--ease); }
.modal-body { display: flex; flex-direction: column; max-height: calc(100vh - 34px); }
.modal-header { display: flex; justify-content: space-between; align-items: center; padding: 4px 4px 4px 12px; background-color: var(--strip); border-bottom: 1px solid var(--line); }
.modal-footer { display: flex; justify-content: flex-end; gap: 8px; padding: 8px; background-color: var(--strip); border-top: 1px solid var(--line); }
@keyframes appear { from { opacity: 0; } }
</style>
