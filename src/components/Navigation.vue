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
.nav-links { display: flex; flex-wrap: wrap; gap: 4px; margin: 8px -14px 0; }
.nav-links a { position: relative; padding: 0 14px; line-height: 44px; color: var(--text-muted); text-decoration: none; border-radius: var(--radius-control); transition: background-color 0.15s var(--ease), color 0.15s var(--ease); }
/* The short blue line under the current page */
.nav-links a::after { content: ''; position: absolute; left: 14px; right: 14px; bottom: 2px; height: 3px; border-radius: 2px; }
.nav-links a.router-link-exact-active { color: var(--text); }
.nav-links a.router-link-exact-active::after { background-color: var(--accent); }
@media (hover: hover) { .nav-links a:hover { color: var(--text); background-color: var(--panel); } }

@media (max-width: 768px) {
  .nav-links { gap: 0; margin: 0 -4px; justify-content: space-between; }
  .nav-links a { padding: 0 4px; font-size: 14px; }
  .nav-links a::after { left: 4px; right: 4px; }
}
</style>
