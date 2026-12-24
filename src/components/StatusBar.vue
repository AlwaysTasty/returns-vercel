<template>
  <footer class="status-bar">
    <span class="connection" :class="{ offline: !isOnline }">{{ isOnline ? 'Online' : 'Offline' }}</span>
    <span class="account">{{ user?.email }}</span>
    <span class="clock">{{ formatTimestamp(now) }}:{{ String(now.getSeconds()).padStart(2, '0') }}</span>
    <span v-if="build">build {{ build }}</span>
  </footer>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useAuth } from '../composables/useAuth';
import { formatTimestamp } from '../utils/formatters.js';

const { user } = useAuth();
const build = __BUILD_ID__; // Filled in by Vite, see buildId.js

const isOnline = ref(navigator.onLine);
const updateConnection = () => { isOnline.value = navigator.onLine; };

const now = ref(new Date());
let timer = null;

onMounted(() => {
  timer = setInterval(() => { now.value = new Date(); }, 1000);
  window.addEventListener('online', updateConnection);
  window.addEventListener('offline', updateConnection);
});
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener('online', updateConnection);
  window.removeEventListener('offline', updateConnection);
});
</script>

<style scoped>
.status-bar { position: sticky; bottom: 0; z-index: 10; display: flex; font: 12px/25px var(--mono); color: var(--text-muted); background-color: var(--strip); border-top: 1px solid var(--line); }
.status-bar > span { padding: 0 12px; white-space: nowrap; }
.status-bar > span + span { border-left: 1px solid var(--line); }
.connection::before { content: ''; display: inline-block; width: 8px; height: 8px; margin-right: 8px; background-color: var(--success-text); }
.connection.offline { color: var(--danger-text); }
.connection.offline::before { background-color: var(--danger-text); }
.account { min-width: 0; overflow: hidden; text-overflow: ellipsis; }
.status-bar > .clock { margin-left: auto; }

/* On phones it sits at the end of the page, clear of the keyboard and the buttons */
@media (max-width: 768px) {
  .status-bar { position: static; }
  .status-bar > span { padding: 0 8px; }
  .account { display: none; }
}
</style>
