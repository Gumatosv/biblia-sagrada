"""Import the supplied public-domain CrossWire MHC zCom4 ZIP, without executing it.

python scripts/import_mhc.py C:/path/MHC.zip
The original OSIS, exact linked ranges and structured paragraphs are retained.
"""
import argparse
import gzip
import hashlib
import json
import re
import struct
import zipfile
import zlib
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = 'https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=MHC'


class Paragraphs(HTMLParser):
    """Convert OSIS milestones to safe text runs; retain reference targets."""
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks = []
        self.runs = []
        self.kind = 'paragraph'
        self.reference = None
        self.emphasis = False

    def flush(self):
        if ''.join(run['text'] for run in self.runs).strip():
            self.blocks.append({'id': f'p{len(self.blocks) + 1}', 'kind': self.kind, 'runs': self.runs})
        self.runs = []
        self.kind = 'paragraph'

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == 'title':
            self.flush()
            self.kind = 'heading'
        elif tag in ('p', 'lg', 'l') or (tag == 'div' and attrs.get('type') == 'x-p' and 'sid' in attrs):
            self.flush()
        elif tag == 'reference':
            self.reference = attrs.get('osisref')
        elif tag == 'hi':
            self.emphasis = True

    def handle_endtag(self, tag):
        if tag in ('title', 'p', 'lg', 'l'):
            self.flush()
        elif tag == 'reference':
            self.reference = None
        elif tag == 'hi':
            self.emphasis = False

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag in ('reference', 'hi'):
            self.handle_endtag(tag)

    def handle_data(self, text):
        if not text:
            return
        run = {'text': text}
        if self.reference:
            run['reference'] = self.reference
        if self.emphasis:
            run['emphasis'] = True
        self.runs.append(run)


def paragraphs(osis):
    parser = Paragraphs()
    parser.feed(osis)
    parser.flush()
    return parser.blocks


def split_preface(osis):
    # osis2mod attaches book/chapter introductions to the first verse's entry.
    # Keep them as a separate disclosure, never assign them to a single verse.
    match = re.search(r'<div\b[^>]*subType="x-preverse"[^>]*eID="[^"]+"[^>]*/>', osis)
    if match:
        return osis[:match.end()], osis[match.end():]
    return '', osis


def import_module(zip_path, destination):
    canon = json.loads((ROOT / 'scripts/data/kjv-versification.json').read_text(encoding='utf-8'))
    archive_hash = hashlib.sha256(Path(zip_path).read_bytes()).hexdigest()
    with zipfile.ZipFile(zip_path) as archive:
        conf = archive.read('mods.d/mhc.conf').decode('utf-8')
        required = ('ModDrv=zCom4', 'CompressType=ZIP', 'BlockType=BOOK', 'Versification=KJV', 'DistributionLicense=Public Domain')
        if not all(value in conf for value in required):
            raise ValueError('Unsupported module configuration; expected public-domain MHC zCom4/ZIP/BOOK/KJV.')
        version = re.search(r'^Version=(.+)$', conf, re.M)[1].strip()
        provenance = {'module': 'MHC', 'version': version, 'author': 'Matthew Henry',
                      'title': "Matthew Henry's Complete Commentary on the Whole Bible",
                      'source': SOURCE, 'textSource': 'http://www.ccel.org/',
                      'license': 'Public Domain', 'language': 'en', 'versification': 'KJV',
                      'archiveSha256': archive_hash}
        destination.mkdir(parents=True, exist_ok=True)
        (destination / 'mhc.conf').write_text(conf, encoding='utf-8')
        catalog = {**provenance, 'schemaVersion': 1, 'books': [], 'entryCount': 0}
        for testament, books in [('ot', canon['books'][:39]), ('nt', canon['books'][39:])]:
            prefix = 'modules/comments/zcom4/mhc/' + testament
            index = archive.read(prefix + '.bzv')
            block_index = archive.read(prefix + '.bzs')
            compressed = archive.read(prefix + '.bzz')
            expected = 2 + sum(1 + len(book['verses']) + sum(book['verses']) for book in books)
            if len(index) != expected * 12:
                raise ValueError('KJV index length mismatch; refusing incorrect verse mapping.')
            blocks = {}

            def entry(slot):
                block, offset, length = struct.unpack_from('<III', index, slot * 12)
                if not length:
                    return (block, offset, length), ''
                if block not in blocks:
                    start, size, unpacked = struct.unpack_from('<III', block_index, block * 12)
                    if unpacked > 64 * 1024 * 1024:
                        raise ValueError('Module block exceeds size limit.')
                    decoder = zlib.decompressobj()
                    raw = decoder.decompress(compressed[start:start + size], unpacked + 1)
                    if len(raw) != unpacked or not decoder.eof:
                        raise ValueError('Compressed block size mismatch.')
                    blocks[block] = raw
                raw = blocks[block][offset:offset + length]
                if len(raw) != length:
                    raise ValueError('Commentary entry outside block bounds.')
                return (block, offset, length), raw.decode('utf-8')

            slot = 2  # module and testament headings precede the first book
            for book in books:
                _, book_intro = entry(slot)
                slot += 1
                chapters = {}
                for chapter, verse_count in enumerate(book['verses'], 1):
                    _, chapter_intro = entry(slot)
                    slot += 1
                    groups = []
                    for verse in range(1, verse_count + 1):
                        pointer, osis = entry(slot)
                        slot += 1
                        if not osis:
                            continue
                        if groups and groups[-1]['pointer'] == pointer and groups[-1]['end'] == verse - 1:
                            groups[-1]['end'] = verse
                        else:
                            groups.append({'start': verse, 'end': verse, 'osis': osis, 'pointer': pointer})
                    records = []

                    def record(kind, osis, start=None, end=None):
                        parsed = paragraphs(osis)
                        if not parsed:
                            return
                        identity = f"{book['id']}.{chapter}." + (f'{start}-{end}' if kind == 'passage' else f'{kind}-{len(records)}')
                        records.append({'id': identity, 'kind': kind, 'start': {'book': book['id'], 'chapter': chapter, 'verse': start},
                                        'end': {'book': book['id'], 'chapter': chapter, 'verse': end},
                                        'sourceSha256': hashlib.sha256(osis.encode('utf-8')).hexdigest(),
                                        'originalOsis': osis, 'blocks': parsed})

                    if chapter == 1:
                        record('book', book_intro)
                    record('chapter', chapter_intro)
                    for group in groups:
                        preface, passage = split_preface(group['osis'])
                        record('chapter', preface)
                        record('passage', passage, group['start'], group['end'])
                    chapters[str(chapter)] = records
                    catalog['entryCount'] += len(records)
                document = {'schemaVersion': 1, 'provenance': provenance, 'book': book['id'], 'chapters': chapters}
                payload = json.dumps(document, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
                (destination / 'en').mkdir(exist_ok=True)
                (destination / 'en' / (book['id'] + '.json.gz')).write_bytes(gzip.compress(payload, mtime=0))
                catalog['books'].append({'id': book['id'], 'name': book['name'], 'chapters': len(book['verses'])})
                blocks.clear()
            assert slot * 12 == len(index)
        (destination / 'catalog.json').write_text(json.dumps(catalog, ensure_ascii=False, indent=2), encoding='utf-8')
        return catalog


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('zip', type=Path)
    parser.add_argument('--output', type=Path, default=ROOT / 'public/commentaries/mhc')
    args = parser.parse_args()
    result = import_module(args.zip, args.output)
    print(f"Imported {len(result['books'])} books, {result['entryCount']} entries; source SHA-256 {result['archiveSha256']}")
