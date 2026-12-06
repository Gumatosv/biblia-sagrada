import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import DailyVerseCard, { extractVerse } from './DailyVerseCard';
import { loadChapter, useBibleVersion } from '../lib/bible';
import { trackScripture } from '../lib/fums';
jest.mock('react-router-dom', () => { global.TextEncoder = require('util').TextEncoder; return jest.requireActual('react-router'); });
jest.mock('../lib/bible', () => ({ loadChapter: jest.fn(), useBibleVersion: jest.fn() }));
jest.mock('../lib/fums', () => ({ trackScripture: jest.fn() }));
const content = [{ name: 'para', items: [
  { name: 'verse', attrs: { number: '15' } }, { type: 'text', text: 'Outro verso.' },
  { name: 'verse', attrs: { number: '16' } }, { type: 'text', text: 'Texto ' },
  { name: 'char', items: [{ type: 'text', text: 'do dia.' }] },
  { name: 'note', items: [{ type: 'text', text: 'Nota omitida.' }] },
  { name: 'verse', attrs: { number: '17' } }, { type: 'text', text: 'Verso seguinte.' },
] }];
beforeEach(() => {
  jest.clearAllMocks();
  useBibleVersion.mockReturnValue({ selectedId: 'naa', edition: { code: 'NAA' }, loading: false, error: '' });
});
test('extracts only the requested verse, retaining nested text and excluding notes', () => {
  expect(extractVerse(content, 16)).toBe('Texto do dia.');
  expect(extractVerse(content, 90)).toBe('');
  expect(extractVerse([{ name:'para',items:[{name:'verse',attrs:{number:'16-18'}},{type:'text',text:'Versos unidos.'}]}], 17)).toBe('Versos unidos.');
});
test('shows the API verse with edition credits and tracks its display', async () => {
  loadChapter.mockResolvedValue({ data: { content }, edition: { id: 'naa', code: 'NAA', name: 'Edição teste', copyright: 'Crédito teste' }, meta: { fumsToken: 'day-token' } });
  render(<MemoryRouter><DailyVerseCard verse={{ book: 'João', chapter: 3, verse: 16 }} /></MemoryRouter>);
  expect(await screen.findByText('Texto do dia.')).toBeInTheDocument();
  expect(screen.queryByText('Outro verso.')).not.toBeInTheDocument();
  expect(screen.getByText('Crédito teste')).toBeInTheDocument();
  expect(trackScripture).toHaveBeenCalledWith('day-token');
  expect(screen.getByRole('link', { name: /Ler João/ })).toHaveAttribute('href', '/leitura/Jo%C3%A3o/3?v=16');
});
test('shows a clear failure instead of a fabricated verse', async () => {
  loadChapter.mockRejectedValue(new Error('Serviço indisponível.'));
  render(<MemoryRouter><DailyVerseCard verse={{ book: 'João', chapter: 3, verse: 16 }} /></MemoryRouter>);
  await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Serviço indisponível.'));
  expect(screen.getByRole('button', { name: 'Tentar novamente' })).toBeInTheDocument();
  expect(trackScripture).not.toHaveBeenCalled();
});
