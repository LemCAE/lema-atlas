import json
from pathlib import Path
import shutil
import subprocess
import sys
from tempfile import TemporaryDirectory
import unittest
from zipfile import ZipFile


ROOT = Path(__file__).resolve().parents[1]


class ImportTest(unittest.TestCase):
    def setUp(self):
        work = ROOT / 'materials' / 'processed'
        work.mkdir(parents=True, exist_ok=True)
        temp = TemporaryDirectory(dir=work)
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name).resolve()
        self.assertTrue(self.root.is_relative_to(work.resolve()))
        for directory in ['materials/inbox', 'materials/processed', 'content/private', 'content/public', 'sources/private']:
            (self.root / directory).mkdir(parents=True)
        for directory in ['scripts', 'schemas']:
            (self.root / directory).mkdir()
        for file in ['scripts/ingest.py', 'scripts/content.mjs', 'schemas/knowledge.schema.json', 'schemas/courses.json']:
            shutil.copyfile(ROOT / file, self.root / file)

    def run_argv(self, command, *arguments):
        program = [sys.executable, 'scripts/ingest.py'] if command == 'python' else ['node', 'scripts/content.mjs']
        result = subprocess.run([*program, *arguments], cwd=self.root, capture_output=True, encoding='utf-8', errors='replace')
        self.assertEqual(result.returncode, 0, result.stderr or result.stdout)
        return result.stdout

    def extract(self, file):
        self.run_argv('python', 'extract', file, '--output', 'extract.json')
        return json.loads((self.root / 'materials/processed/extract.json').read_text(encoding='utf-8'))

    def make_manifest(self, revision):
        source = self.root / 'materials/inbox/sample.md'
        source.write_text(f'# 自建测试章\n样本 {revision}\n', encoding='utf-8')
        extraction = self.extract(source.name)
        notes = []
        for file, related in [('fixture-example', ['fixture-basis']), ('fixture-basis', [])]:
            notes.append({'id': file, 'title': file, 'course': 'ode', 'type': 'concept', 'related': [], 'tags': [],
                          'prerequisites': related, 'updated_at': '2026-01-01', 'body': f'测试内容 {revision}',
                          'source': {'units': [2], 'locator': '第 2 行'}})
        manifest = {'extraction': 'extract.json', 'source_id': 'fixture-source', 'scope': '自建测试章', 'title': '测试资料',
                    'version': extraction['version'], 'notes': notes}
        (self.root / 'materials/processed/candidates.json').write_text(json.dumps(manifest), encoding='utf-8')

    def apply(self):
        return self.run_argv('python', 'apply', 'candidates.json')

    def test_revision_preserves_manual_edits_and_updates_other_notes(self):
        self.make_manifest('甲')
        self.assertIn('created=2', self.apply())
        self.assertIn('unchanged=2', self.apply())
        manual = self.root / 'content/private/fixture-example.md'
        body = manual.read_text(encoding='utf-8') + '\n人工修改\n'
        manual.write_text(body, encoding='utf-8')
        self.make_manifest('乙')
        result = self.apply()
        self.assertIn('updated=1', result)
        self.assertIn('conflicts=1', result)
        self.assertEqual(manual.read_text(encoding='utf-8'), body)
        self.assertIn('乙', (self.root / 'content/private/fixture-basis.md').read_text(encoding='utf-8'))
        self.assertIn('乙', (self.root / 'materials/processed/conflicts/fixture-source/fixture-example.md').read_text(encoding='utf-8'))
        self.assertIn('local 知识校验通过，2 条', self.run_argv('node', 'local'))
        self.assertIn('public 知识校验通过，0 条', self.run_argv('node', 'public'))

    def test_resume_when_only_the_dependent_note_was_written(self):
        self.make_manifest('甲')
        self.apply()
        (self.root / 'content/private/fixture-basis.md').unlink()
        (self.root / 'sources/private/fixture-source.json').unlink()
        result = self.apply()
        self.assertIn('unchanged=1', result)
        self.assertIn('created=1', result)
        self.assertIn('local 知识校验通过，2 条', self.run_argv('node', 'local'))

    def test_utf8_and_office_extraction_units(self):
        inbox = self.root / 'materials/inbox'
        (inbox / 'sample.txt').write_text('一行\n二行', encoding='utf-8')
        self.assertEqual(self.extract('sample.txt')['units'][1]['text'], '二行')
        with ZipFile(inbox / 'sample.docx', 'w') as archive:
            archive.writestr('word/document.xml', '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>文档段落</w:t></w:r></w:p></w:body></w:document>')
        self.assertEqual(self.extract('sample.docx')['units'][0]['text'], '文档段落')
        with ZipFile(inbox / 'sample.pptx', 'w') as archive:
            archive.writestr('ppt/presentation.xml', '<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><p:sldIdLst><p:sldId r:id="r2"/><p:sldId r:id="r1"/></p:sldIdLst></p:presentation>')
            archive.writestr('ppt/_rels/presentation.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r1" Target="slides/slide1.xml"/><Relationship Id="r2" Target="slides/slide2.xml"/></Relationships>')
            for index in (1, 2):
                archive.writestr(f'ppt/slides/slide{index}.xml', f'<a:p xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:r><a:t>页面 {index}</a:t></a:r></a:p>')
        self.assertEqual([unit['text'] for unit in self.extract('sample.pptx')['units']], ['页面 2', '页面 1'])


if __name__ == '__main__':
    unittest.main()
