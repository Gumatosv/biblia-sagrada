import { supabaseApi } from './supabaseApi';
import { getSupabase } from './supabaseClient';
jest.mock('./supabaseClient', () => ({ getSupabase: jest.fn(), friendlyError: () => new Error('Falha no banco') }));

let client, queries, results;
beforeEach(() => {
  queries = []; results = [];
  client = { auth: { getSession: jest.fn().mockResolvedValue({ data: { session: { user: { id: 'owner' } } } }) },
    from: jest.fn(table => {
      const query = { table, then: (resolve, reject) => Promise.resolve(results.shift() || { data: [], error: null }).then(resolve, reject) };
      for (const method of ['select', 'eq', 'order', 'range', 'limit', 'maybeSingle', 'upsert', 'delete']) query[method] = jest.fn(() => query);
      queries.push(query); return query;
    }) };
  getSupabase.mockReturnValue(client);
});

test('reads all 1088 chapters across API pages and scopes every page to the signed-in user', async () => {
  const rows = Array.from({ length: 1088 }, (_, i) => ({ livro: `Livro ${i}`, capitulo: 1 }));
  results.push(...[rows.slice(0,500), rows.slice(500,1000), rows.slice(1000)].map(data => ({ data })));
  const progress = await supabaseApi('/progress');
  expect(Object.keys(progress)).toHaveLength(1088);
  expect(queries).toHaveLength(3);
  queries.forEach(query => expect(query.eq).toHaveBeenCalledWith('user_id', 'owner'));
  expect(queries[2].range).toHaveBeenCalledWith(1000,1499);
});

test('marking a book keeps timestamps of chapters already read', async () => {
  await supabaseApi('/progress/book', { method: 'PUT', body: { livro: 'Judas' } });
  expect(queries[0].upsert).toHaveBeenCalledWith([{ user_id: 'owner', livro: 'Judas', capitulo: 1 }], {
    onConflict: 'user_id,livro,capitulo', ignoreDuplicates: true,
  });
});

test('deleting progress always filters the owner, book and chapter', async () => {
  await supabaseApi('/progress/chapter', { method: 'DELETE', body: { livro: 'Judas', capitulo: 1 } });
  expect(queries[0].eq.mock.calls).toEqual([['user_id','owner'],['livro','Judas'],['capitulo',1]]);
});

test('invalid chapters and signed-out users never write', async () => {
  await expect(supabaseApi('/progress/chapter', { method: 'PUT', body: { livro: 'Judas', capitulo: 2 } })).rejects.toThrow('inválido');
  client.auth.getSession.mockResolvedValue({ data: { session: null } });
  await expect(supabaseApi('/goal', { method: 'DELETE' })).rejects.toThrow('Entre');
  expect(client.from).not.toHaveBeenCalled();
});

test('database errors propagate instead of reporting a successful save', async () => {
  results.push({ error: { code: '42501' } });
  await expect(supabaseApi('/goal', { method: 'DELETE' })).rejects.toThrow('Falha no banco');
});
