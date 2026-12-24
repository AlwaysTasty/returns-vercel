<template>
  <header class="header">
    <h1>Returns Calculator v3.4</h1>
    <span class="shift">Shift {{ shift }}</span>
    <span class="shift-hours">{{ SHIFT_HOURS[shift] }}</span>
    <button class="btn btn-quiet logout" @click="handleLogout">Logout</button>
  </header>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../composables/useAuth';
import { getShift, SHIFT_HOURS } from '../utils/returns.js';

const router = useRouter();
const { logout } = useAuth();

const shift = ref(getShift(new Date()));
let timer = null;
onMounted(() => { timer = setInterval(() => { shift.value = getShift(new Date()); }, 60 * 1000); });
onUnmounted(() => clearInterval(timer));

const handleLogout = async () => {
  if (!confirm('Are you sure you want to log out?')) return;
  try {
    await logout();
    router.push({ name: 'Login' });
  } catch (error) {
    console.error("Error logging out:", error);
    alert('Failed to log out. Please try again.');
  }
};
</script>

<style scoped>
.header { display: flex; align-items: center; gap: 12px; min-height: 40px; padding: 0 var(--edge); background-color: var(--strip); border-bottom: 1px solid var(--line); }
h1 { font-size: 14px; font-weight: 600; white-space: nowrap; }
.shift { padding: 0 8px; font: 12px/20px var(--mono); white-space: nowrap; border: 1px solid var(--field-line); border-radius: var(--radius); }
.shift-hours { font: 12px/20px var(--mono); color: var(--text-muted); white-space: nowrap; }
.logout { margin-left: auto; margin-right: -12px; }

@media (max-width: 768px) {
  .header { min-height: 44px; }
  .shift-hours { display: none; }
}
@media (max-width: 350px) { .header { gap: 8px; } }
</style>
