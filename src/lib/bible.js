let biblePromise;

// Reuse the same download while navigating between chapters.
export function loadBible() {
  if (!biblePromise) {
    biblePromise = fetch('/bible-nvi.json').then(response => {
      if (!response.ok) throw new Error('Não foi possível carregar o texto bíblico.');
      return response.json();
    }).catch(error => { biblePromise = null; throw error; });
  }
  return biblePromise;
}
