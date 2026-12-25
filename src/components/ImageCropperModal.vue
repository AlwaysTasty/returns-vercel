<template>
  <BaseModal title="Crop Image" @close="$emit('close')">
    <div class="cropper-container">
      <Cropper
        ref="cropperRef"
        class="cropper"
        :src="src"
        :stencil-props="{ aspectRatio: 16 / 10 }"
        @ready="isReady = true"
        @error="errorMessage = 'This image cannot be opened in this browser.'"
      />
    </div>
    <p v-if="errorMessage" class="crop-error" role="alert">{{ errorMessage }}</p>
    <template #footer>
      <button class="btn btn-secondary" @click="$emit('close')">Cancel</button>
      <button class="btn btn-primary" :disabled="!isReady" @click="cropAndSave">Apply Crop</button>
    </template>
  </BaseModal>
</template>

<script setup>
import { ref } from 'vue';
import { Cropper } from 'vue-advanced-cropper';
import 'vue-advanced-cropper/dist/style.css';
import BaseModal from './BaseModal.vue';

defineProps({ src: { type: String, required: true } });
const emit = defineEmits(['close', 'crop']);

const cropperRef = ref(null);
const isReady = ref(false);
const errorMessage = ref('');

const cropAndSave = () => {
  const { canvas } = cropperRef.value.getResult();
  canvas.toBlob((blob) => {
    if (blob) emit('crop', blob);
    else errorMessage.value = 'Cropping failed. Please try again.';
  }, 'image/jpeg', 0.95);
};
</script>

<style scoped>
.cropper-container { height: 60vh; max-height: 500px; min-height: 0; background-color: var(--field); }
.cropper { width: 100%; height: 100%; }
.crop-error { padding: 12px 24px; color: var(--danger-text); }
</style>
