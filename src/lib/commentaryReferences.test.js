import { chapterVerses, paragraphReferences, referenceLabel } from './commentaryReferences';
test('shows explicit verse references with Portuguese book names and complete chapter numbers', () => {
  expect(referenceLabel('John.2.3')).toBe('João 2:3');
  expect(referenceLabel('John.2.3-John.2.5')).toBe('João 2:3–5');
  expect(referenceLabel('John.7')).toBeNull();
  const block = { runs: [{ text:'v. 3', reference:'John.2.3' }, { text:'v. 3', reference:'John.2.3' }, { text:'Rom', reference:'Rom.1.1' }] };
  expect(paragraphReferences(block, 'João', 2)).toEqual(['João 2:3']);
});
test('chapter navigation uses the verse milestones, including bridged verse numbers', () => {
  expect(chapterVerses([{ name:'para', items:[{name:'verse',attrs:{number:'3-4'}},{name:'verse',attrs:{number:'5'}}]}])).toEqual([3,5]);
});
