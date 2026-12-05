import { Link, useSearchParams } from "react-router-dom";
import { ArrowLeft, ChevronDown, Search, X } from "lucide-react";
import { oldTestament, newTestament, chapterCounts } from "../data/books";
import "./BooksPage.css";

const TESTAMENTS = [
  { id: "antigo", title: "Antigo Testamento", categories: oldTestament },
  { id: "novo", title: "Novo Testamento", categories: newTestament },
];
const FILTERS = [
  { id: "todos", label: "Todos", count: 66 },
  { id: "antigo", label: "Antigo", count: 39 },
  { id: "novo", label: "Novo", count: 27 },
];
const normalize = value => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();

export default function BooksPage() {
  const [params, setParams] = useSearchParams();
  const query = params.get("livro") || "";
  const filter = FILTERS.some(item => item.id === params.get("testamento")) ? params.get("testamento") : "todos";
  const sections = TESTAMENTS.filter(item => filter === "todos" || item.id === filter)
    .map(item => ({ ...item, groups: Object.entries(item.categories)
      .map(([title, books]) => ({ title, books: books.filter(book => normalize(book).includes(normalize(query))) }))
      .filter(group => group.books.length) }))
    .filter(item => item.groups.length);
  const resultCount = sections.reduce((total, section) => total + section.groups.reduce((sum, group) => sum + group.books.length, 0), 0);

  function update(key, value) {
    const next = new URLSearchParams(params);
    if (value && !(key === "testamento" && value === "todos")) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  }

  return (
    <main className="books-page">
      <div className="books-shell">
        <Link to="/" className="books-back"><ArrowLeft size={15} /> Início</Link>
        <header className="books-heading">
          <p className="books-eyebrow">BÍBLIA SAGRADA · NVI</p>
          <h1>Explore a Bíblia</h1>
          <p>Escolha um livro. Encontre um momento para a Palavra.</p>
        </header>

        <div className="books-controls">
          <div className="books-filters" role="group" aria-label="Filtrar por testamento">
            {FILTERS.map(item => (
              <button key={item.id} type="button" aria-pressed={filter === item.id}
                onClick={() => update("testamento", item.id)}>
                {item.label}<span>{item.count}</span>
              </button>
            ))}
          </div>
          <div className="books-search" role="search" aria-label="Busca de livros">
            <Search size={17} strokeWidth={1.6} aria-hidden="true" />
            <label className="sr-only" htmlFor="book-search">Buscar livro pelo nome</label>
            <input id="book-search" type="text" role="searchbox" autoComplete="off" maxLength={80}
              placeholder="Buscar um livro…" value={query} onChange={event => update("livro", event.target.value)} />
            {query && <button type="button" aria-label="Limpar busca" onClick={() => {
              update("livro", "");
              document.getElementById("book-search")?.focus();
            }}><X size={16} /></button>}
          </div>
        </div>

        <p className="books-result-count" role="status" aria-live="polite" aria-atomic="true">
          {resultCount} {resultCount === 1 ? "livro disponível" : "livros disponíveis"}
        </p>
        {sections.map(section => (
          <section key={section.id} className="books-section" aria-labelledby={`books-${section.id}`}>
            <h2 id={`books-${section.id}`}>{section.title}</h2>
            <div className="books-groups">
              {section.groups.map(group => (
                <details className="books-group" key={`${group.title}-${Boolean(normalize(query))}`} open={normalize(query) ? true : undefined}>
                  <summary>
                    <span>{group.title}</span>
                    <span className="books-group-count">{group.books.length} {group.books.length === 1 ? "livro" : "livros"}</span>
                    <ChevronDown size={17} strokeWidth={1.5} aria-hidden="true" />
                  </summary>
                  <ul className="books-list">
                    {group.books.map(book => (
                      <li key={book}>
                        <Link to={`/leitura/${encodeURIComponent(book)}`} className="books-item"
                          aria-label={`${book}, ${chapterCounts[book]} ${chapterCounts[book] === 1 ? "capítulo" : "capítulos"}`}>
                          <span className="books-name">{book}</span>
                          <span className="books-chapters">{chapterCounts[book]} {chapterCounts[book] === 1 ? "capítulo" : "capítulos"}</span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </details>
              ))}
            </div>
          </section>
        ))}
        {!resultCount && (
          <div className="books-empty">
            <h2>Nenhum livro encontrado</h2>
            <p>Tente outro nome{filter !== "todos" ? " ou busque nos dois testamentos" : ""}.</p>
            <button type="button" onClick={() => setParams({}, { replace: true })}>Mostrar todos os livros</button>
          </div>
        )}
        <footer className="books-footer">No seu tempo, um capítulo de cada vez.</footer>
      </div>
    </main>
  );
}
