import mapping from '../data/mhcVerseSections.json';

// Editorial navigation over the original paragraph IDs, not new commentaries.
// Only apply to the exact imported source; never infer a topic from cross-references.
export function commentarySections(entry) {
  const map = mapping[entry.id];
  if (!map || map.sourceSha256 !== entry.sourceSha256) return [{ id: 'general', start: null, end: null, blocks: entry.blocks }];
  const starts = new Map(map.starts.map(section => [section.block, section]));
  const sections = [{ id: 'general', start: null, end: null, blocks: [] }];
  for (const block of entry.blocks) {
    const start = starts.get(block.id);
    if (start) sections.push({ id: block.id, start: start.start, end: start.end, blocks: [] });
    sections[sections.length - 1].blocks.push(block);
  }
  return sections.filter(section => section.blocks.length);
}
