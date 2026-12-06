import { useEffect, useSyncExternalStore } from 'react';
import schema from '../data/apiBible.json';

export const apiBooks = schema.books;
export const bookNamesById = Object.fromEntries(Object.entries(apiBooks).map(([name, book]) => [book.id, name]));
const listeners = new Set();
let state = { versions: [], selectedId: '', loading: true, error: '' };
let pending;
let expires = 0;
const publish = update => { state = { ...state, ...update }; listeners.forEach(callback => callback()); };
const subscribe = callback => { listeners.add(callback); return () => listeners.delete(callback); };
function savedVersion() {
  try { return localStorage.getItem('bible-version') || localStorage.getItem('reading-version') || ''; }
  catch { return ''; }
}
export function resolveVersion(versions, preference) {
  return versions.find(item => item.id === preference || item.code === preference?.toUpperCase())?.id ||
    versions.find(item => item.code === 'NAA')?.id || versions[0]?.id || '';
}
async function requestBible(path, { signal } = {}) {
  if (navigator.onLine === false) throw new Error('Conecte-se à internet para consultar a Bíblia nesta edição.');
  let response;
  try { response = await fetch(`/api/bible/${path}`, { signal, cache: 'no-store', credentials: 'omit' }); }
  catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new Error('Não foi possível conectar ao serviço de leitura. Tente novamente.');
  }
  let result;
  try { result = await response.json(); }
  catch { throw new Error('O serviço de leitura não respondeu corretamente. Verifique o servidor.'); }
  if (!response.ok) throw new Error(result?.message || 'Não foi possível consultar a Bíblia.');
  if (path === 'versions' ? !Array.isArray(result?.versions) : !result?.data || !result?.edition?.id || typeof result?.meta?.fumsToken !== 'string') {
    throw new Error('O serviço de leitura retornou dados incompletos. Tente novamente.');
  }
  return result;
}
export async function refreshVersions(force = false) {
  if (!force && expires > Date.now()) return state;
  if (pending) return pending;
  publish({ loading: true, error: '' });
  pending = (async () => {
    try {
      const result = await requestBible('versions');
      const versions = (result.versions || []).filter(item => ['NAA', 'ARC', 'NTLH'].includes(item.code));
      const selectedId = resolveVersion(versions, state.selectedId || savedVersion());
      if (!selectedId) throw new Error('Nenhuma das edições NAA, ARC ou NTLH está habilitada para esta chave na API.Bible.');
      try { localStorage.setItem('bible-version', selectedId); } catch { /* Storage is optional. */ }
      expires = Date.now() + 300000;
      publish({ versions, selectedId, loading: false, error: '' });
    } catch (error) { publish({ versions: [], selectedId: '', loading: false, error: error.message }); }
    return state;
  })();
  try { return await pending; } finally { pending = null; }
}
export function selectVersion(id) {
  if (!state.versions.some(item => item.id === id)) return;
  try { localStorage.setItem('bible-version', id); } catch { /* Storage is optional. */ }
  publish({ selectedId: id });
}
export function useBibleVersion() {
  const snapshot = useSyncExternalStore(subscribe, () => state);
  useEffect(() => { refreshVersions(); }, []);
  return { ...snapshot, edition: snapshot.versions.find(item => item.id === snapshot.selectedId), selectVersion, retry: () => refreshVersions(true) };
}
export function loadChapter(version, book, chapter, options) {
  const id = apiBooks[book]?.id;
  if (!id) return Promise.reject(new Error('Livro não encontrado.'));
  return requestBible(`chapter?${new URLSearchParams({ version, chapter: `${id}.${chapter}` })}`, options);
}
export function searchBible(version, query, offset = 0, options) {
  return requestBible(`search?${new URLSearchParams({ version, q: query, offset: String(offset) })}`, options);
}
