import { readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv';
import { parse } from 'yaml';

const root = fileURLToPath(new URL('../', import.meta.url));
const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
const validateFields = new Ajv({ allErrors: true }).compile(readJson(join(root, 'schemas/knowledge.schema.json')));
const courses = new Map(readJson(join(root, 'schemas/courses.json')).map(course => [course.id, course]));
const notePattern = /^\uFEFF?---[ \t]*\r?\n([\s\S]+?)\r?\n---[ \t]*(?:\r?\n|$)([\s\S]*)$/u;
const scopes = { public: 'content/public', local: 'content/private' };

function listNotes(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const path = join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error(`知识目录不接受符号链接 ${path}`);
    if (entry.isDirectory()) return listNotes(path);
    return entry.isFile() && entry.name.endsWith('.md') ? [path] : [];
  }).sort();
}

function checkFields(note, body, label) {
  if (!validateFields(note)) {
    throw new Error(`${label} ${validateFields.errors.map(error => `${error.instancePath} ${error.message}`).join('；')}`);
  }
  const course = courses.get(note.course);
  if (!course) throw new Error(`${label} 未注册的学科 ${note.course}`);
  if (!body?.trim()) throw new Error(`${label} 缺少知识正文`);
  const updated = new Date(`${note.updated_at}T00:00:00Z`);
  if (Number.isNaN(+updated) || updated.toISOString().slice(0, 10) !== note.updated_at) {
    throw new Error(`${label} 更新日期无效`);
  }
  for (const quiz of note.quiz ?? []) {
    if (quiz.answer >= quiz.choices.length) throw new Error(`${label} 自测答案超出选项范围`);
  }
  if (note.source.kind === 'material' && !(note.source.version && note.source.units && note.source.format)) {
    throw new Error(`${label} 教材来源缺少版次指纹、定位单元或格式`);
  }
}

function checkLinks(notes) {
  const byId = new Map();
  const titles = new Map();
  for (const note of notes) {
    if (byId.has(note.id)) throw new Error(`重复知识 ID ${note.id}`);
    const title = `${note.course}/${note.title.normalize('NFKC').toLowerCase().replace(/\s+/gu, '')}`;
    if (titles.has(title)) throw new Error(`疑似重复知识 ${titles.get(title)} 与 ${note.id}`);
    titles.set(title, note.id);
    byId.set(note.id, note);
  }
  const checked = new Set();
  function visit(id, chain = []) {
    if (checked.has(id)) return;
    if (chain.includes(id)) throw new Error(`前置知识成环 ${[...chain, id].join(' → ')}`);
    for (const prerequisite of byId.get(id).prerequisites) visit(prerequisite, [...chain, id]);
    checked.add(id);
  }
  for (const note of notes) {
    for (const id of [...note.prerequisites, ...note.related.map(edge => edge.id)]) {
      if (id === note.id || !byId.has(id)) throw new Error(`${note.id} 的知识关系目标无效 ${id}`);
    }
    visit(note.id);
  }
}

function readScope(scope, paths) {
  const directory = resolve(root, scopes[scope]);
  if (realpathSync(directory) !== join(realpathSync(root), scopes[scope])) {
    throw new Error(`知识目录必须位于预定位置 ${directory}`);
  }
  return listNotes(directory).map(path => {
    const match = readFileSync(path, 'utf8').match(notePattern);
    if (!match) throw new Error(`${path} 缺少 YAML frontmatter`);
    const [, yaml, body] = match;
    const note = parse(yaml, { maxAliasCount: 0 });
    checkFields(note, body, path);
    if (scope === 'public' && (note.publication !== 'approved' || note.status !== 'verified')) {
      throw new Error(`${path} 必须经用户批准并完成核验才能发布`);
    }
    if (paths) {
      if (paths.has(note.id)) throw new Error(`重复知识 ID ${note.id}`);
      paths.set(note.id, path);
    }
    // The source hash is needed to audit versioned Markdown on disk, not in the browser.
    const { source, publication: _publication, ...fields } = note;
    const { version: _version, ...citation } = source;
    return { ...fields, source: citation, body: body.trim(), visibility: scope };
  });
}

function withPrivateNotes(shared, local) {
  const privateIds = new Set(local.map(note => note.id));
  return [...shared.filter(note => !privateIds.has(note.id)), ...local];
}

export function loadAtlas(scope = 'public') {
  if (!Object.hasOwn(scopes, scope)) throw new Error(`未知知识范围 ${scope}`);
  let notes;
  if (scope === 'local') {
    const shared = readScope('public');
    const local = readScope('local');
    checkLinks(shared);
    notes = withPrivateNotes(shared, local);
  } else {
    notes = readScope(scope);
  }
  checkLinks(notes);
  return notes.sort((a, b) => (a.order ?? 10000) - (b.order ?? 10000) || a.id.localeCompare(b.id));
}

function checkCandidates(path) {
  const manifest = readJson(path);
  const incoming = manifest.notes.map(({ body, ...note }, index) => {
    const candidate = {
      ...note, chapter: manifest.scope, status: 'review',
      source: { ...note.source, id: manifest.source_id, title: manifest.title, kind: 'material', format: manifest.format, version: manifest.version },
    };
    checkFields(candidate, body, `${path}#${index + 1}`);
    return candidate;
  });
  const ids = new Set(incoming.map(note => note.id));
  if (incoming.length !== ids.size) throw new Error('候选批次含重复 ID');
  const localPaths = new Map();
  const local = readScope('local', localPaths);
  const shared = readScope('public');
  checkLinks(shared);
  for (const id of ids) {
    const existing = localPaths.get(id);
    if (existing && existing !== join(root, scopes.local, `${id}.md`)) {
      throw new Error(`知识 ${id} 已存在于 ${existing}。请核对位置后重试。`);
    }
  }
  const keep = new Set(manifest.retain_ids);
  const retained = local.filter(note => !ids.has(note.id) || keep.has(note.id));
  checkLinks(withPrivateNotes(shared, [...retained, ...incoming.filter(note => !keep.has(note.id))]));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    if (process.argv[2] === '--candidates') {
      checkCandidates(process.argv[3]);
      console.log('候选知识校验通过');
    } else {
      const scope = process.argv[2] ?? 'public';
      const notes = loadAtlas(scope);
      console.log(`${scope} 知识校验通过，${notes.length} 条`);
    }
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
