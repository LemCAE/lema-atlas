<script setup lang="ts">
import { ChevronRight } from 'lucide-vue-next';
import { courses, iconFor, notes } from '../atlas';

const counts = new Map(courses.map(course => [course.id, notes.filter(note => note.course === course.id).length]));
</script>

<template>
  <div class="course-shelf">
    <RouterLink v-for="course in courses" :key="course.id" class="course-card" :data-tone="course.color" :to="{ name: 'courses', params: { course: course.id } }">
      <div class="course-card-top"><span class="discipline-icon"><component :is="iconFor(course)" :size="21" :stroke-width="1.7" /></span><ChevronRight :size="17" class="course-chevron" /></div>
      <h3>{{ course.title }}</h3>
      <p class="course-english" lang="en">{{ course.en }}</p>
      <p class="course-description">{{ course.description }}</p>
      <span class="course-count">{{ counts.get(course.id) ? `${counts.get(course.id)} 个知识点` : '待补充资料' }}</span>
    </RouterLink>
  </div>
</template>
