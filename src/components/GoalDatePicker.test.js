import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import GoalDatePicker from './GoalDatePicker';
import { addDays, daysUntil, parseDate } from '../utils/readingDates';

function Example() {
  const [value, setValue] = useState('');
  return <GoalDatePicker value={value} onChange={setValue} />;
}
beforeEach(() => { jest.useFakeTimers(); jest.setSystemTime(new Date(2026, 10, 6, 12)); });
afterEach(() => { jest.useRealTimers(); });

test('quick deadlines select an actual date and display it in Portuguese', () => {
  render(<Example />);
  fireEvent.click(screen.getByRole('button', { name: '30 dias' }));
  expect(screen.getByRole('button', { name: /Quando você quer concluir.*06 de dezembro de 2026/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '30 dias' })).toHaveAttribute('aria-pressed', 'true');
});
test('calendar blocks past dates, supports month/year selection and selects leap day', () => {
  render(<Example />);
  fireEvent.click(screen.getByRole('button', { name: /Escolher uma data/ }));
  expect(screen.getByRole('button', { name: '05 de novembro de 2026' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Mês anterior' })).toBeDisabled();
  fireEvent.change(screen.getByRole('combobox', { name: 'Ano' }), { target: { value: '2028' } });
  fireEvent.change(screen.getByRole('combobox', { name: 'Mês' }), { target: { value: '1' } });
  fireEvent.click(screen.getByRole('button', { name: '29 de fevereiro de 2028' }));
  expect(screen.queryByRole('group', { name: 'Escolher data de conclusão' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Quando você quer concluir.*29 de fevereiro de 2028/ })).toHaveFocus();
});
test('Escape closes the calendar and restores focus', () => {
  render(<Example />);
  const trigger = screen.getByRole('button', { name: /Escolher uma data/ });
  fireEvent.click(trigger);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(trigger).toHaveAttribute('aria-expanded', 'false');
  expect(trigger).toHaveFocus();
});
test('date calculations handle year transitions, leap years and same-day deadlines', () => {
  expect(addDays(1, new Date(2026, 11, 31))).toBe('2027-01-01');
  expect(parseDate('2026-02-30')).toBeNull();
  expect(parseDate('2028-02-29')).not.toBeNull();
  expect(daysUntil('2026-11-06', new Date(2026, 10, 6))).toBe(0);
  expect(daysUntil('2027-01-01', new Date(2026, 11, 31))).toBe(1);
});
