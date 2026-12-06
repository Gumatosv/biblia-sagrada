import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import SearchResultsPage from './SearchResultsPage';
import { searchBible, useBibleVersion } from '../lib/bible';
import { trackScripture } from '../lib/fums';
jest.mock('react-router-dom', () => { global.TextEncoder = require('util').TextEncoder; return jest.requireActual('react-router'); });
jest.mock('../lib/bible', () => ({ searchBible:jest.fn(),useBibleVersion:jest.fn(),bookNamesById:{JHN:'João'} }));
jest.mock('../lib/fums',()=>({trackScripture:jest.fn()}));
jest.mock('../context/ThemeContext',()=>({useTheme:()=>({theme:'dark'})}));
const response = { data:{total:1,verses:[{id:'JHN.3.16',bookId:'JHN',chapterId:'JHN.3',reference:'João 3:16',text:'Esperança — texto fictício de teste.'}]},meta:{fumsToken:'fums-search'},edition:{id:'naa-fixture',code:'NAA',name:'NAA teste',copyright:'Créditos de teste'} };
beforeEach(()=>{
  jest.clearAllMocks();
  useBibleVersion.mockReturnValue({selectedId:'naa-fixture',versions:[response.edition],loading:false,error:'',selectVersion:jest.fn()});
  searchBible.mockResolvedValue(response);
});
function show(path='/pesquisa'){
  render(<MemoryRouter initialEntries={[path]}><Routes><Route path="/pesquisa" element={<SearchResultsPage/>}/><Route path="/leitura/:book/:chapter" element={<p>Passagem aberta</p>}/></Routes></MemoryRouter>);
}
test('typing does not search; confirming esperança uses the selected edition and shows attribution',async()=>{
  show();
  fireEvent.change(screen.getByRole('textbox',{name:'Termo da pesquisa'}),{target:{value:'esperança'}});
  expect(searchBible).not.toHaveBeenCalled();
  await act(async()=>fireEvent.click(screen.getByRole('button',{name:'Buscar'})));
  expect(searchBible).toHaveBeenCalledWith('naa-fixture','esperança',0,expect.any(Object));
  expect(await screen.findByText(response.data.verses[0].text)).toBeInTheDocument();
  expect(screen.getByText('Créditos de teste')).toBeInTheDocument();
  expect(trackScripture).toHaveBeenCalledWith('fums-search');
  fireEvent.click(screen.getByRole('button',{name:/João 3:16/}));
  expect(screen.getByText('Passagem aberta')).toBeInTheDocument();
});
test('rate limits remain visible instead of silently showing zero results or NVI',async()=>{
  searchBible.mockRejectedValue(new Error('Limite de consultas atingido.'));
  show('/pesquisa?q=esperança');
  expect(await screen.findByRole('alert')).toHaveTextContent('Limite de consultas');
  expect(screen.queryByText(/Nenhum versículo/)).not.toBeInTheDocument();
});
