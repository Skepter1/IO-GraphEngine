import type { DiagramExample } from "../types/diagram"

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
]