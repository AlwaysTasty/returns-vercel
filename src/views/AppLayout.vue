<template>
  <div class="app-shell">
    <AppHeader />
    <Navigation />
    <main class="content"><router-view /></main>
    <StatusBar />
  </div>
</template>

<script setup>
import AppHeader from '../components/AppHeader.vue';
import Navigation from '../components/Navigation.vue';
import StatusBar from '../components/StatusBar.vue';
</script>

<style scoped>
.app-shell { display: flex; flex-direction: column; min-height: 100vh; }
.content { flex: 1; padding: var(--edge); }
</style>
