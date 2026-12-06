import { friendlyError, getSupabase, requireConnection } from './supabaseClient';

async function call(operation) {
  try {
    requireConnection();
    const result = await operation(getSupabase());
    return result.error ? { ...result, error: friendlyError(result.error) } : result;
  } catch (error) { return { data: {}, error }; }
}

export const supabaseAuth = {
  async getSession() {
    try { return await getSupabase().auth.getSession(); }
    catch (error) { return { data: { session: null }, error }; }
  },
  onAuthStateChange(callback) { return getSupabase().auth.onAuthStateChange(callback); },
  signInWithPassword: credentials => call(client => client.auth.signInWithPassword(credentials)),
  signUp: credentials => call(client => client.auth.signUp({
    ...credentials,
    options: { ...credentials.options, emailRedirectTo: `${window.location.origin}/login` },
  })),
  requestPasswordReset: email => call(client => client.auth.resetPasswordForEmail(email, {
    redirectTo: `${window.location.origin}/redefinir-senha`,
  })),
  async resetPassword(_token, password) {
    const result = await call(async client => {
      const { data, error } = await client.auth.getUser();
      if (error || !data.user) return { error: error || new Error('Sessão expirada.') };
      return client.auth.updateUser({ password });
    });
    if (!result.error) {
      const signedOut = await getSupabase().auth.signOut();
      if (signedOut.error) return { ...signedOut, error: friendlyError(signedOut.error) };
    }
    return result;
  },
  signOut: () => call(client => client.auth.signOut()),
};
