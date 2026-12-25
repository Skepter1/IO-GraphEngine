import type { DiagramExample } from "../types/diagram";

export const DIAGRAM_EXAMPLES: DiagramExample[] = [
  {
    id: 1,
    name: "Schemat decyzyjny",
    code: `# Prosty schemat z rozgałęzieniem
A [label="Start", shape=circle]
B [label="Warunek?", shape=diamond]
C [label="Akceptuj", shape=rect]
D [label="Odrzuć", shape=rect]

A -> B [label="dane"]
B -> C [label="tak"]
B -> D [label="nie"]`,
  },
  {
    id: 2,
    name: "Przepływ liniowy (API)",
    code: `# Liniowy przepływ żądania HTTP
client [label="Klient", shape=circle]
api [label="API Gateway", shape=rect]
service [label="Serwis logiki", shape=rect]
db [label="Baza danych", shape=rect]

client -> api [label="POST /login"]
api -> service [label="walidacja"]
service -> db [label="zapytanie SQL"]`,
  },
  {
    id: 3,
    name: "Graf z cyklem (pętla)",
    tag: "Cykl",
    code: `# Przepływ z pętlą ponawiania próby
init [label="Start zadania", shape=circle]
fetch [label="Pobierz dane", shape=rect]
valid [label="Poprawne?", shape=diamond]
done [label="Zakończ", shape=circle]

init -> fetch
fetch -> valid
valid -> fetch [label="ponów"]
valid -> done [label="tak"]`,
  },
  {
    id: 4,
    name: "Realizacja zamówienia",
    code: `# Rozbudowany proces łączący różne kształty
order [label="Nowe zamówienie", shape=circle]
stock [label="Towar dostępny?", shape=diamond]
payment [label="Płatność online", shape=rect]
paid [label="Opłacono?", shape=diamond]
ship [label="Wysyłka paczki", shape=rect]
cancel [label="Anulowano", shape=circle]

order -> stock
stock -> payment [label="tak"]
stock -> cancel [label="brak towaru"]
payment -> paid
paid -> ship [label="sukces"]
paid -> cancel [label="błąd płatności"]`,
  },
  {
    id: 5,
    name: "Podział na grupy (subgraphs)",
    tag: "Grupy",
    code: `# Podział schematu na grupy (subgraphs)
start [shape=circle, label="Start"]
validate [shape=rect, label="Walidacja danych"]
decision [shape=diamond, label="Poprawne?"]
save [shape=rect, label="Zapis do bazy"]
notify [shape=rect, label="Wysłanie powiadomienia"]
err [shape=rect, label="Błąd wejścia"]

start -> validate
validate -> decision
decision -> save [label="tak"]
save -> notify
decision -> err [label="nie"]

group input_flow [label="Wejście i kontrola"] {
  start
  validate
  decision
}

group output_flow [label="Finalizacja"] {
  save
  notify
}`,
  },
  {
    id: 6,
    name: "Znaki specjalne i komentarze",
    tag: "Składnia",
    code: `# Test przecinków, "#" i \\" w etykietach
step1 [shape=rect, label="Krok 1, etap \\"alfa\\""] # komentarz w linii
step2 [shape=rect, label="Status #200, OK"]
step3 [shape=circle, label="Koniec"]

step1 -> step2 [label="przejdź dalej, #1"] # opis krawędzi
step2 -> step3`,
  },
  {
    id: 7,
    name: "Test ostrzeżeń (nieznane atrybuty)",
    tag: "Test W001",
    tone: "warning",
    code: `# Nieznane atrybuty wywołują ostrzeżenie W001
a [shape=rect, label="Węzeł A", color=red]
b [shape=circle, label="Węzeł B"]
a -> b [label="test", weight=2]

group g1 [label="Grupa", theme=dark] {
  a
  b
}`,
  },
];