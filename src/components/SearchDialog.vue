<script setup lang="ts">
import { Search, X } from 'lucide-vue-next';
import { computed, nextTick, ref } from 'vue';
import { useRouter } from 'vue-router';
import { coursesById, notes, searchNotes, typeLabels } from '../atlas';

const router = useRouter();
const dialog = ref<HTMLDialogElement>();
const input = ref<HTMLInputElement>();
const query = ref('');
const selected = ref(0);
const results = computed(() => query.value.trim() ? searchNotes(query.value) : notes.slice(0, 6));
const visible = computed(() => results.value.slice(0, 50));

function open() {
  if (!dialog.value || dialog.value.open) return;
  query.value = '';
  selected.value = 0;
  dialog.value.showModal();
  void nextTick(() => input.value?.focus());
}
function close() { dialog.value?.close(); }
function go(id: string) {
  close();
  void router.push({ name: 'knowledge', params: { id } });
}
function move(event: KeyboardEvent) {
  if (!visible.value.length || event.isComposing) return;
  if (event.key === 'Enter') {
    event.preventDefault();
    go(visible.value[selected.value].id);
  }
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault();
    const delta = event.key === 'ArrowDown' ? 1 : -1;
    selected.value = (selected.value + delta + visible.value.length) % visible.value.length;
    void nextTick(() => dialog.value?.querySelector('[data-selected="true"]')?.scrollIntoView({ block: 'nearest' }));
  }
}
defineExpose({ open });
</script>

<template>
  <dialog ref="dialog" class="search-dialog" aria-label="全局知识搜索" @click.self="close">
    <div class="search-panel">
      <div class="search-field">
        <Search :size="22" />
        <input ref="input" v-model="query" type="search" aria-label="搜索关键词" placeholder="搜索标题、章节、标签或正文" @input="selected = 0" @keydown="move" />
        <button type="button" class="icon-button" aria-label="关闭搜索" @click="close"><X :size="19" /></button>
      </div>
      <p class="search-caption" aria-live="polite">{{ query.trim() ? `${results.length} 条匹配${results.length > 50 ? '，显示前 50 条' : ''}` : '浏览知识' }}</p>
      <div v-if="visible.length" class="search-results">
        <button v-for="(note, index) in visible" :key="note.id" type="button" :data-selected="selected === index" @click="go(note.id)">
          <span><strong>{{ note.title }}</strong><small>{{ coursesById.get(note.course)?.title }} / {{ note.chapter }}</small></span><span class="type-label">{{ typeLabels[note.type] }}</span>
        </button>
      </div>
      <p v-else class="search-caption search-empty">{{ query.trim() ? '没有匹配的知识点，可试试更短的关键词。' : '当前知识库还没有条目。' }}</p>
    </div>
  </dialog>
</template>
