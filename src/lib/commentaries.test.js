import { renderHook, waitFor } from '@testing-library/react';
import { loadCommentary, useCommentary } from './commentaries';
import translations from '../data/mhcPortuguese.json';

beforeEach(() => { global.fetch = jest.fn(); localStorage.clear(); });
afterEach(() => { delete global.fetch; });
const fixture = chapter => ({ schemaVersion: 1, book: 'JHN', chapter, provenance: { module: 'MHC' }, translation: { language: 'pt-BR' }, entries: [] });

test('Portuguese John is available in all 21 chapters', () => {
  expect(translations.JHN).toEqual(Array.from({ length: 21 }, (_, i) => i + 1));
});
test('loads and reuses the selected chapter without calling API.Bible', async () => {
  fetch.mockResolvedValue({ ok: true, json: async () => fixture(21) });
  const first = await loadCommentary('mhc-pt', 'João', 21);
  expect(first.chapter).toBe(21);
  expect(fetch).toHaveBeenCalledWith('/commentaries/mhc/pt-BR/JHN/21.json', expect.objectContaining({ credentials: 'omit' }));
  await loadCommentary('mhc-pt', 'João', 21);
  expect(fetch).toHaveBeenCalledTimes(1);
});
test('does not silently show another book or the wrong chapter', async () => {
  await expect(loadCommentary('mhc-pt', 'Gênesis', 1)).rejects.toThrow(/ainda não está disponível/);
  expect(fetch).not.toHaveBeenCalled();
  fetch.mockResolvedValue({ ok: true, json: async () => fixture(2) });
  await expect(loadCommentary('mhc-pt', 'João', 3)).rejects.toThrow(/incompatível/);
});
test('keeps Portuguese selected when moving between John chapters in the phone preview', async () => {
  fetch.mockImplementation(async url => ({ ok: true, json: async () => fixture(Number(url.split('/').pop().split('.')[0])) }));
  const view = renderHook(({ chapter, requested }) => useCommentary('João', chapter, requested), {
    initialProps: { chapter: 20, requested: 'mhc-pt' },
  });
  await waitFor(() => expect(view.result.current.document?.chapter).toBe(20));
  expect(localStorage.getItem('reading-commentary')).toBe('mhc-pt');
  view.rerender({ chapter: 19, requested: null });
  await waitFor(() => expect(view.result.current.document?.chapter).toBe(19));
  expect(view.result.current.selectedId).toBe('mhc-pt');
  view.unmount();
});
