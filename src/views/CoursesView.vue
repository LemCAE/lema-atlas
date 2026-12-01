<script setup lang="ts">
import { BookOpen, ChevronRight, LibraryBig } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { chapterGroups, courses, coursesById, iconFor, local, typeLabels } from '../atlas';
import CourseShelf from '../components/CourseShelf.vue';

const route = useRoute();
const requested = computed(() => typeof route.params.course === 'string' ? route.params.course : '');
const course = computed(() => coursesById.get(requested.value));
const chapters = computed(() => Array.from(chapterGroups(requested.value)));
const selected = ref('');
watch(chapters, list => { selected.value = list[0]?.[0] ?? ''; }, { immediate: true });
const sections = computed(() => chapters.value.find(([title]) => title === selected.value)?.[1]);
</script>

<template>
  <div class="inner-page">
    <nav v-if="requested" aria-label="当前位置" class="breadcrumbs"><RouterLink :to="{ name: 'courses' }">课程</RouterLink><ChevronRight :size="14" /><span>{{ course?.title ?? '课程未找到' }}</span></nav>
    <template v-if="!requested">
      <header class="view-heading"><LibraryBig class="view-icon" :size="25" /><h1>课程书架</h1><p>按课程和章节找知识，回到教材对应的位置。</p></header>
      <CourseShelf />
    </template>
    <template v-else-if="course">
      <header class="view-heading" :data-tone="course.color">
        <span class="discipline-icon"><component :is="iconFor(course)" :size="23" /></span>
        <h1>{{ course.title }}</h1><p>{{ course.description }}</p>
      </header>
      <nav class="course-tabs" aria-label="切换课程">
        <RouterLink v-for="item in courses" :key="item.id" :to="{ name: 'courses', params: { course: item.id } }">{{ item.title }}</RouterLink>
      </nav>
      <div v-if="sections" class="chapter-layout">
        <aside class="chapter-sidebar">
          <h2>章节</h2>
          <button v-for="[title] in chapters" :key="title" type="button" :aria-pressed="title === selected" @click="selected = title">{{ title }}</button>
        </aside>
        <section class="chapter-content" :aria-label="selected">
          <h2>{{ selected }}</h2>
          <div v-for="[section, items] in sections" :key="section" class="note-group">
            <h3>{{ section }}</h3>
            <RouterLink v-for="note in items" :key="note.id" class="note-row" :to="{ name: 'knowledge', params: { id: note.id } }">
              <div><strong>{{ note.title }}</strong><p v-if="note.summary && !note.summary.includes('$')">{{ note.summary }}</p></div><span class="type-label">{{ typeLabels[note.type] }}</span><ChevronRight :size="17" />
            </RouterLink>
          </div>
        </section>
      </div>
      <div v-else class="empty-state"><BookOpen :size="32" :stroke-width="1.4" /><h2>还没有知识点</h2><p>{{ local ? '将教材放入 materials/inbox，再调用 $lematlas-ingest。' : '本课程暂无已公开的内容。' }}</p></div>
    </template>
    <div v-else class="empty-state"><h1>找不到这门课程</h1><RouterLink class="button secondary" :to="{ name: 'courses' }">返回课程书架</RouterLink></div>
  </div>
</template>
