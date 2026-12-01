<script setup lang="ts">
import { ChevronLeft, ChevronRight, SquareStack } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { coursesById, notes } from '../atlas';
import StudyPanel from '../components/StudyPanel.vue';
import { masteryLabels, masteryOptions, useProgress } from '../progress';
import type { Mastery } from '../progress';

const { progress, loading, error } = useProgress();
const pool = notes.filter(note => note.recall || note.quiz?.length);
const filter = ref<'all' | Mastery>('all');
const active = ref('');
const reviewable = computed(() => pool.filter(note => filter.value === 'all' || (progress.value[note.id]?.mastery ?? 'new') === filter.value));
const index = computed(() => reviewable.value.findIndex(note => note.id === active.value));
const note = computed(() => reviewable.value[index.value]);
watch(reviewable, available => {
  if (!available.some(item => item.id === active.value)) active.value = available[0]?.id ?? '';
}, { immediate: true });

function move(delta: number) {
  const next = reviewable.value[index.value + delta];
  if (next) active.value = next.id;
}
</script>

<template>
  <section class="inner-page">
    <header class="view-heading"><SquareStack class="view-icon" :size="25" /><h1>复习桌</h1><p>先尝试回忆，再看答案。按掌握度选择要复习的知识。</p></header>
    <template v-if="pool.length">
      <div class="review-controls">
        <div class="mastery-options" role="group" aria-label="按掌握度筛选">
          <button class="filter-chip" type="button" :aria-pressed="filter === 'all'" @click="filter = 'all'">全部</button>
          <button v-for="option in masteryOptions" :key="option" class="filter-chip" type="button" :disabled="loading" :aria-pressed="filter === option" @click="filter = option">{{ masteryLabels[option] }}</button>
        </div>
        <p aria-live="polite">{{ reviewable.length }} 个知识点</p>
      </div>
      <div v-if="note" class="review-card">
        <header class="review-card-heading">
          <div><p>{{ coursesById.get(note.course)?.title }} / {{ note.chapter }}</p><h2><RouterLink :to="{ name: 'knowledge', params: { id: note.id } }">{{ note.title }}</RouterLink></h2></div>
          <div class="review-pagination"><button type="button" class="icon-button" aria-label="上一题" :disabled="index === 0" @click="move(-1)"><ChevronLeft :size="19" /></button><span>{{ index + 1 }} / {{ reviewable.length }}</span><button type="button" class="icon-button" aria-label="下一题" :disabled="index + 1 === reviewable.length" @click="move(1)"><ChevronRight :size="19" /></button></div>
        </header>
        <StudyPanel :key="note.id" :note="note" />
      </div>
      <div v-else class="empty-state"><h2>此筛选下没有复习材料</h2><button class="button secondary" type="button" @click="filter = 'all'">查看全部</button></div>
    </template>
    <div v-else class="empty-state"><SquareStack :size="32" :stroke-width="1.4" /><h2>还没有复习材料</h2><p>带有主动回忆或自测的知识点会显示在这里。</p><RouterLink class="button secondary" :to="{ name: 'courses' }">浏览课程</RouterLink></div>
    <p v-if="error && !note" class="form-error" role="status">{{ error }}</p>
  </section>
</template>
