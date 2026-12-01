<script setup lang="ts">
import { BookOpen, LibraryBig, LockKeyhole, Network, Search, SquareStack } from 'lucide-vue-next';
import { onMounted, onUnmounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { local } from './atlas';
import SearchDialog from './components/SearchDialog.vue';

const route = useRoute();
const searchDialog = ref<InstanceType<typeof SearchDialog>>();
function keyboard(event: KeyboardEvent) {
  if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
    event.preventDefault();
    searchDialog.value?.open();
  }
}
onMounted(() => window.addEventListener('keydown', keyboard));
onUnmounted(() => window.removeEventListener('keydown', keyboard));
</script>

<template>
  <a class="skip-link" href="#main-content" @click.prevent="($event.currentTarget as HTMLElement).ownerDocument.getElementById('main-content')?.focus()">跳到正文</a>
  <header class="site-header">
    <div class="shell header-inner">
      <RouterLink :to="{ name: 'home' }" class="brand" aria-label="LemAtlas 首页">
        <span class="brand-mark"><BookOpen :size="19" :stroke-width="1.8" /></span><span>LemAtlas</span>
      </RouterLink>
      <nav class="primary-nav" aria-label="主导航">
        <RouterLink :to="{ name: 'courses' }" :class="{ current: route.name === 'knowledge' || route.name === 'courses' }"><LibraryBig :size="17" />课程</RouterLink>
        <RouterLink :to="{ name: 'graph' }"><Network :size="17" />图谱</RouterLink>
        <RouterLink :to="{ name: 'review' }"><SquareStack :size="17" />复习</RouterLink>
      </nav>
      <div class="header-actions">
        <button type="button" class="search-trigger" aria-label="搜索知识" @click="searchDialog?.open()"><Search :size="16" /><span>搜索知识</span><kbd>Ctrl K</kbd></button>
        <span v-if="local" class="workspace-label"><LockKeyhole :size="13" /> 本地</span>
        <span v-else class="workspace-label">公开</span>
      </div>
    </div>
  </header>
  <main id="main-content" class="shell page" tabindex="-1"><RouterView /></main>
  <footer class="site-footer shell">
    <span class="footer-brand">LemAtlas</span><span>{{ local ? '私人工作区 · 学习记录保存在当前浏览器' : '公开知识地图 · 学习记录保存在当前浏览器' }}</span>
  </footer>
  <SearchDialog ref="searchDialog" />
</template>
