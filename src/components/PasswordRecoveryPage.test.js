import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { ForgotPasswordPage, ResetPasswordPage } from './PasswordRecoveryPage';
import { auth } from '../lib/auth';

jest.mock('../lib/auth', () => ({ auth: { requestPasswordReset: jest.fn(), resetPassword: jest.fn() } }));
jest.mock('react-router-dom', () => { global.TextEncoder = require('util').TextEncoder; return jest.requireActual('react-router'); });
function show(path) {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/esqueci-senha" element={<ForgotPasswordPage />} /><Route path="/redefinir-senha" element={<ResetPasswordPage />} /></Routes></MemoryRouter>);
}
beforeEach(() => jest.clearAllMocks());
test('forgot password requests a link without revealing account existence', async () => {
  auth.requestPasswordReset.mockResolvedValue({ error: null });
  show('/esqueci-senha');
  fireEvent.change(screen.getByLabelText('E-mail da conta'), { target: { value: 'reader@example.com' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Enviar link de redefinição' })); });
  expect(auth.requestPasswordReset).toHaveBeenCalledWith('reader@example.com');
  expect(screen.getByRole('status')).toHaveTextContent('Se este e-mail estiver cadastrado');
});
test('missing link token directs the user to request another link', () => {
  show('/redefinir-senha');
  expect(screen.getByRole('alert')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Solicitar novo link' })).toHaveAttribute('href', '/esqueci-senha');
});
test('password mismatch never submits a reset', () => {
  show(`/redefinir-senha#token=${'a'.repeat(64)}`);
  fireEvent.change(screen.getByLabelText('Nova senha'), { target: { value: 'first-password' } });
  fireEvent.change(screen.getByLabelText('Confirmar nova senha'), { target: { value: 'different-password' } });
  fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' }));
  expect(screen.getByRole('alert')).toHaveTextContent('As senhas não coincidem');
  expect(auth.resetPassword).not.toHaveBeenCalled();
});
test('successful reset clears password fields and offers login', async () => {
  auth.resetPassword.mockResolvedValue({ error: null });
  show(`/redefinir-senha#token=${'b'.repeat(64)}`);
  fireEvent.change(screen.getByLabelText('Nova senha'), { target: { value: 'new-password' } });
  fireEvent.change(screen.getByLabelText('Confirmar nova senha'), { target: { value: 'new-password' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Salvar nova senha' })); });
  expect(auth.resetPassword).toHaveBeenCalledWith('b'.repeat(64), 'new-password');
  expect(screen.getByRole('heading', { name: 'Senha atualizada' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Ir para o login' })).toBeInTheDocument();
});
