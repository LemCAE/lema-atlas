<script setup lang="ts">
import { BookOpen, ChevronRight, Maximize, Minus, Network, Plus } from 'lucide-vue-next';
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { byId, coursesById, edges, notes, relations, relationTypes } from '../atlas';
import KnowledgeGraph from '../components/KnowledgeGraph.vue';
import type { RelationType } from '../types';

const route = useRoute();
const router = useRouter();
const graph = ref<InstanceType<typeof KnowledgeGraph>>();
const types = ref<RelationType[]>([...relationTypes]);
const depth = ref(route.query.focus ? 1 : 0);
const focus = computed(() => typeof route.query.focus === 'string' ? byId.get(route.query.focus) : undefined);
const activeLinks = computed(() => focus.value ? edges.filter(edge => types.value.includes(edge.type) &&
  [edge.source, edge.target].includes(focus.value!.id)) : []);
watch(focus, note => { if (!note) depth.value = 0; });

function toggle(type: RelationType) {
  types.value = types.value.includes(type) ? types.value.filter(item => item !== type) : [...types.value, type];
}
function select(id: string) {
  void router.replace({ query: id ? { focus: id } : {} });
}
</script>

<template>
  <section class="inner-page">
    <header class="view-heading"><Network class="view-icon" :size="25" /><h1>知识图谱</h1><p>选择知识点，查看前置知识、推导和应用关系。</p></header>
    <template v-if="notes.length">
      <div class="graph-toolbar">
        <div class="relation-filters" role="group" aria-label="筛选知识关系">
          <button v-for="type in relationTypes" :key="type" class="filter-chip" type="button" :aria-pressed="types.includes(type)" @click="toggle(type)"><span :style="{ '--relation-color': relations[type].color }" />{{ relations[type].label }}</button>
        </div>
        <div class="graph-zoom" role="group" aria-label="图谱缩放">
          <button class="icon-button" type="button" title="缩小" aria-label="缩小" @click="graph?.zoom(0.8)"><Minus :size="17" /></button>
          <button class="icon-button" type="button" title="适合窗口" aria-label="适合窗口" @click="graph?.fit()"><Maximize :size="17" /></button>
          <button class="icon-button" type="button" title="放大" aria-label="放大" @click="graph?.zoom(1.25)"><Plus :size="17" /></button>
        </div>
      </div>
      <div class="graph-layout">
        <div class="full-map"><KnowledgeGraph ref="graph" :focus="focus?.id" :types="types" :depth="depth" @select="select" /></div>
        <aside class="graph-sidebar" aria-label="图谱选中知识">
          <label for="node-picker">图谱焦点</label>
          <select id="node-picker" :value="focus?.id ?? ''" @change="select(($event.target as HTMLSelectElement).value)">
            <option value="">选择知识点</option>
            <option v-for="note in notes" :key="note.id" :value="note.id">{{ note.title }}</option>
          </select>
          <template v-if="focus">
            <p class="graph-context">{{ coursesById.get(focus.course)?.title }} / {{ focus.chapter }}</p>
            <h2>{{ focus.title }}</h2>
            <RouterLink class="button secondary" :to="{ name: 'knowledge', params: { id: focus.id } }"><BookOpen :size="17" />打开知识点</RouterLink>
            <div class="graph-scope">
              <button v-if="!depth" type="button" class="filter-chip" @click="depth = 1">查看局部</button>
              <template v-else>
                <button v-if="depth < 4" type="button" class="filter-chip" @click="depth += 1">展开一层</button>
                <button type="button" class="filter-chip" @click="depth = 0">显示全图</button>
              </template>
            </div>
            <p class="graph-context" aria-live="polite">{{ depth ? `当前展示 ${depth} 层邻近节点` : '当前展示全部节点' }}</p>
            <ul v-if="activeLinks.length" class="graph-neighbors">
              <li v-for="edge in activeLinks" :key="`${edge.source}:${edge.target}:${edge.type}`">
                <button type="button" @click="select(edge.source === focus.id ? edge.target : edge.source)">
                  <span>{{ byId.get(edge.source === focus.id ? edge.target : edge.source)?.title }}<small>{{ edge.type === 'prerequisite' && edge.source === focus.id ? '后续知识' : relations[edge.type].label }}</small></span><ChevronRight :size="15" />
                </button>
              </li>
            </ul>
            <p v-else class="graph-context">当前筛选下没有直接关系。</p>
          </template>
          <p v-else class="graph-context">点击图上的节点或从列表选择。</p>
        </aside>
      </div>
    </template>
    <div v-else class="empty-state"><Network :size="33" :stroke-width="1.4" /><h2>图谱暂无节点</h2><p>知识入库后，可在这里探索彼此的联系。</p><RouterLink class="button secondary" :to="{ name: 'courses' }">浏览课程</RouterLink></div>
  </section>
</template>
