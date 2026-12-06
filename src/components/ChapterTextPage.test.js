import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ChapterTextPage from './ChapterTextPage';
import { loadChapter, useBibleVersion } from '../lib/bible';
import { isChapterRead, markChapterAsRead } from '../lib/readingProgress';

jest.mock('../lib/bible');
jest.mock('../lib/fums', () => ({ trackScripture: jest.fn() }));
jest.mock('../lib/readingProgress');
// CRA's Jest resolver predates react-router/dom package exports.
// The core entry exports the same router components used by this test.
jest.mock('react-router-dom', () => {
  global.TextEncoder = require('util').TextEncoder;
  return jest.requireActual('react-router');
});
const mockRefresh = jest.fn();
const mockAuth = { session: { user: { id: 'reader' } }, refreshLastRead: mockRefresh };
jest.mock('../context/AuthContext', () => ({ useAuth: () => mockAuth }));

function show(path = '/leitura/Gênesis/1') {
  return render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/leitura/:book/:chapter" element={<ChapterTextPage />} /></Routes></MemoryRouter>);
}
beforeEach(() => {
  jest.clearAllMocks(); localStorage.clear();
  window.scrollTo = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
  useBibleVersion.mockImplementation(() => {
    const [id,setId] = require('react').useState('naa-fixture');
    const versions = [{ id:'naa-fixture', code:'NAA', name:'Nova Almeida Atualizada' },{ id:'arc-fixture', code:'ARC', name:'Almeida Revista e Corrigida' }];
    return { selectedId:id,versions,edition:versions.find(row=>row.id===id),loading:false,error:'',selectVersion:setId };
  });
  loadChapter.mockImplementation(async (version,book,chapter)=>({
    data:{ content:[{ name:'para',type:'tag',items:[{name:'verse',attrs:{number:'1'}},{type:'text',text:book==='João' ? `${version}: João ${chapter}` : `Texto do ${chapter===1?'primeiro':'segundo'} capítulo.`}] }] },
    meta:{ fumsToken:`${version}-${chapter}` },edition:{id:version,code:version==='naa-fixture'?'NAA':'ARC',copyright:'Créditos de teste'}
  }));
  isChapterRead.mockResolvedValue(false);
  markChapterAsRead.mockResolvedValue(true);
});
test('chapter selection navigates and renders the new chapter', async () => {
  show();
  expect(await screen.findByText('Texto do primeiro capítulo.')).toBeInTheDocument();
  fireEvent.change(screen.getByRole('combobox', { name: 'Ir para capítulo' }), { target: { value: '2' } });
  expect(await screen.findByText('Texto do segundo capítulo.')).toBeInTheDocument();
  expect(screen.queryByText('Texto do primeiro capítulo.')).not.toBeInTheDocument();
});
test('text size is adjustable and remembered', async () => {
  show();
  await screen.findByText('Texto do primeiro capítulo.');
  fireEvent.click(screen.getByRole('button', { name: 'Aumentar texto' }));
  expect(localStorage.getItem('reading-font-size')).toBe('22');
  expect(screen.getByRole('article')).toHaveStyle('--reader-font-size: 22px');
});
test('marking a chapter persists the reading and refreshes the last read', async () => {
  show();
  await screen.findByText('Texto do primeiro capítulo.');
  await waitFor(() => expect(screen.getByRole('button', { name: 'Marcar como lido' })).toBeEnabled());
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Marcar como lido' })); });
  expect(markChapterAsRead).toHaveBeenCalledWith('reader', 'Gênesis', 1);
  expect(screen.getByRole('button', { name: 'Capítulo lido' })).toHaveAttribute('aria-pressed', 'true');
  expect(mockRefresh).toHaveBeenCalledTimes(1);
});
test('invalid chapters show a recovery link without loading the Bible', async () => {
  show('/leitura/Gênesis/0');
  expect(await screen.findByRole('alert')).toHaveTextContent('Livro ou capítulo não encontrado.');
  expect(loadChapter).not.toHaveBeenCalled();
});

test('switching edition in John 3 keeps the passage and an already-read chapter', async () => {
  isChapterRead.mockResolvedValue(true);
  show('/leitura/João/3');
  expect(await screen.findByText('naa-fixture: João 3')).toBeInTheDocument();
  await waitFor(()=>expect(screen.getByRole('button',{name:'Capítulo lido'})).toHaveAttribute('aria-pressed','true'));
  fireEvent.click(screen.getByRole('combobox',{name:'Versão da Bíblia'}));
  fireEvent.click(screen.getByRole('option',{name:/ARC/}));
  expect(await screen.findByText('arc-fixture: João 3')).toBeInTheDocument();
  expect(screen.getByRole('heading',{name:'João 3'})).toBeInTheDocument();
  expect(screen.getByRole('button',{name:'Capítulo lido'})).toHaveAttribute('aria-pressed','true');
  expect(markChapterAsRead).not.toHaveBeenCalled();
});
