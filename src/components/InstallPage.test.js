import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InstallPage from './InstallPage';
import PwaStatus from './PwaStatus';
import { checkPwaUpdate, applyPwaUpdate, usePwa } from '../lib/pwa';

jest.mock('../lib/pwa', () => ({ usePwa: jest.fn(), installPwa: jest.fn(), applyPwaUpdate: jest.fn(), checkPwaUpdate: jest.fn() }));
jest.mock('react-router-dom', () => { global.TextEncoder = require('util').TextEncoder; return jest.requireActual('react-router'); });
beforeEach(() => { usePwa.mockReturnValue({ ready: true, canInstall: false, installed: false, online: true, error: false }); });
test('installation page explains online Scripture and does not promise offline synchronization', () => {
  render(<MemoryRouter><InstallPage /></MemoryRouter>);
  expect(screen.getByRole('status')).toHaveTextContent('estrutura do aplicativo');
  expect(screen.getByText(/Nenhuma edição é baixada/)).toBeInTheDocument();
  expect(screen.getByText(/Marcações offline não ficam em fila/)).toBeInTheDocument();
});
test('offline banner explains that changes need a connection', () => {
  usePwa.mockReturnValue({ online: false, ready: true });
  render(<PwaStatus />);
  expect(screen.getByRole('status')).toHaveTextContent('salvar o progresso e as metas');
});
test('allows checking and applying a pending app update', () => {
  const view = render(<MemoryRouter><InstallPage /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Verificar atualização' }));
  expect(checkPwaUpdate).toHaveBeenCalled();
  usePwa.mockReturnValue({ online: true, ready: true, installed: true, updateReady: true });
  view.rerender(<MemoryRouter><InstallPage /></MemoryRouter>);
  fireEvent.click(screen.getByRole('button', { name: 'Atualizar agora' }));
  expect(applyPwaUpdate).toHaveBeenCalled();
});
