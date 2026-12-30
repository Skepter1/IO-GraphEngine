# Walidacja semantyczna języka DSL (`[IO GraphEngine]`)

## 1. Zakres

Parser sprawdza poprawność składniową kodu DSL: komentarze, atrybuty, kształty, duplikaty deklaracji i ostrzeżenie `W001` dla nieznanych atrybutów. Walidator sprawdza poprawność semantyczną gotowego grafu: relacje między węzłami, limity oraz niespójności, których parser nie wykrywa.

Walidator nie powtarza walidacji kształtów ani składni atrybutów.

## 2. Poziomy zgłoszeń

| Poziom | Znaczenie | Odpowiedź API |
|---|---|---|
| `error` | graf jest niepoprawny i nie powinien być renderowany | `422`, brak renderowania |
| `warning` | graf można renderować, ale warto pokazać ostrzeżenie | `200` + lista `warnings` |

Kody błędów są nazwami reguł, np. `SELF_LOOP`. Komunikat zawsze pozostaje opisowy, a kod ułatwia testy i obsługę odpowiedzi w API.

## 3. Reguły podstawowe (MVP)

| Kod | Opis | Przykład | Poziom |
|---|---|---|---|
| `SELF_LOOP` | Węzeł wskazuje sam na siebie | `A -> A` | `warning` |
| `CYCLE` | Graf zawiera cykl | `A -> B -> A` | `warning` |
| `NODE_LIMIT` | Przekroczono limit liczby węzłów | powyżej 500 węzłów | `error` |
| `LABEL_TOO_LONG` | Przekroczono limit długości etykiety | etykieta powyżej 200 znaków | `warning` |
| `EMPTY_GRAPH` | Graf nie zawiera żadnych elementów | pusty kod wejściowy | `warning` |

## 4. Reguły subgraphów

| Kod | Opis | Poziom |
|---|---|---|
| `SUBGRAPH_UNKNOWN_NODE` | Grupa wskazuje węzeł, którego nie ma w grafie (z opcjonalną sugestią najbliższego ID) | `error` |
| `SUBGRAPH_CONFLICT` | Węzeł należy do dwóch grup | `error` |
| `SUBGRAPH_EMPTY` | Grupa nie zawiera żadnych węzłów | `warning` |

Grupy są wyłączne — jeden węzeł może należeć maksymalnie do jednej grupy.

Dla `SUBGRAPH_UNKNOWN_NODE` walidator dopisuje sugestię `Czy chodziło o '...'?`, jeśli w grafie istnieje węzeł o ID w odległości Levenshteina co najwyżej 2 (np. `startt` → `start`).

## 5. Reguły odłożone

| Kod | Opis | Powód odłożenia |
|---|---|---|
| `IMPLICIT_NODE` | Krawędź wskazuje węzeł utworzony automatycznie | parser nie śledzi jawnych deklaracji |

Duplikaty nie są regułami walidatora:

- druga jawna deklaracja węzła → błąd parsera `E005`,
- identyczna krawędź `(source, target, label)` → `Graph.add_edge()` deduplikuje ją bez błędu i ostrzeżenia.

Poza zakresem pozostają również reguły dotyczące stylów, typów krawędzi i unikalności etykiet.

## 6. Przykłady

| Wejście | Wynik |
|---|---|
| `A -> B` | `valid: true`, brak ostrzeżeń |
| `A -> A` | `valid: true`, `warning SELF_LOOP` |
| `A -> B` + `B -> A` | `valid: true`, `warning CYCLE`, `has_cycle: true` |
| 501 węzłów | `valid: false`, `error NODE_LIMIT` |
| pusty kod | `valid: true`, `warning EMPTY_GRAPH` |
| grupa wskazująca nieistniejący węzeł | `valid: false`, `error SUBGRAPH_UNKNOWN_NODE` |
| ten sam węzeł w dwóch grupach | `valid: false`, `error SUBGRAPH_CONFLICT` |
| pusta grupa | `valid: true`, `warning SUBGRAPH_EMPTY` |

## 7. Decyzje projektowe

* **Self-loop i cykl** są ostrzeżeniami, ponieważ mogą być poprawnymi elementami schematu. Sposób rysowania takich przypadków ustala moduł Layoutu.
* **Błędy blokują renderowanie**, ostrzeżenia nie.
* **Limity:** 500 węzłów i 200 znaków etykiety. Wartości można zmienić po testach wydajnościowych.
* **Pusty graf** jest traktowany jako ostrzeżenie, a nie błąd.
* **Grupy są wyłączne** — węzeł może należeć do jednej grupy.

## 8. Wymagania dla parsera i modelu

* `Node` i `Edge` powinny przechowywać numer linii lub parser powinien przekazywać mapę źródłową. Bez tego walidator nie wskaże miejsca problemu.
* Parser powinien zapisywać identyfikatory jawnie zadeklarowanych węzłów. Jest to potrzebne do przyszłej reguły `IMPLICIT_NODE`.

## 9. Interfejs modułu

```python
def validate(graph: Graph) -> ValidationResult:
    ...
```

`ValidationResult` zawiera pole `valid` oraz listy `errors` i `warnings`. Pole `valid` jest fałszywe tylko wtedy, gdy wystąpi co najmniej jeden błąd.
