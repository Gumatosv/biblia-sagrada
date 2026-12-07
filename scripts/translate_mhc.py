"""Produce a reviewable, local Portuguese draft from imported MHC English.

Optional offline tooling: ctranslate2 and sentencepiece (not runtime dependencies).
Pass --model to an unpacked Argos en_pt 1.9 model; no paid translation service.
"""
import argparse
import gzip
import hashlib
import json
import os
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def translation_context(model_path, book, beam_size=2):
    import ctranslate2
    import sentencepiece
    model = Path(model_path)
    tokenizer = sentencepiece.SentencePieceProcessor(model_file=str(model / 'sentencepiece.model'))
    workers = min(4, max(1, (os.cpu_count() or 4) // 4))
    translator = ctranslate2.Translator(str(model / 'model'), device='cpu', compute_type='int8', inter_threads=workers, intra_threads=2)
    path = ROOT / f'public/commentaries/mhc/en/{book}.json.gz'
    source = json.loads(gzip.decompress(path.read_bytes()))
    cache_path = ROOT / '.local-installers/mhc/translation-cache.json'
    cache = json.loads(cache_path.read_text(encoding='utf-8')) if cache_path.exists() else {}

    def chunks_for(text):
        # Hard token boundaries prevent implicit model input truncation. Prefer
        # sentence boundaries, then words, for long paragraphs in this edition.
        chunks, current = [], ''
        for sentence in re.split(r'(?<=[.!?;])\s+(?=[A-Z0-9\[(])', text):
            for word in sentence.split():
                candidate = (current + ' ' + word).strip()
                if len(tokenizer.encode(candidate, out_type=str)) > 150 and current:
                    chunks.append(current)
                    current = word
                else:
                    current = candidate
            if current:
                chunks.append(current)
                current = ''
        if current:
            chunks.append(current)
        return chunks

    def translate(text):
        text = text.strip().replace('\ufffd', ' — ')
        if not text:
            return ''
        digest = hashlib.sha256(text.encode()).hexdigest()
        if digest in cache:
            return cache[digest].replace('\u2581', ' ').strip()
        chunks = chunks_for(text)
        inputs = [tokenizer.encode(chunk, out_type=str) for chunk in chunks]
        results = translator.translate_batch(inputs, beam_size=beam_size, max_batch_size=16, max_decoding_length=512)
        if any(len(result.hypotheses[0]) >= 512 for result in results):
            raise ValueError('Translation reached output limit; refusing truncated text.')
        translated = ' '.join(tokenizer.decode(result.hypotheses[0]).replace('\u2581', ' ').strip() for result in results)
        cache[digest] = translated
        return translated

    def checkpoint():
        temporary = cache_path.with_suffix('.tmp')
        temporary.write_text(json.dumps(cache, ensure_ascii=False), encoding='utf-8')
        temporary.replace(cache_path)

    def prefill(records):
        texts = {}
        for entry in records:
            for block in entry['blocks']:
                pending = []
                for run in [*block['runs'], {'reference': 'end'}]:
                    if run.get('reference'):
                        text = ''.join(pending).strip().replace('\ufffd', ' — ')
                        pending.clear()
                        digest = hashlib.sha256(text.encode()).hexdigest()
                        if text and digest not in cache:
                            texts[digest] = text
                    else:
                        pending.append(run['text'])
        jobs, sizes, outputs = [], {}, {}
        for digest, text in texts.items():
            chunks = chunks_for(text)
            sizes[digest] = len(chunks)
            outputs[digest] = []
            jobs.extend((digest, tokenizer.encode(chunk, out_type=str)) for chunk in chunks)
        for offset in range(0, len(jobs), 192):
            batch = jobs[offset:offset + 192]
            results = translator.translate_batch([job[1] for job in batch], beam_size=beam_size, max_batch_size=32, max_decoding_length=512)
            for (digest, _), result in zip(batch, results):
                if len(result.hypotheses[0]) >= 512:
                    raise ValueError('Translation reached output limit; refusing truncated text.')
                outputs[digest].append(tokenizer.decode(result.hypotheses[0]).replace('\u2581', ' ').strip())
                if len(outputs[digest]) == sizes[digest]:
                    cache[digest] = ' '.join(outputs[digest])
            checkpoint()
            print(f'Batch progress: {min(offset + len(batch), len(jobs))}/{len(jobs)} fragments', flush=True)

    return source, translate, checkpoint, prefill


def translate_book_chapter(model_path, book, chapter, context=None):
    source, translate, checkpoint, prefill = context or translation_context(model_path, book)
    prefill(source['chapters'][str(chapter)])
    entries = []
    editorial = json.loads((ROOT / 'scripts/data/mhc-pt-BR-editorial.json').read_text(encoding='utf-8'))
    for original in source['chapters'][str(chapter)]:
        blocks = []
        for block in original['blocks']:
            runs, pending = [], []

            def flush():
                if pending:
                    value = translate(''.join(pending))
                    if value:
                        runs.append({'text': value + ' '})
                    pending.clear()

            for run in block['runs']:
                if run.get('reference'):
                    flush()
                    # Targets and original reference labels survive translation.
                    runs.append({'text': run['text'], 'reference': run['reference']})
                else:
                    pending.append(run['text'])
            flush()
            source_text = ''.join(run['text'] for run in block['runs']).strip()
            outline = re.match(r'^(\[\d+\.\]|\(\d+\.\)|\d+\.|[IVXLCDM]+\.)\s*', source_text)
            if outline and runs and not runs[0].get('reference'):
                runs[0]['text'] = outline[1] + ' ' + re.sub(r'^(?:Eu\.|[IVXLCDM]+\.|\[\d+\.\]|\(\d+\.\)|\d+\.)\s*', '', runs[0]['text'])
            override = editorial.get(original['id'], {}).get(block['id'])
            if override:
                references = [run for run in block['runs'] if run.get('reference')]
                runs, used, position = [], [], 0
                for match in re.finditer(r'\{ref:(\d+)\|([^}]+)\}', override):
                    if match.start() > position:
                        runs.append({'text': override[position:match.start()]})
                    index = int(match[1])
                    runs.append({'text': match[2], 'reference': references[index]['reference']})
                    used.append(index)
                    position = match.end()
                if position < len(override):
                    runs.append({'text': override[position:]})
                if used != list(range(len(references))):
                    raise ValueError('Editorial override must explicitly preserve reference runs.')
            blocks.append({'id': block['id'], 'kind': block['kind'], 'runs': runs})
        entries.append({key: value for key, value in original.items() if key not in ('blocks', 'originalOsis')} | {'blocks': blocks})
        checkpoint()
        print(f"Translated {original['id']} ({len(blocks)} paragraphs)", flush=True)
    reviewed = any(original['id'] in editorial for original in source['chapters'][str(chapter)])
    document = {'schemaVersion': 1, 'provenance': source['provenance'], 'book': book, 'chapter': chapter,
                'translation': {'language': 'pt-BR', 'credit': 'Tradução do Bíblia Vida',
                                'method': 'Tradução automática local do original inglês, com revisão parcial do Bíblia Vida. Prévia para revisão.' if reviewed else 'Tradução automática local do original inglês pelo Bíblia Vida. Prévia ainda não revisada.',
                                'reviewStatus': 'partial' if reviewed else 'pending',
                                'status': 'draft', 'engine': 'Argos en_pt 1.9 / OPUS-MT',
                                'modelCredit': 'Jörg Tiedemann e Santhosh Thottingal, OPUS-MT (2020), modelo CC BY 4.0',
                                'modelSource': 'https://github.com/argosopentech/argospm-index',
                                'sourceLanguage': 'en'}, 'entries': entries}
    output = ROOT / f'public/commentaries/mhc/pt-BR/{book}/{chapter}.json'
    output.parent.mkdir(parents=True, exist_ok=True)
    temporary = output.with_suffix('.tmp')
    temporary.write_text(json.dumps(document, ensure_ascii=False, indent=2), encoding='utf-8')
    temporary.replace(output)
    return output


def update_catalog():
    available = {}
    for path in sorted((ROOT / 'public/commentaries/mhc/pt-BR').glob('*/*.json')):
        document = json.loads(path.read_text(encoding='utf-8'))
        if document.get('schemaVersion') != 1 or document.get('translation', {}).get('language') != 'pt-BR' or not isinstance(document.get('entries'), list):
            raise ValueError(f'Invalid translation: {path.name}')
        available.setdefault(document['book'], []).append(document['chapter'])
    available = {book: sorted(chapters) for book, chapters in available.items()}
    output = ROOT / 'src/data/mhcPortuguese.json'
    output.write_text(json.dumps(available, indent=2), encoding='utf-8')
    return available


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--model', required=True)
    parser.add_argument('--book', default='JHN')
    parser.add_argument('--chapter', type=int, default=1)
    parser.add_argument('--all-chapters', action='store_true')
    parser.add_argument('--skip-existing', action='store_true')
    parser.add_argument('--beam-size', type=int, choices=(1, 2, 4), default=2)
    args = parser.parse_args()
    context = translation_context(args.model, args.book, args.beam_size)
    chapters = sorted(map(int, context[0]['chapters'])) if args.all_chapters else [args.chapter]
    for chapter in chapters:
        output = ROOT / f'public/commentaries/mhc/pt-BR/{args.book}/{chapter}.json'
        if args.skip_existing and output.exists():
            print(f'Skipped existing {args.book} {chapter}', flush=True)
            continue
        print(f'Starting {args.book} {chapter}/{len(chapters)}', flush=True)
        print(translate_book_chapter(args.model, args.book, chapter, context), flush=True)
    print('Available translations:', update_catalog(), flush=True)
