beforeEach(() => { jest.resetModules(); global.fetch = jest.fn(); });
test('chapter navigation reuses a single Bible download', async () => {
  const bible = [{ abbrev: 'gn', chapters: [['texto']] }];
  fetch.mockResolvedValue({ ok: true, json: async () => bible });
  const { loadBible } = require('./bible');
  expect(await loadBible()).toEqual(bible);
  expect(await loadBible()).toEqual(bible);
  expect(fetch).toHaveBeenCalledTimes(1);
});
test('a failed download can be retried', async () => {
  fetch.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ok: true, json: async () => [] });
  const { loadBible } = require('./bible');
  await expect(loadBible()).rejects.toThrow('offline');
  await expect(loadBible()).resolves.toEqual([]);
});
