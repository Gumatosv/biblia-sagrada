import { render, screen } from '@testing-library/react';
import ScriptureContent from './ScriptureContent';
import { trackScripture } from '../lib/fums';
jest.mock('../lib/fums',()=>({trackScripture:jest.fn()}));
test('structured Scripture is rendered as text and preserves bridged verse labels',()=>{
  Element.prototype.scrollIntoView=jest.fn();
  const response={data:{content:[{name:'para',items:[{name:'verse',attrs:{number:'16-18'}},{type:'text',text:'<img src=x onerror=alert(1)> Texto fictício.'}]}]},meta:{fumsToken:'view-token'},edition:{code:'ARC',name:'ARC teste',copyright:'&copy; Editora de teste'}};
  const {container}=render(<ScriptureContent response={response} targetVerse={17} fontSize={20} label="João 3"/>);
  expect(screen.getByText('16-18')).toHaveClass('reader-verse-highlight');
  expect(container.querySelector('img')).toBeNull();
  expect(screen.getByText('© Editora de teste')).toBeInTheDocument();
  expect(trackScripture).toHaveBeenCalledWith('view-token');
});
