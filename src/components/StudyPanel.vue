<script setup lang="ts">
import { BookOpenCheck, Check, CircleHelp, RotateCcw } from 'lucide-vue-next';
import { computed, ref } from 'vue';
import { renderInline } from '../markdown';
import { masteryLabels, masteryOptions, useProgress } from '../progress';
import type { Note } from '../types';

const props = defineProps<{ note: Note; heading?: string }>();
const { progress, loading, error, recordAction } = useProgress();
const entry = computed(() => progress.value[props.note.id]);
const reveal = ref(false);
const responses = ref<Record<number, number>>({});
const saving = ref(false);

async function revealAnswer() {
  reveal.value = !reveal.value;
  if (reveal.value) await recordAction(props.note.id, { recall: true });
}

async function answer(question: number, selected: number, correct: boolean) {
  if (saving.value || responses.value[question] !== undefined) return;
  responses.value = { ...responses.value, [question]: selected };
  saving.value = true;
  try { await recordAction(props.note.id, { correct }); }
  finally { saving.value = false; }
}
</script>

<template>
  <section class="study-panel" :aria-label="heading ?? '复习与自测'">
    <h2 v-if="heading" class="study-title">{{ heading }}</h2>
    <div v-if="note.recall" class="study-part">
      <h3><BookOpenCheck :size="19" />主动回忆</h3>
      <p class="study-prompt" v-html="renderInline(note.recall.prompt)" />
      <button type="button" class="button secondary" :aria-expanded="reveal" @click="revealAnswer">{{ reveal ? '收起答案' : '显示答案' }}</button>
      <p v-if="reveal" class="study-answer" v-html="renderInline(note.recall.answer)" />
    </div>
    <div v-if="note.quiz?.length" class="study-part">
      <h3><CircleHelp :size="19" />基础自测</h3>
      <fieldset v-for="(quiz, index) in note.quiz" :key="index" class="quiz-item">
        <legend v-html="renderInline(quiz.prompt)" />
        <div class="quiz-choices">
          <button v-for="(choice, item) in quiz.choices" :key="choice" type="button" :disabled="saving || responses[index] !== undefined" :data-result="responses[index] === undefined ? undefined : item === quiz.answer ? 'correct' : item === responses[index] ? 'wrong' : undefined" @click="answer(index, item, item === quiz.answer)">
            <span class="choice-letter">{{ String.fromCharCode(65 + item) }}</span><span v-html="renderInline(choice)" /><Check v-if="responses[index] !== undefined && item === quiz.answer" :size="17" />
          </button>
        </div>
        <div v-if="responses[index] !== undefined" class="quiz-result" role="status">
          <strong>{{ responses[index] === quiz.answer ? '回答正确' : '再看一下这题' }}</strong>
          <p v-html="renderInline(quiz.explanation)" />
        </div>
      </fieldset>
      <button v-if="Object.keys(responses).length" class="filter-chip reset-quiz" type="button" :disabled="saving" @click="responses = {}"><RotateCcw :size="14" />重新作答</button>
    </div>
    <div class="study-part mastery-panel">
      <h3>掌握度</h3>
      <div class="mastery-options" role="group" aria-label="记录掌握度">
        <button v-for="option in masteryOptions" :key="option" type="button" class="filter-chip" :disabled="loading" :aria-pressed="(entry?.mastery ?? 'new') === option" @click="recordAction(note.id, { mastery: option })">{{ masteryLabels[option] }}</button>
      </div>
      <p v-if="entry" class="study-history" aria-live="polite">回忆 {{ entry.recallCount }} 次 · 自测 {{ entry.correct }} / {{ entry.attempts }} 答对</p>
      <p v-if="error" class="form-error" role="status">{{ error }}</p>
    </div>
  </section>
</template>
