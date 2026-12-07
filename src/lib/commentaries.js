import { useEffect, useState } from 'react';
import { apiBooks } from './bible';
import portugueseChapters from '../data/mhcPortuguese.json';

export const COMMENTARY_OPTIONS = [
  { id: 'none', code: '—', name: 'Sem comentário' },
  { id: 'mhc-pt', code: 'MHC', name: 'Matthew Henry · Português' },
  { id: 'mhc-en', code: 'MHC', name: 'Matthew Henry · Original inglês completo' },
];
const cache = new Map();
const pending = new Map();

export function commentaryForVerse(entries, verse) {
  return (entries || []).find(entry => entry.kind === 'passage' && entry.start.verse <= verse && entry.end.verse >= verse) || null;
}

export function commentaryTitle(entry, book) {
  if (entry.kind !== 'passage') return `${book} ${entry.start.chapter} · Introdução${entry.kind === 'book' ? ' ao livro' : ' ao capítulo'}`;
  const start = entry.start;
  const end = entry.end;
  return `${book} ${start.chapter}:${start.verse}${start.chapter !== end.chapter ? `–${end.chapter}:${end.verse}` : start.verse !== end.verse ? `–${end.verse}` : ''}`;
}

export async function loadCommentary(selection, book, chapter) {
  const id = apiBooks[book]?.id;
  if (!id || !Number.isInteger(chapter) || chapter < 1 || chapter > apiBooks[book].chapters) throw new Error('Passagem de comentário inválida.');
  if (selection === 'mhc-pt' && !portugueseChapters[id]?.includes(chapter)) {
    throw new Error('A tradução deste capítulo ainda não está disponível em português. Você pode escolher o original inglês.');
  }
  if (!['mhc-pt', 'mhc-en'].includes(selection)) throw new Error('Comentário inválido.');
  const url = selection === 'mhc-pt' ? `/commentaries/mhc/pt-BR/${id}/${chapter}.json` : `/commentaries/mhc/en/${id}.json.gz`;
  let document = cache.get(url);
  if (!document) {
    if (!pending.has(url)) pending.set(url, (async () => {
      const response = await fetch(url, { cache: 'no-cache', credentials: 'omit' });
      if (!response.ok) throw new Error('Não foi possível carregar o comentário. Tente novamente.');
      let result;
      if (selection === 'mhc-en') {
        if (typeof DecompressionStream === 'undefined') throw new Error('Atualize o navegador para abrir o arquivo do comentário original.');
        // Some hosts transparently decode gzip; accept both forms, never HTML.
        const bytes = new Uint8Array(await response.arrayBuffer());
        const text = bytes[0] === 0x1f && bytes[1] === 0x8b ?
          await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text() : new TextDecoder().decode(bytes);
        result = JSON.parse(text);
      } else result = await response.json();
      if (result.schemaVersion !== 1 || result.book !== id || result.provenance?.module !== 'MHC') throw new Error('Arquivo de comentário inválido.');
      if (selection === 'mhc-pt' && (result.chapter !== chapter || !Array.isArray(result.entries) || result.translation?.language !== 'pt-BR')) throw new Error('Arquivo de tradução incompatível com este capítulo.');
      cache.set(url, result);
      while (cache.size > 3) cache.delete(cache.keys().next().value);
      return result;
    })());
    try { document = await pending.get(url); }
    finally { pending.delete(url); }
  }
  const entries = document.entries || document.chapters?.[String(chapter)];
  if (!Array.isArray(entries)) throw new Error('Este capítulo não possui comentário importado.');
  return { ...document, entries, chapters: undefined };
}

export function useCommentary(book, chapter, requested) {
  const [selectedId, setSelectedId] = useState(() => {
    if (COMMENTARY_OPTIONS.some(option => option.id === requested)) return requested;
    try { return COMMENTARY_OPTIONS.some(option => option.id === localStorage.getItem('reading-commentary')) ? localStorage.getItem('reading-commentary') : 'none'; }
    catch { return 'none'; }
  });
  const [state, setState] = useState({ document: null, loading: false, error: '' });
  const [attempt, setAttempt] = useState(0);
  const identity = `${selectedId}:${book}:${chapter}`;
  useEffect(() => {
    if (COMMENTARY_OPTIONS.some(option => option.id === requested)) {
      setSelectedId(requested);
      try { localStorage.setItem('reading-commentary', requested); } catch { /* Optional preference. */ }
    }
  }, [requested]);
  useEffect(() => {
    let active = true;
    setState({ document: null, loading: selectedId !== 'none', error: '', identity });
    if (selectedId === 'none') return;
    loadCommentary(selectedId, book, chapter).then(document => {
      if (active) setState({ document, loading: false, error: '', identity });
    }).catch(error => {
      if (active) setState({ document: null, loading: false, error: error.message || 'Não foi possível carregar o comentário.', identity });
    });
    return () => { active = false; };
  }, [book, chapter, selectedId, identity, attempt]);
  return { ...state, document: state.identity === identity ? state.document : null, selectedId,
    versions: COMMENTARY_OPTIONS, loading: false, contentLoading: state.loading,
    error: '', contentError: state.error,
    selectVersion: value => { setSelectedId(value); try { localStorage.setItem('reading-commentary', value); } catch { /* Optional preference. */ } },
    retry: () => setAttempt(value => value + 1) };
}
