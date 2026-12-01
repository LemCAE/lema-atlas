<script setup lang="ts">
import { BookOpen, ChevronRight, Network } from 'lucide-vue-next';
import { defineAsyncComponent } from 'vue';
import { edges, local, notes } from '../atlas';
import CourseShelf from '../components/CourseShelf.vue';

const KnowledgeGraph = defineAsyncComponent(() => import('../components/KnowledgeGraph.vue'));
const degree = new Map<string, number>();
for (const { source, target } of edges) {
  degree.set(source, (degree.get(source) ?? 0) + 1);
  degree.set(target, (degree.get(target) ?? 0) + 1);
}
const initial = [...notes].sort((a, b) => (degree.get(b.id) ?? 0) - (degree.get(a.id) ?? 0))[0];
</script>

<template>
  <section class="hero">
    <div class="hero-copy">
      <p class="hero-kicker" lang="en">Personal Knowledge Atlas</p>
      <h1>知识探索地图</h1>
      <p class="hero-description">从教材出发，沿着概念与公式之间的联系，查阅所学、梳理前置知识并温习。</p>
      <RouterLink class="button primary" :to="{ name: 'courses' }"><BookOpen :size="18" />浏览课程</RouterLink>
    </div>
    <figure class="cover-map">
      <div class="map-caption"><span><Network :size="16" />知识图谱</span><RouterLink :to="{ name: 'graph', query: initial ? { focus: initial.id } : {} }">打开图谱<ChevronRight :size="15" /></RouterLink></div>
      <KnowledgeGraph v-if="initial" :key="initial.id" :focus="initial.id" compact />
      <div v-else class="map-empty"><Network :size="38" :stroke-width="1.25" /><strong>{{ local ? '等待导入教材' : '暂无公开知识' }}</strong><span>{{ local ? '导入后，知识点和关系会出现在这里。' : '经核验和批准的知识会显示在这里。' }}</span></div>
    </figure>
  </section>

  <section class="home-courses" aria-labelledby="home-courses-title">
    <div class="section-heading"><h2 id="home-courses-title">课程书架</h2><RouterLink :to="{ name: 'courses' }">全部课程 <ChevronRight :size="16" /></RouterLink></div>
    <CourseShelf />
  </section>
</template>
