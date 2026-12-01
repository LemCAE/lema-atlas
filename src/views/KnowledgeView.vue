<script setup lang="ts">
import { BookOpen, ChevronRight, Network } from 'lucide-vue-next';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { byId, coursesById, edges, relations, statusLabels, typeLabels } from '../atlas';
import StudyPanel from '../components/StudyPanel.vue';
import { renderInline, renderMarkdown } from '../markdown';

const route = useRoute();
const note = computed(() => typeof route.params.id === 'string' ? byId.get(route.params.id) : undefined);
const course = computed(() => note.value ? coursesById.get(note.value.course) : undefined);
const content = computed(() => note.value ? renderMarkdown(note.value.body) : '');
const outgoing = computed(() => note.value?.related ?? []);
const downstream = computed(() => note.value ? edges.filter(edge => edge.type === 'prerequisite' && edge.source === note.value?.id) : []);
const formats = { pdf: 'PDF 页', pptx: '幻灯片', docx: '段落', md: '行', txt: '行' };
</script>

<template>
  <section v-if="note" class="inner-page knowledge-page">
    <nav class="breadcrumbs" aria-label="当前位置">
      <RouterLink :to="{ name: 'courses' }">课程</RouterLink><ChevronRight :size="14" />
      <RouterLink :to="{ name: 'courses', params: { course: note.course } }">{{ course?.title }}</RouterLink><ChevronRight :size="14" />
      <span>{{ note.chapter }}</span>
    </nav>
    <header class="knowledge-heading">
      <div class="knowledge-meta"><span class="type-label">{{ typeLabels[note.type] }}</span><span>{{ statusLabels[note.status] }}</span><span v-if="note.section">{{ note.section }}</span></div>
      <h1>{{ note.title }}</h1>
      <p v-if="note.summary" class="knowledge-summary" v-html="renderInline(note.summary)" />
    </header>
    <div class="knowledge-layout">
      <div class="knowledge-main">
        <article class="knowledge-body prose" :aria-label="note.title" v-html="content" />
        <dl v-if="note.details" class="knowledge-fields">
          <template v-for="(text, field) in note.details" :key="field"><dt>{{ course?.fields[field] ?? field }}</dt><dd v-html="renderInline(text)" /></template>
        </dl>
        <StudyPanel :key="note.id" :note="note" heading="学习与复习" />
      </div>
      <aside class="knowledge-side" aria-label="知识关系和教材来源">
        <section class="source-box">
          <h2><BookOpen :size="17" />教材与来源</h2><p class="source-title">{{ note.source.title }}</p><p>{{ note.source.locator }}</p>
          <p v-if="note.source.units?.length && note.source.format">{{ formats[note.source.format] }} {{ note.source.units.join('、') }}</p>
          <p>更新于 <time :datetime="note.updated_at">{{ note.updated_at }}</time></p>
        </section>
        <section v-if="note.prerequisites.length" class="knowledge-links">
          <h2>前置知识</h2>
          <RouterLink v-for="id in note.prerequisites" :key="id" :to="{ name: 'knowledge', params: { id } }">{{ byId.get(id)?.title }}<ChevronRight :size="15" /></RouterLink>
        </section>
        <section v-if="outgoing.length || downstream.length" class="knowledge-links">
          <h2>关联知识</h2>
          <RouterLink v-for="edge in outgoing" :key="`${edge.id}:${edge.type}`" :to="{ name: 'knowledge', params: { id: edge.id } }"><span>{{ byId.get(edge.id)?.title }}<small>{{ relations[edge.type].label }}</small></span><ChevronRight :size="15" /></RouterLink>
          <RouterLink v-for="edge in downstream" :key="edge.target" :to="{ name: 'knowledge', params: { id: edge.target } }"><span>{{ byId.get(edge.target)?.title }}<small>后续知识</small></span><ChevronRight :size="15" /></RouterLink>
        </section>
        <RouterLink class="button secondary" :to="{ name: 'graph', query: { focus: note.id } }"><Network :size="17" />在图谱中查看</RouterLink>
      </aside>
    </div>
  </section>
  <div v-else class="empty-state missing"><h1>找不到这个知识点</h1><RouterLink :to="{ name: 'courses' }" class="button primary">返回课程书架</RouterLink></div>
</template>
