<template>
  <transition name="status">
    <p v-if="message" class="status" :class="[type, { floating }]" role="status">{{ message }}</p>
  </transition>
</template>

<script setup>
defineProps({
  message: { type: String, default: '' },
  type: { type: String, default: 'info' }, // info, success or error
  // Stays in view at the bottom of the window, for pages where the button may be far from the message.
  floating: { type: Boolean, default: false },
});
</script>

<style scoped>
.status { padding: 6px 12px; font-family: var(--mono); border: 1px solid var(--field-line); border-left: 3px solid var(--text-muted); border-radius: var(--radius); background-color: var(--strip); }
.status.success { border-left-color: var(--success-text); }
.status.error { border-left-color: var(--danger-text); }
.floating { position: fixed; left: 50%; bottom: 40px; z-index: 900; transform: translateX(-50%); width: max-content; max-width: calc(100vw - 32px); }
.status-enter-active, .status-leave-active { transition: opacity 0.12s var(--ease); }
.status-enter-from, .status-leave-to { opacity: 0; }
</style>
