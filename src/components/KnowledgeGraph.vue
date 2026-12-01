<script setup lang="ts">
import cytoscape from 'cytoscape';
import type { Core, ElementDefinition, Position } from 'cytoscape';
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { byId, coursesById, edges, notes, relationTypes, relations } from '../atlas';
import type { RelationType } from '../types';

const props = withDefaults(defineProps<{ focus?: string; depth?: number; types?: RelationType[]; compact?: boolean }>(), {
  focus: '', depth: 0, types: () => [...relationTypes], compact: false,
});
const emit = defineEmits<{ select: [id: string] }>();
const router = useRouter();
const host = ref<HTMLElement>();
let graph: Core | undefined;
let observer: ResizeObserver | undefined;
const palette: Record<string, string> = { blue: '#466c95', green: '#527a64', sand: '#886f4d', violet: '#776695' };

const filtered = computed(() => edges.filter(edge => props.types.includes(edge.type)));
const model = computed(() => {
  const root = byId.get(props.focus);
  const depth = props.compact ? 1 : props.depth;
  let items = notes;
  if (root && depth > 0) {
    const selected = new Set([root.id]);
    let frontier = new Set([root.id]);
    for (let distance = 0; distance < depth && frontier.size; distance += 1) {
      const next = new Set<string>();
      for (const { source, target } of filtered.value) {
        if (frontier.has(source) && !selected.has(target)) next.add(target);
        if (frontier.has(target) && !selected.has(source)) next.add(source);
      }
      for (const id of next) selected.add(id);
      frontier = next;
    }
    items = [...selected].slice(0, props.compact ? 7 : undefined).map(id => byId.get(id)!);
  }
  const ids = new Set(items.map(note => note.id));
  return { items, links: filtered.value.filter(edge => ids.has(edge.source) && ids.has(edge.target)) };
});

function coverPosition(index: number, length: number, narrow: boolean): Position {
  if (index === 0) return { x: 0, y: 0 };
  const angle = (2 * Math.PI * (index - 1)) / Math.max(1, length - 1) - Math.PI / 2;
  return { x: (narrow ? 132 : 210) * Math.cos(angle), y: (narrow ? 108 : 142) * Math.sin(angle) };
}

function fit() {
  if (graph?.nodes().length) graph.fit(graph.elements(), props.compact ? 22 : 35);
}
function draw() {
  if (!graph) return;
  const { items, links } = model.value;
  const narrow = graph.width() < 430;
  const nodes: ElementDefinition[] = items.map((note, index) => ({
    data: { id: note.id, title: note.title, color: palette[coursesById.get(note.course)?.color ?? 'blue'] },
    position: props.compact ? coverPosition(index, items.length, narrow) : undefined,
    classes: note.id === props.focus ? 'focus' : '',
  }));
  const connections: ElementDefinition[] = links.map(edge => ({
    data: { ...edge, id: `${edge.source}:${edge.type}:${edge.target}`, color: relations[edge.type].color },
    classes: edge.type,
  }));
  graph.batch(() => {
    graph?.elements().remove();
    graph?.add([...nodes, ...connections]);
  });
  if (!nodes.length || props.compact) { fit(); return; }
  graph.layout({ name: 'cose', animate: false, fit: true, padding: 38, componentSpacing: 110,
    nodeOverlap: 32, idealEdgeLength: () => 120, nodeRepulsion: () => 8100, randomize: false }).run();
}
function markFocus() {
  graph?.nodes().removeClass('focus');
  if (props.focus) graph?.getElementById(props.focus).addClass('focus');
}
function zoom(scale: number) {
  if (!graph) return;
  graph.zoom({ level: graph.zoom() * scale, renderedPosition: { x: graph.width() / 2, y: graph.height() / 2 } });
}

onMounted(() => {
  if (!host.value) return;
  graph = cytoscape({
    container: host.value, elements: [], layout: { name: 'preset' }, boxSelectionEnabled: false,
    minZoom: 0.18, maxZoom: 2.5, autoungrabify: props.compact, userZoomingEnabled: !props.compact,
    userPanningEnabled: !props.compact, selectionType: 'single',
    style: [
      { selector: 'node', style: {
        label: 'data(title)', 'background-color': 'data(color)', width: props.compact ? 15 : 20, height: props.compact ? 15 : 20,
        'border-width': 2, 'border-color': '#f9fbf8', 'font-size': props.compact ? 14 : 13, color: '#172e3c',
        'text-valign': 'bottom', 'text-margin-y': 5, 'text-wrap': 'wrap', 'text-overflow-wrap': 'anywhere', 'text-max-width': '126px',
        'font-family': 'Microsoft YaHei, PingFang SC, sans-serif', 'text-outline-width': 2, 'text-outline-color': '#eaf0ee',
      } },
      { selector: 'node.focus', style: {
        'background-color': '#235641', 'border-width': 4, 'border-color': '#c4ddc9', width: 29, height: 29,
        'font-weight': 700, 'z-index': 10,
      } },
      { selector: 'edge', style: {
        width: props.compact ? 1.6 : 1.9, 'curve-style': 'bezier', 'line-color': 'data(color)',
        'target-arrow-color': 'data(color)', 'target-arrow-shape': 'triangle', 'arrow-scale': 0.75, opacity: 0.86,
      } },
      { selector: 'edge.related_to, edge.contrasts_with', style: { 'line-style': 'dashed', 'target-arrow-shape': 'none' } },
    ],
  });
  graph.on('tap', 'node', event => {
    const id = event.target.id();
    if (props.compact) void router.push({ name: 'graph', query: { focus: id } });
    else emit('select', id);
  });
  graph.on('mouseover mouseout', 'node', event => {
    if (host.value) host.value.style.cursor = event.type === 'mouseover' ? 'pointer' : '';
  });
  observer = new ResizeObserver(() => {
    graph?.resize();
    if (props.compact && graph) {
      const narrow = graph.width() < 430;
      const indices = new Map(model.value.items.map((item, index) => [item.id, index]));
      graph.nodes().positions(node => coverPosition(indices.get(node.id()) ?? 0, indices.size, narrow));
    }
    fit();
  });
  observer.observe(host.value);
  draw();
});
watch(() => [props.depth, props.types], draw);
watch(() => props.focus, () => { if (props.depth || props.compact) draw(); else markFocus(); });
onBeforeUnmount(() => { observer?.disconnect(); graph?.destroy(); });
defineExpose({ fit, zoom });
</script>

<template>
  <div ref="host" class="graph-canvas" role="img" :aria-label="`知识图谱，${model.items.length} 个节点，${model.links.length} 条关系`" />
</template>
