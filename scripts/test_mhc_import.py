"""Validate the committed import, including all books and the Portuguese pilot."""
import gzip
import hashlib
import json
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / 'public/commentaries/mhc'


class MHCImportTests(unittest.TestCase):
    def test_all_john_chapters_are_available_and_keep_source_structure(self):
        english = json.loads(gzip.decompress((DATA / 'en/JHN.json.gz').read_bytes()))
        available = json.loads((ROOT / 'src/data/mhcPortuguese.json').read_text(encoding='utf-8'))
        self.assertEqual(available['JHN'], list(range(1, 22)))
        for chapter in range(1, 22):
            with self.subTest(chapter=chapter):
                translated = json.loads((DATA / f'pt-BR/JHN/{chapter}.json').read_text(encoding='utf-8'))
                self.assertEqual(translated['chapter'], chapter)
                self.assertEqual(translated['book'], 'JHN')
                self.assertEqual(translated['translation']['language'], 'pt-BR')
                self.assertEqual(translated['translation']['status'], 'draft')
                originals = english['chapters'][str(chapter)]
                self.assertEqual(len(originals), len(translated['entries']))
                for source, target in zip(originals, translated['entries']):
                    for field in ('id', 'start', 'end', 'kind', 'sourceSha256'):
                        self.assertEqual(source[field], target[field])
                    self.assertEqual([(b['id'], b['kind']) for b in source['blocks']], [(b['id'], b['kind']) for b in target['blocks']])
                    refs = lambda entry: [r['reference'] for b in entry['blocks'] for r in b['runs'] if r.get('reference')]
                    self.assertEqual(refs(source), refs(target))
                    for block in target['blocks']:
                        text = ''.join(run['text'] for run in block['runs'])
                        self.assertTrue(text.strip())
                        self.assertNotIn('\u2581', text)
                        self.assertNotIn('{ref:', text)

    def test_complete_corpus_and_source_ranges(self):
        catalog = json.loads((DATA / 'catalog.json').read_text(encoding='utf-8'))
        self.assertEqual(len(catalog['books']), 66)
        self.assertEqual(sum(book['chapters'] for book in catalog['books']), 1189)
        self.assertEqual(catalog['license'], 'Public Domain')
        entries = 0
        for book in catalog['books']:
            document = json.loads(gzip.decompress((DATA / 'en' / (book['id'] + '.json.gz')).read_bytes()))
            self.assertEqual(len(document['chapters']), book['chapters'])
            for chapter, records in document['chapters'].items():
                ranges = []
                for entry in records:
                    entries += 1
                    self.assertEqual(entry['start']['book'], book['id'])
                    self.assertEqual(entry['end']['chapter'], int(chapter))
                    self.assertEqual(hashlib.sha256(entry['originalOsis'].encode()).hexdigest(), entry['sourceSha256'])
                    self.assertTrue(entry['blocks'])
                    if entry['kind'] == 'passage':
                        start, end = entry['start']['verse'], entry['end']['verse']
                        self.assertLessEqual(start, end)
                        self.assertTrue(all(end < other[0] or start > other[1] for other in ranges))
                        ranges.append((start, end))
        self.assertEqual(entries, catalog['entryCount'])

    def test_john_translation_preserves_every_block_and_reference(self):
        english = json.loads(gzip.decompress((DATA / 'en/JHN.json.gz').read_bytes()))['chapters']['1']
        translated = json.loads((DATA / 'pt-BR/JHN/1.json').read_text(encoding='utf-8'))
        self.assertEqual(translated['translation']['credit'], 'Tradução do Bíblia Vida')
        self.assertEqual(len(english), len(translated['entries']))
        for original, portuguese in zip(english, translated['entries']):
            for field in ('id', 'kind', 'start', 'end', 'sourceSha256'):
                self.assertEqual(original[field], portuguese[field])
            self.assertEqual([(block['id'], block['kind']) for block in original['blocks']], [(block['id'], block['kind']) for block in portuguese['blocks']])
            references = lambda entry: [run['reference'] for block in entry['blocks'] for run in block['runs'] if run.get('reference')]
            self.assertEqual(references(original), references(portuguese))
            self.assertNotIn('\u2581', json.dumps(portuguese, ensure_ascii=False))
        first, second = translated['entries'][1:3]
        self.assertEqual((first['start']['verse'], first['end']['verse']), (1, 5))
        self.assertEqual((second['start']['verse'], second['end']['verse']), (6, 14))


if __name__ == '__main__':
    unittest.main()
