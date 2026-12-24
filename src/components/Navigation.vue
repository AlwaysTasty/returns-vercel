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
/* Tabs like an editor's: the open one joins the page below it */
.nav-links { display: flex; padding: 0 var(--edge); background-color: var(--strip); box-shadow: inset 0 -1px var(--line); }
.nav-links a { padding: 0 16px; line-height: 34px; color: var(--text-muted); text-decoration: none; border: 1px solid var(--line); border-width: 0 1px 1px 0; border-top: 2px solid transparent; transition: color 0.1s var(--ease); }
.nav-links a:first-child { border-left-width: 1px; }
.nav-links a:hover { color: var(--text); }
.nav-links a.router-link-exact-active { color: var(--text); background-color: var(--bg); border-top-color: var(--accent); border-bottom-color: var(--bg); }
.nav-links a:focus-visible { outline-offset: -2px; }

@media (max-width: 768px) {
  .nav-links { padding: 0; }
  .nav-links a { flex: 1 1 auto; padding: 0 2px; line-height: 42px; text-align: center; }
  .nav-links a:first-child { border-left-width: 0; }
  .nav-links a:last-child { border-right-width: 0; }
}
</style>
