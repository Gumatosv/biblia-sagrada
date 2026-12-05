import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ReadingGoalCard from './ReadingGoalCard';
import { getReadingGoal, saveReadingGoal, deleteReadingGoal } from '../lib/readingGoal';

jest.mock('../lib/readingGoal');
const totals = { biblia: { read: 0, total: 1189 }, novo: { read: 0, total: 260 }, antigo: { read: 0, total: 929 } };
beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers(); jest.setSystemTime(new Date(2026, 10, 6, 12));
  getReadingGoal.mockResolvedValue(null);
  saveReadingGoal.mockResolvedValue(true);
  deleteReadingGoal.mockResolvedValue(true);
});
afterEach(() => { jest.useRealTimers(); });

test('selecting a deadline previews a pace and saves the expected ISO date', async () => {
  render(<ReadingGoalCard userId="reader" totals={totals} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Criar meta' }));
  fireEvent.click(screen.getByRole('radio', { name: 'Novo Testamento' }));
  fireEvent.click(screen.getByRole('button', { name: '30 dias' }));
  expect(screen.getByText('9 capítulos por dia')).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Definir minha meta' })); });
  await waitFor(() => expect(saveReadingGoal).toHaveBeenCalledWith('reader', 'novo', '2026-12-06'));
  expect(await screen.findByRole('button', { name: 'Editar meta' })).toBeInTheDocument();
});
test('failed save keeps the form open and displays a useful error', async () => {
  saveReadingGoal.mockResolvedValue(false);
  render(<ReadingGoalCard userId="reader" totals={totals} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Criar meta' }));
  fireEvent.click(screen.getByRole('button', { name: '30 dias' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Definir minha meta' })); });
  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível salvar');
  expect(screen.getByRole('button', { name: 'Definir minha meta' })).toBeEnabled();
});
test('removing the goal requires confirmation and keeps reading progress separate', async () => {
  getReadingGoal.mockResolvedValue({ escopo: 'novo', data_alvo: '2026-12-06' });
  render(<ReadingGoalCard userId="reader" totals={totals} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Remover' }));
  expect(deleteReadingGoal).not.toHaveBeenCalled();
  expect(screen.getByText(/Seus capítulos lidos serão mantidos/)).toBeInTheDocument();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Remover meta' })); });
  await waitFor(() => expect(deleteReadingGoal).toHaveBeenCalledWith('reader'));
  expect(await screen.findByRole('button', { name: 'Criar meta' })).toBeInTheDocument();
});
