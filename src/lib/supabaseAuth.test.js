import { supabaseAuth } from './supabaseAuth';
import { getSupabase, requireConnection } from './supabaseClient';
jest.mock('./supabaseClient', () => ({ getSupabase: jest.fn(), requireConnection: jest.fn(), friendlyError: () => new Error('Falha de autenticação') }));
let client;
beforeEach(() => {
  jest.clearAllMocks();
  client = { auth: {
    signUp: jest.fn().mockResolvedValue({ data: { user: { id: 'new' }, session: null }, error: null }),
    resetPasswordForEmail: jest.fn().mockResolvedValue({ data: {}, error: null }),
    getUser: jest.fn().mockResolvedValue({ data: { user: null }, error: new Error('Expired') }),
    updateUser: jest.fn(), signOut: jest.fn(),
  } };
  getSupabase.mockReturnValue(client);
});
test('signup preserves pending confirmation without pretending the user is signed in', async () => {
  const result = await supabaseAuth.signUp({ email: 'test@example.com', password: 'example-password', options: { data: { nome: 'Teste' } } });
  expect(result.data.session).toBeNull();
  expect(client.auth.signUp.mock.calls[0][0].options.emailRedirectTo).toBe(`${window.location.origin}/login`);
});
test('reset emails return to the actual app origin', async () => {
  await supabaseAuth.requestPasswordReset('test@example.com');
  expect(client.auth.resetPasswordForEmail).toHaveBeenCalledWith('test@example.com', { redirectTo: `${window.location.origin}/redefinir-senha` });
});
test('an expired recovery session cannot change a password', async () => {
  const result = await supabaseAuth.resetPassword('', 'example-password');
  expect(result.error).toBeTruthy();
  expect(client.auth.updateUser).not.toHaveBeenCalled();
});
test('offline changes stop before contacting Supabase', async () => {
  requireConnection.mockImplementationOnce(() => { throw new Error('Sem conexão'); });
  expect((await supabaseAuth.requestPasswordReset('test@example.com')).error.message).toBe('Sem conexão');
  expect(client.auth.resetPasswordForEmail).not.toHaveBeenCalled();
});
