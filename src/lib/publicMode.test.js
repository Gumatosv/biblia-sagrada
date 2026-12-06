jest.mock('./appMode', () => ({ PUBLIC_READING_ONLY: true }));
import { auth } from './auth';
import { api } from './api';

beforeEach(() => { global.fetch = jest.fn(); });
test('the public reading build never requests sessions or sends account data', async () => {
  expect(await auth.getSession()).toEqual({ data: { session: null }, error: null });
  await expect(api('/auth/signup', { method: 'POST', body: { password: 'not-sent' } })).rejects.toThrow('versão pública');
  expect(fetch).not.toHaveBeenCalled();
});
