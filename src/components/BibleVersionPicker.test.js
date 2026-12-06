import { fireEvent, render, screen } from '@testing-library/react';
import BibleVersionPicker from './BibleVersionPicker';

const versions=[{id:'naa',code:'NAA',name:'Nova Almeida Atualizada'},{id:'arc',code:'ARC',name:'Almeida Revista e Corrigida'},{id:'ntlh',code:'NTLH',name:'Nova Tradução na Linguagem de Hoje'}];
const selection=()=>({versions,selectedId:'naa',loading:false,error:'',selectVersion:jest.fn()});

test('the keyboard can select another edition and returns focus to the compact trigger',()=>{
  const state=selection(); render(<BibleVersionPicker selection={state}/>);
  const trigger=screen.getByRole('combobox',{name:'Versão da Bíblia'});
  trigger.focus(); fireEvent.keyDown(trigger,{key:'ArrowDown'});
  expect(screen.getByRole('listbox')).toBeInTheDocument();
  fireEvent.keyDown(trigger,{key:'ArrowDown'}); fireEvent.keyDown(trigger,{key:'Enter'});
  expect(state.selectVersion).toHaveBeenCalledWith('arc');
  expect(trigger).toHaveFocus(); expect(trigger).toHaveAttribute('aria-expanded','false');
});

test('escape and outside clicks close the list without changing the edition',()=>{
  const state=selection(); render(<BibleVersionPicker selection={state}/>);
  const trigger=screen.getByRole('combobox');
  fireEvent.click(trigger); fireEvent.keyDown(trigger,{key:'Escape'});
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  fireEvent.click(trigger); fireEvent.pointerDown(document.body);
  expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
  expect(state.selectVersion).not.toHaveBeenCalled();
});
