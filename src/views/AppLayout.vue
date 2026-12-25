<template>
  <div class="app-wrapper">
    <AppHeader />
    <Navigation />
    <main class="content-wrapper">
      <router-view />
    </main>
  </div>
</template>

<script setup>
import AppHeader from '../components/AppHeader.vue';
import Navigation from '../components/Navigation.vue';
</script>

<style scoped>
.content-wrapper { margin-top: 24px; }
</style>
