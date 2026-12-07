import books from '../data/osisBooks.json';

export function referenceLabel(value) {
  const match = /^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)(?:-([1-3]?[A-Za-z]+)\.(\d+)\.(\d+))?$/.exec(value);
  if (!match || !books[match[1]]) return null;
  const [, book, chapter, verse, endBook, endChapter, endVerse] = match;
  const start = `${books[book].name} ${chapter}:${verse}`;
  if (!endBook) return start;
  if (endBook === book && endChapter === chapter) return `${start}–${endVerse}`;
  return `${start}–${books[endBook]?.name || endBook} ${endChapter}:${endVerse}`;
}

// Explicit citations are not treated as a new verse-specific commentary.
export function paragraphReferences(block, book, chapter) {
  const osis = Object.keys(books).find(key => books[key].name === book);
  return [...new Set(block.runs.flatMap(run => (run.reference || '').split(/\s+/)).filter(value => value.startsWith(`${osis}.${chapter}.`)))]
    .map(referenceLabel).filter(Boolean);
}

export function chapterVerses(content) {
  const numbers = [];
  function visit(items) {
    for (const node of items || []) {
      if (node.name === 'verse') {
        const number = Number(String(node.attrs?.number).split('-')[0]);
        if (Number.isInteger(number) && number > 0 && !numbers.includes(number)) numbers.push(number);
      }
      if (node.name !== 'note') visit(node.items);
    }
  }
  visit(content);
  return numbers;
}
