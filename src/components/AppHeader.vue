<template>
  <header class="header">
    <h1>Returns Calculator v3.4</h1>
    <span class="shift">Shift {{ shift }}</span>
    <button class="btn btn-quiet logout" @click="handleLogout">Logout</button>
  </header>
</template>

<script setup>
import { ref, onMounted, onUnmounted } from 'vue';
import { useRouter } from 'vue-router';
import { useAuth } from '../composables/useAuth';
import { getShift } from '../utils/returns.js';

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
.header { display: flex; align-items: center; gap: 14px; }
h1 { font-size: 20px; font-weight: 600; white-space: nowrap; }
.shift { padding: 2px 12px; font-size: 14px; color: var(--on-tint); background-color: var(--tint); border-radius: 13px; white-space: nowrap; }
.logout { margin-left: auto; margin-right: -12px; padding: 0 12px; }

@media (max-width: 400px) {
  .header { gap: 10px; }
  h1 { font-size: 17px; }
  .shift { padding: 2px 10px; }
}
@media (max-width: 350px) {
  .header { gap: 8px; }
  h1 { font-size: 14px; }
  .shift { padding: 2px 8px; font-size: 13px; }
  .logout { font-size: 14px; }
}
</style>
