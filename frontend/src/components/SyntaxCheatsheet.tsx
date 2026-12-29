interface CheatsheetItem {
  title: string;
  description: string;
  code: string;
}

const CHEATSHEET_ITEMS: CheatsheetItem[] = [
  {
    title: "Węzły i kształty",
    description:
      "Dozwolone kształty to rect (domyślny), circle i diamond. Dozwolone atrybuty węzła: shape, label. Każdy ID węzła można zadeklarować tylko raz (litery ASCII, cyfry i _).",
    code: `start [shape=circle, label="Start"]
step [shape=rect, label="Przetwarzanie"]
check [shape=diamond, label="Warunek?"]`,
  },
  {
    title: "Krawędzie (połączenia)",
    description:
      "Połączenie zapisuj jako źródło -> cel z opcjonalnym atrybutem label. Jeśli węzeł nie był wcześniej zadeklarowany, parser utworzy go automatycznie.",
    code: `start -> step
step -> check [label="dane"]`,
  },
  {
    title: "Grupy (subgraphs)",
    description:
      "Wewnątrz bloku group umieszczaj wyłącznie same ID węzłów (po jednym w linii, bez duplikatów i bez krawędzi). Dozwolony atrybut nagłówka: label.",
    code: `group flow [label="Etap 1"] {
  start
  step
}`,
  },
  {
    title: "Komentarze i znaki specjalne",
    description:
      'Komentarze zaczynają się od # poza cudzysłowami. Przecinki i # wewnątrz "..." są częścią etykiety, a cudzysłów w środku zapisuj jako \\".',
    code: `# Komentarz w osobnej linii
A [label="Krok 1, #2 \\"OK\\""] # komentarz w linii`,
  },
];

export default function SyntaxCheatsheet() {
  return (
    <section className="cheatsheetSection">
      <div className="cheatsheetHeader">
        <h2 className="cheatsheetHeading">Ściągawka składni DSL</h2>
        <p className="cheatsheetSubheading">
          Skrótowy opis reguł obsługiwanych obecnie przez parser. Interaktywne
          wstawianie fragmentów i skrót Ctrl/Cmd + Enter pojawią się w kolejnym
          zadaniu.
        </p>
      </div>

      <div className="cheatsheetGrid">
        {CHEATSHEET_ITEMS.map((item) => (
          <article key={item.title} className="cheatsheetCard">
            <h3 className="cheatsheetCardTitle">{item.title}</h3>
            <p className="cheatsheetCardDesc">{item.description}</p>
            <pre className="cheatsheetCode">
              <code>{item.code}</code>
            </pre>
          </article>
        ))}
      </div>
    </section>
  );
}