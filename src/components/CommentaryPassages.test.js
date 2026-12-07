import { fireEvent, render, screen, within } from '@testing-library/react';
import ScriptureContent from './ScriptureContent';
import { commentaryForVerse, commentaryTitle } from '../lib/commentaries';
import document from '../../public/commentaries/mhc/pt-BR/JHN/1.json';
import { commentarySections } from '../lib/commentarySections';
import { trackScripture } from '../lib/fums';
jest.mock('../lib/fums', () => ({ trackScripture: jest.fn() }));
const content = [{ name: 'para', attrs: { style: 'p' }, items: [
  { name: 'verse', attrs: { number: '1' } }, { type: 'text', text: 'Texto fictício do versículo um. ' },
  { name: 'verse', attrs: { number: '5' } }, { name: 'char', attrs: { style: 'it' }, items: [{ type: 'text', text: 'Texto fictício do versículo cinco. ' }] },
  { name: 'verse', attrs: { number: '6' } }, { type: 'text', text: 'Texto fictício do versículo seis.' },
] }];
function show() {
  return render(<ScriptureContent book="João" label="João 1" fontSize={20} commentary={document}
    response={{ data: { content }, meta: { fumsToken: 'fixture' }, edition: { id: 'naa', code: 'NAA', copyright: 'Crédito de teste' } }} />);
}
test('actual imported ranges map John 1:1 and 1:5 to 1-5, and 1:6 to 6-14', () => {
  const first = commentaryForVerse(document.entries, 1);
  expect(commentaryForVerse(document.entries, 5)).toBe(first);
  expect(commentaryTitle(first, 'João')).toBe('João 1:1–5');
  expect(commentaryTitle(commentaryForVerse(document.entries, 6), 'João')).toBe('João 1:6–14');
});
test('verse divisions preserve all original paragraphs in order and require the exact source hash', () => {
  for (const entry of document.entries) {
    const sections = commentarySections(entry);
    expect(sections.flatMap(section => section.blocks)).toEqual(entry.blocks);
  }
  const entry = commentaryForVerse(document.entries, 1);
  expect(commentarySections(entry).map(section => section.start)).toEqual([null, 1, 2, 3, 4, 5]);
  expect(commentarySections({ ...entry, sourceSha256: 'different-source' })).toHaveLength(1);
});
test('the panel visibly separates verses and highlights the selected verse inside the shared commentary', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Ver comentário do versículo 5' }));
  expect(screen.getByRole('heading', { name: 'VERSÍCULO 1' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'VERSÍCULO 5' })).toBeInTheDocument();
  expect(screen.getByRole('region', { name: 'João 1:5' })).toHaveAttribute('data-commentary-selected', 'true');
  fireEvent.click(screen.getByRole('button', { name: 'Ver comentário do versículo 6' }));
  expect(screen.getByRole('region', { name: 'João 1:6' })).toHaveAttribute('data-commentary-selected', 'true');
  expect(screen.getByRole('heading', { name: 'VERSÍCULO 14' })).toBeInTheDocument();
});
test('clicking the three verse numbers opens the correct collapsed passage, never a previous block', () => {
  show();
  expect(screen.queryByRole('heading', { level: 2 })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ver comentário do versículo 1' }));
  expect(screen.getByRole('heading', { name: 'João 1:1–5' })).toBeInTheDocument();
  expect(screen.getByText(/Tradução automática local/)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Ver comentário do versículo 5' }));
  expect(screen.getAllByRole('heading', { name: 'João 1:1–5' })).toHaveLength(1);
  fireEvent.click(screen.getByRole('button', { name: 'Ver comentário do versículo 6' }));
  expect(screen.getByRole('heading', { name: 'João 1:6–14' })).toBeInTheDocument();
  expect(screen.queryByRole('heading', { name: 'João 1:1–5' })).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Fechar comentário' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
});
test('chapter introduction opens independently with its arrow and source attribution', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: /Ler comentário.*Introdução ao capítulo/ }));
  expect(screen.getByRole('heading', { name: 'João 1 · Introdução ao capítulo' })).toBeInTheDocument();
  fireEvent.click(screen.getByText('Sobre a tradução e a fonte'));
  expect(screen.getByRole('link', { name: 'Fonte: CrossWire' })).toHaveAttribute('href', document.provenance.source);
});
test('separates the commented range, explanation, quotation and source details', () => {
  show();
  fireEvent.click(screen.getByRole('button', { name: 'Ver comentário do versículo 1' }));
  expect(screen.getByText('Uma explicação conjunta para os versículos 1 a 5.')).toBeInTheDocument();
  const quotedPassage = screen.getByText('Passagem citada na obra').closest('details');
  expect(quotedPassage).not.toHaveAttribute('open');
  expect(screen.getByRole('heading', { name: 'A divindade de Cristo.' })).toBeVisible();
  expect(screen.getByText('Sobre a tradução e a fonte').closest('details')).not.toHaveAttribute('open');
});
test('keeps the original paragraph continuous without a comment row per verse', () => {
  const { container } = show();
  const paragraph = container.querySelector('.commented-scripture>.p');
  expect(paragraph.querySelectorAll('[data-number]')).toHaveLength(3);
  expect(container.querySelectorAll('.commented-scripture>.p')).toHaveLength(1);
  expect(container.querySelectorAll('.commentary-toggle')).toHaveLength(1);
  expect(paragraph.textContent).toContain('Texto ficticio'.replace('ficticio', 'fict\u00edcio'));
});
test('Escape closes the panel and restores focus to the verse number', () => {
  show();
  const trigger = screen.getByRole('button', { name: 'Ver coment\u00e1rio do vers\u00edculo 1' });
  fireEvent.click(trigger);
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Fechar coment\u00e1rio' })).toHaveFocus();
  fireEvent.keyDown(window.document, { key: 'Escape' });
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(trigger).toHaveFocus();
});
test('mobile sheet locks background scrolling, contains keyboard focus and closes from the backdrop', () => {
  const originalMatchMedia = window.matchMedia;
  const originalScrollTo = window.scrollTo;
  const previousPosition = window.document.body.style.position;
  window.matchMedia = jest.fn(() => ({ matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() }));
  window.scrollTo = jest.fn();
  const view = show();
  try {
    const trigger = screen.getByRole('button', { name: 'Ver comentário do versículo 1' });
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toHaveAttribute('aria-modal', 'true');
    expect(window.document.body.style.position).toBe('fixed');
    const close = screen.getByRole('button', { name: 'Fechar comentário' });
    fireEvent.keyDown(close, { key: 'Tab', shiftKey: true });
    expect(screen.getByText('Sobre a tradução e a fonte')).toHaveFocus();
    fireEvent.keyDown(window.document, { key: 'Tab' });
    expect(close).toHaveFocus();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar painel de comentário' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.document.body.style.position).toBe(previousPosition);
    expect(trigger).toHaveFocus();
    expect(window.scrollTo).toHaveBeenCalled();
  } finally {
    view.unmount();
    window.matchMedia = originalMatchMedia;
    window.scrollTo = originalScrollTo;
  }
});
test('mobile study view keeps the whole chapter visible and changes commentary while reading', () => {
  const originalMatchMedia = window.matchMedia;
  const originalScrollTo = window.scrollTo;
  window.matchMedia = jest.fn(() => ({ matches: true, addEventListener: jest.fn(), removeEventListener: jest.fn() }));
  window.scrollTo = jest.fn();
  const view = show();
  try {
    const viewsBeforeOpen = trackScripture.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Ver comentário do versículo 1' }));
    const dialog = within(screen.getByRole('dialog'));
    expect(trackScripture).toHaveBeenCalledTimes(viewsBeforeOpen + 1);
    const bible = within(dialog.getByRole('region', { name: 'Bíblia para leitura simultânea' }));
    expect(bible.getByText('Texto fictício do versículo seis.')).toBeVisible();
    fireEvent.click(bible.getByRole('button', { name: 'Ver comentário do versículo 5' }));
    expect(trackScripture).toHaveBeenCalledTimes(viewsBeforeOpen + 1);
    expect(dialog.getByText('Você selecionou João 1:5.')).toBeVisible();
    expect(dialog.getByRole('heading', { name: 'João 1:1–5' })).toBeVisible();
    fireEvent.click(bible.getByRole('button', { name: 'Próximo versículo' }));
    expect(dialog.getByRole('heading', { name: 'João 1:6–14' })).toBeVisible();
    expect(bible.getByRole('button', { name: 'Ver comentário do versículo 6' })).toHaveAttribute('aria-pressed', 'true');
  } finally { view.unmount(); window.matchMedia = originalMatchMedia; window.scrollTo = originalScrollTo; }
});
test('mobile divider supports dragging, cancelling, keyboard resizing and full-screen restoration', () => {
  const previousMedia = window.matchMedia, previousScroll = window.scrollTo, previousPointer = window.PointerEvent;
  const previousSize = localStorage.getItem('commentary-bible-share');
  localStorage.removeItem('commentary-bible-share');
  window.matchMedia = jest.fn(() => ({ matches:true, addEventListener:jest.fn(), removeEventListener:jest.fn() }));
  window.scrollTo = jest.fn(); window.PointerEvent = MouseEvent;
  const view = show();
  try {
    fireEvent.click(screen.getByRole('button', { name:'Ver comentário do versículo 1' }));
    const dialog = screen.getByRole('dialog');
    const separator = within(dialog).getByRole('separator', { name:'Ajustar espaço do comentário' });
    jest.spyOn(dialog,'getBoundingClientRect').mockReturnValue({ height:800 });
    fireEvent.pointerDown(separator,{clientY:500,button:0});
    fireEvent.pointerMove(separator,{clientY:340});
    fireEvent.pointerUp(separator,{clientY:340});
    expect(separator).toHaveAttribute('aria-valuenow','80');
    expect(localStorage.getItem('commentary-bible-share')).toBe('20');
    fireEvent.pointerDown(separator,{clientY:340,button:0});
    fireEvent.pointerMove(separator,{clientY:9000});
    expect(separator).toHaveAttribute('aria-valuenow','35');
    fireEvent.pointerCancel(separator);
    expect(separator).toHaveAttribute('aria-valuenow','80');
    fireEvent.keyDown(separator,{key:'ArrowDown'});
    expect(separator).toHaveAttribute('aria-valuenow','75');
    const body=dialog.querySelector('.commentary-body'); body.scrollTop=160;
    const bible=within(dialog).getByRole('region',{name:'Bíblia para leitura simultânea'});
    fireEvent.click(within(dialog).getByRole('button',{name:'Comentário em tela inteira'}));
    expect(bible).not.toBeVisible();
    expect(separator).toHaveAttribute('aria-valuenow','100');
    expect(body.scrollTop).toBe(160);
    fireEvent.click(within(dialog).getByRole('button',{name:'Voltar à leitura dividida'}));
    expect(bible).toBeVisible();
    expect(separator).toHaveAttribute('aria-valuenow','75');
    expect(body.scrollTop).toBe(160);
    fireEvent.keyDown(separator,{key:'Home'});
    expect(bible).not.toBeVisible();
    fireEvent.keyDown(separator,{key:'End'});
    expect(separator).toHaveAttribute('aria-valuenow','35');
  } finally {
    view.unmount(); window.matchMedia=previousMedia; window.scrollTo=previousScroll; window.PointerEvent=previousPointer;
    previousSize === null ? localStorage.removeItem('commentary-bible-share') : localStorage.setItem('commentary-bible-share',previousSize);
  }
});
