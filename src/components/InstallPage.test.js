import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import InstallPage from './InstallPage';
import PwaStatus from './PwaStatus';
import { usePwa } from '../lib/pwa';

jest.mock('../lib/pwa', () => ({ usePwa: jest.fn(), installPwa: jest.fn(), applyPwaUpdate: jest.fn() }));
jest.mock('react-router-dom', () => { global.TextEncoder = require('util').TextEncoder; return jest.requireActual('react-router'); });
beforeEach(() => { usePwa.mockReturnValue({ ready: true, canInstall: false, installed: false, online: true, error: false }); });
test('installation page explains offline reading without promising offline synchronization', () => {
  render(<MemoryRouter><InstallPage /></MemoryRouter>);
  expect(screen.getByRole('status')).toHaveTextContent('preparada para leitura offline');
  expect(screen.getByText(/Marcações offline não ficam em fila/)).toBeInTheDocument();
});
test('offline banner explains that changes need a connection', () => {
  usePwa.mockReturnValue({ online: false, ready: true });
  render(<PwaStatus />);
  expect(screen.getByRole('status')).toHaveTextContent('salvar o progresso e as metas');
});
