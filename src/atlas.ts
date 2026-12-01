import { AudioLines, Compass, FunctionSquare, Languages } from 'lucide-vue-next';
import { local, notes } from 'virtual:atlas';
import courseData from '../schemas/courses.json';
import type { Course, Edge, Note, NoteType, RelationType } from './types';

export const courses: Course[] = courseData;
export { local, notes };
export const byId = new Map(notes.map(note => [note.id, note]));
export const coursesById = new Map(courses.map(course => [course.id, course]));
export const courseIcons = { function: FunctionSquare, compass: Compass, language: Languages, wave: AudioLines };
export const iconFor = (course: Course) => courseIcons[course.icon as keyof typeof courseIcons];

export const typeLabels: Record<NoteType, string> = {
  concept: '概念', definition: '定义', theorem: '定理', formula: '公式', method: '方法', example: '例题',
  exercise: '练习', vocabulary: '词汇', paper: '论文', experiment: '实验', dataset: '数据',
};
export const statusLabels = { draft: '草稿', review: '待审核', verified: '已核验' } as const;
export const relations: Record<RelationType, { label: string; color: string }> = {
  prerequisite: { label: '前置知识', color: '#537aab' },
  derives_from: { label: '推导自', color: '#4f846d' },
  applies_to: { label: '应用于', color: '#a37b4d' },
  contrasts_with: { label: '对比', color: '#8873aa' },
  related_to: { label: '相关', color: '#78858a' },
};
export const relationTypes = Object.keys(relations) as RelationType[];
export const edges = notes.flatMap<Edge>(note => [
  ...note.prerequisites.map(id => ({ source: id, target: note.id, type: 'prerequisite' as const })),
  ...note.related.map(link => ({ source: note.id, target: link.id, type: link.type })),
]);

export const chapterGroups = (courseId: string) => {
  const chapters = new Map<string, Map<string, Note[]>>();
  for (const note of notes.filter(node => node.course === courseId)) {
    const sections = chapters.get(note.chapter) ?? new Map<string, Note[]>();
    const section = note.section ?? '本章知识';
    sections.set(section, [...(sections.get(section) ?? []), note]);
    chapters.set(note.chapter, sections);
  }
  return chapters;
};

const normalize = (value: string) => value.normalize('NFKC').toLocaleLowerCase();
const searchIndex = notes.map(note => ({
  note, title: normalize(note.title),
  keywords: normalize([note.course, coursesById.get(note.course)?.title, note.chapter, note.section, note.source.title, ...note.tags].join(' ')),
  body: normalize(`${note.summary ?? ''} ${note.body}`),
}));

export function searchNotes(query: string) {
  const terms = normalize(query).trim().split(/\s+/u).filter(Boolean);
  if (!terms.length) return [];
  return searchIndex.flatMap(item => {
    const scores = terms.map(term => item.title.includes(term) ? 8 : item.keywords.includes(term) ? 4 : item.body.includes(term) ? 1 : 0);
    return scores.every(Boolean) ? [{ note: item.note, score: scores.reduce<number>((a, b) => a + b, 0) }] : [];
  }).sort((a, b) => b.score - a.score).map(result => result.note);
}
