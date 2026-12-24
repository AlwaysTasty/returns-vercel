<template>
  <transition name="status">
    <p v-if="message" class="floating-status" :class="type" role="status">{{ message }}</p>
  </transition>
</template>

<script setup>
// A message that stays in view wherever the page is scrolled to.
defineProps({ message: { type: String, default: '' }, type: { type: String, default: 'info' } });
</script>

<style scoped>
.floating-status { position: fixed; left: 50%; bottom: 1.5rem; transform: translateX(-50%); z-index: 900; width: max-content; max-width: calc(100vw - 2rem); box-sizing: border-box; margin: 0; padding: 0.75rem 1.25rem; border-radius: 8px; border: 1px solid var(--border-color); background-color: #313138; color: var(--text-primary); }
.floating-status.success { border-color: #4ade80; }
.floating-status.error { border-color: var(--error-color); }
.status-enter-active, .status-leave-active { transition: opacity 0.15s ease; }
.status-enter-from, .status-leave-to { opacity: 0; }
</style>
