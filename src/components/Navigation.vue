<template>
  <nav class="nav-links">
    <RouterLink to="/returns">Returns</RouterLink>
    <RouterLink to="/upload">Upload</RouterLink>
    <RouterLink to="/download">Download</RouterLink>
    <RouterLink to="/files">Files</RouterLink>
    <RouterLink to="/archive">Archive</RouterLink>
    <RouterLink to="/settings">Settings</RouterLink>
  </nav>
</template>

<script setup>
import { RouterLink } from 'vue-router'
</script>

<style scoped>
.nav-links { display: flex; flex-wrap: wrap; margin: 4px -14px 0; border-bottom: 1px solid var(--line); }
.nav-links a { padding: 0 14px; line-height: 42px; border-bottom: 3px solid transparent; font-weight: 500; color: var(--text-muted); text-decoration: none; transition: color 0.14s var(--ease); }
.nav-links a:hover { color: var(--text); }
.nav-links a.router-link-exact-active { color: var(--text); border-bottom-color: var(--accent); }

@media (max-width: 768px) {
  .nav-links { margin: 0 -4px; justify-content: space-between; }
  .nav-links a { padding: 0 4px; font-size: 14px; }
}
</style>
