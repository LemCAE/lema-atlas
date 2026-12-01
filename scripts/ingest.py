"""Local-only material inventory, extraction and resumable Markdown import."""

import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
from tempfile import NamedTemporaryFile, TemporaryDirectory
from xml.etree import ElementTree as ET
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]
INBOX = ROOT / 'materials' / 'inbox'
WORK = ROOT / 'materials' / 'processed'
NOTES = ROOT / 'content' / 'private'
SOURCES = ROOT / 'sources' / 'private'
FORMATS = {'pdf', 'pptx', 'docx', 'md', 'txt'}
ID = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*\Z')
W = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
A = '{http://schemas.openxmlformats.org/drawingml/2006/main}'


def digest(path):
    hash_value = hashlib.sha256()
    with path.open('rb') as file:
        for chunk in iter(lambda: file.read(1024 * 1024), b''):
            hash_value.update(chunk)
    return hash_value.hexdigest()


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write_atomic(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    with NamedTemporaryFile(dir=path.parent, delete=False) as file:
        tmp = Path(file.name)
        file.write(value.encode('utf-8'))
    try:
        tmp.replace(path)
    finally:
        tmp.unlink(missing_ok=True)


def write_json(path, data):
    write_atomic(path, json.dumps(data, ensure_ascii=False, indent=2) + '\n')


def under(root, name):
    path = (root / name).resolve()
    if not path.is_relative_to(root):
        raise ValueError(f'路径必须位于 {root.relative_to(ROOT)} 内')
    return path


def source_file(name):
    path = under(INBOX, name)
    if not path.is_file() or path.suffix[1:].lower() not in FORMATS:
        raise ValueError(f'找不到受支持的教材 {name}')
    return path


def run(program, *args):
    exe = shutil.which(program)
    if exe is None:
        raise ValueError(f'未找到 {program}，请先安装并加入 PATH')
    result = subprocess.run([exe, *args], capture_output=True, encoding='utf-8', errors='replace')
    if result.returncode:
        raise ValueError(f'{program} 失败：{result.stderr.strip() or result.stdout.strip()}')
    return result.stdout


def pdf_units(path, start, end, ocr, language):
    info = run('pdfinfo', '-enc', 'UTF-8', str(path))
    count = int(re.search(r'^Pages:\s*(\d+)', info, re.M).group(1))
    title_match = re.search(r'^Title:\s*(.+)', info, re.M)
    if start > count or (end is not None and end > count):
        raise ValueError(f'PDF 只有 {count} 页')
    end = end or count
    texts = run('pdftotext', '-f', str(start), '-l', str(end), '-enc', 'UTF-8', str(path), '-').split('\f')
    if len(texts) < end - start + 1:
        raise ValueError('PDF 提取结果与页码数量不符')
    units = []
    with TemporaryDirectory(dir=WORK) as tmp:
        for page, text in enumerate(texts[:end - start + 1], start):
            usable = sum(char.isalnum() for char in text) >= 12
            mode = 'text' if usable else 'needs_ocr'
            if not usable and ocr:
                prefix = str(Path(tmp) / 'page')
                run('pdftoppm', '-f', str(page), '-l', str(page), '-r', '260', '-singlefile', '-png', str(path), prefix)
                text = run('tesseract', prefix + '.png', 'stdout', '-l', language)
                mode = 'ocr' if text.strip() else 'needs_ocr'
            units.append({'index': page, 'label': f'PDF 第 {page} 页', 'mode': mode, 'text': text.strip()})
    return title_match.group(1).strip() if title_match else path.stem, count, units


def ppt_units(path):
    with ZipFile(path) as archive:
        presentation = ET.fromstring(archive.read('ppt/presentation.xml'))
        relationships = ET.fromstring(archive.read('ppt/_rels/presentation.xml.rels'))
        targets = {item.get('Id'): item.get('Target') for item in relationships}
        relationship_id = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}id'
        unit_texts = []
        for item in presentation.findall('.//{*}sldId'):
            target = targets[item.get(relationship_id)]
            name = target.lstrip('/') if target.startswith('/') else f'ppt/{target}'
            slide = ET.fromstring(archive.read(name))
            lines = [''.join(child.text or '' for child in p.iter(A + 't')) for p in slide.iter(A + 'p')]
            unit_texts.append((f'幻灯片 {len(unit_texts) + 1}', '\n'.join(filter(None, lines))))
        return unit_texts


def docx_units(path):
    with ZipFile(path) as archive:
        document = ET.fromstring(archive.read('word/document.xml'))
        units = []
        for paragraph in document.iter(W + 'p'):
            text = ''.join(child.text or '' for child in paragraph.iter(W + 't')).strip()
            if not text:
                continue
            style = paragraph.find(f'{W}pPr/{W}pStyle')
            value = (style.get(W + 'val') or '') if style is not None else ''
            label = f'{text}（段落 {len(units) + 1}）' if value.lower().startswith('heading') else f'段落 {len(units) + 1}'
            units.append((label, text))
        return units


def plain_units(path):
    text = path.read_text(encoding='utf-8-sig')
    return [(f'第 {index} 行', line) for index, line in enumerate(text.splitlines(), 1)]


def scan():
    indexed = {}
    for path in SOURCES.glob('*.json'):
        entry = read_json(path)
        for version, info in entry['versions'].items():
            indexed.setdefault(version, []).append((entry['id'], info['file']))
    for path in sorted(INBOX.rglob('*')):
        if not path.is_file() or path.suffix[1:].lower() not in FORMATS:
            continue
        path = source_file(path.relative_to(INBOX))
        version = digest(path)
        name = path.relative_to(INBOX).as_posix()
        notes = indexed.get(version, [])
        status = '已登记' if notes else '待处理'
        print(f'{status}\t{version}\t{name}')
        for source_id, known_file in notes:
            print(f'  来源 {source_id} · {known_file}')


def extract(args):
    path = source_file(args.file)
    version = digest(path)
    file_format = path.suffix[1:].lower()
    if args.start < 1 or (args.end is not None and args.end < args.start):
        raise ValueError('起止位置无效')
    if file_format == 'pdf':
        title, count, units = pdf_units(path, args.start, args.end, args.ocr, args.lang)
    else:
        if args.ocr:
            raise ValueError('内置 OCR 入口仅支持 PDF')
        read = {'pptx': ppt_units, 'docx': docx_units, 'md': plain_units, 'txt': plain_units}[file_format]
        parts = read(path)
        title, count = path.stem, len(parts)
        if args.start > count or (args.end is not None and args.end > count):
            raise ValueError(f'文件只有 {count} 个文本定位单元')
        units = [
            {'index': index, 'label': label, 'mode': 'text' if text.strip() else 'blank', 'text': text}
            for index, (label, text) in enumerate(parts, 1)
            if index >= args.start and (args.end is None or index <= args.end)
        ]
    result = {
        'file': path.relative_to(INBOX).as_posix(), 'version': version, 'format': file_format,
        'title_hint': title, 'unit_count': count, 'units': units,
    }
    if digest(path) != version:
        raise ValueError('提取期间教材发生变动，请重新运行')
    destination = under(WORK, args.output)
    if destination.suffix != '.json':
        raise ValueError('提取结果必须保存为 JSON')
    write_json(destination, result)
    missing = [unit['index'] for unit in units if unit['mode'] == 'needs_ocr']
    print(f'{destination.relative_to(ROOT)}：{len(units)} / {count} 个定位单元')
    if missing:
        print('无可用文字层的 PDF 页：' + ', '.join(map(str, missing)))


@contextmanager
def import_lock():
    with (WORK / '.ingest.lock').open('a+b') as file:
        if file.tell() == 0:
            file.write(b'0')
            file.flush()
        file.seek(0)
        if os.name == 'nt':
            import msvcrt
            msvcrt.locking(file.fileno(), msvcrt.LK_NBLCK, 1)
        else:
            import fcntl
            fcntl.flock(file.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        yield


def note_text(record, metadata):
    body = record['body'].strip()
    fields = {key: value for key, value in record.items() if key not in {'source', 'body'}}
    fields.update(chapter=metadata['scope'], status='review', source={
        **record['source'], 'id': metadata['source_id'], 'title': metadata['title'],
        'version': metadata['version'], 'format': metadata['format'], 'kind': 'material',
    })
    frontmatter = '\n'.join(f'{key}: {json.dumps(value, ensure_ascii=False)}' for key, value in fields.items())
    return f'---\n{frontmatter}\n---\n\n{body}\n'


def apply(args):
    manifest_path = under(WORK, args.manifest)
    manifest = read_json(manifest_path)
    source_id = manifest['source_id']
    if not ID.fullmatch(source_id) or not manifest['scope'].strip() or not manifest['title'].strip():
        raise ValueError('来源 ID、标题或章节范围无效')
    extraction = read_json(under(WORK, manifest['extraction']))
    path = source_file(extraction['file'])
    if digest(path) != extraction['version'] or manifest['version'] != extraction['version']:
        raise ValueError('教材版本和候选引用不一致，请重新提取并核对')
    manifest['format'] = extraction['format']
    available = {unit['index'] for unit in extraction['units']}
    for record in manifest['notes']:
        citation = record['source']
        if set(citation) != {'units', 'locator'} or not set(citation['units']).issubset(available):
            raise ValueError(f'{record["id"]} 引用超出已提取或已检查的范围')
        if 'publication' in record:
            raise ValueError('教材导入只能生成待审核的私人知识')

    source_path = SOURCES / f'{source_id}.json'
    with import_lock():
        state = read_json(source_path) if source_path.is_file() else {'id': source_id, 'versions': {}, 'notes': {}}
        state['title'] = manifest['title']
        version = state['versions'].setdefault(manifest['version'], {'scopes': {}})
        version.update(file=extraction['file'], format=extraction['format'], unit_count=extraction['unit_count'])
        version['scopes'][manifest['scope']] = sorted(available)
        if 'chapters' in manifest:
            version['chapters'] = manifest['chapters']
        results = {key: [] for key in ('created', 'updated', 'unchanged', 'restored', 'conflicts', 'unmentioned')}
        changes = []
        for record in manifest['notes']:
            note_id = record['id']
            target = under(NOTES, f'{note_id}.md')
            previous = state['notes'].get(note_id, {})
            if previous and previous['scope'] != manifest['scope']:
                raise ValueError(f'{note_id} 已登记到 {previous["scope"]}，请先核对章节迁移')
            text = note_text(record, manifest)
            expected = hashlib.sha256(text.encode('utf-8')).hexdigest()
            current = digest(target) if target.is_file() else None
            if current == expected:
                action = 'unchanged'
            elif current is not None and current != previous.get('digest'):
                action = 'conflicts'
            else:
                action = 'updated' if current else 'restored' if previous else 'created'
            results[action].append(note_id)
            changes.append((note_id, action, target, current, expected, text))

        validation_path = under(WORK, f'{manifest_path.stem}.validated.json')
        write_json(validation_path, {**manifest, 'retain_ids': results['conflicts']})
        print(run('node', str(ROOT / 'scripts' / 'content.mjs'), '--candidates', str(validation_path)).strip())
        for note_id, action, target, current, expected, text in changes:
            if (digest(target) if target.is_file() else None) != current:
                raise ValueError(f'{note_id} 在导入期间被修改，请重新运行以保留改动')
            if action == 'conflicts':
                proposal = under(WORK, f'conflicts/{source_id}/{note_id}.md')
                write_atomic(proposal, text)
                continue
            if action != 'unchanged':
                write_atomic(target, text)
            state['notes'][note_id] = {'digest': expected, 'scope': manifest['scope'], 'version': manifest['version']}
            write_json(source_path, state)
        incoming = {record['id'] for record in manifest['notes']}
        results['unmentioned'] = [note_id for note_id, entry in state['notes'].items()
                                  if entry['scope'] == manifest['scope'] and note_id not in incoming]
        write_json(source_path, state)
        timestamp = datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%S%fZ')
        report = under(WORK, f'reports/{timestamp}-{source_id}.json')
        write_json(report, {'source_id': source_id, 'scope': manifest['scope'], 'version': manifest['version'],
                            'manifest': manifest_path.relative_to(WORK).as_posix(), **results})
        print('，'.join(f'{key}={len(value)}' for key, value in results.items()))
        print(report.relative_to(ROOT))


def main():
    sys.stdout.reconfigure(encoding='utf-8')
    sys.stderr.reconfigure(encoding='utf-8')
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest='command', required=True)
    commands.add_parser('scan', help='列出教材及版本')
    extract_parser = commands.add_parser('extract', help='按定位单元提取文本')
    extract_parser.add_argument('file', help='相对于 materials/inbox 的路径')
    extract_parser.add_argument('--start', type=int, default=1)
    extract_parser.add_argument('--end', type=int)
    extract_parser.add_argument('--ocr', action='store_true')
    extract_parser.add_argument('--lang', default='chi_sim+eng')
    extract_parser.add_argument('--output', required=True, help='相对于 materials/processed 的 JSON 路径')
    apply_parser = commands.add_parser('apply', help='将已审查的候选 JSON 增量写入私人库')
    apply_parser.add_argument('manifest', help='相对于 materials/processed 的候选 JSON 路径')
    args = parser.parse_args()
    try:
        WORK.mkdir(parents=True, exist_ok=True)
        if args.command == 'scan':
            scan()
        elif args.command == 'extract':
            extract(args)
        else:
            apply(args)
    except (OSError, ValueError, KeyError, TypeError, ET.ParseError) as error:
        sys.exit(f'导入失败：{error}')


if __name__ == '__main__':
    main()
