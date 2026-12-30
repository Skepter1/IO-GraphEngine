# Katalog kodów błędów parsera (`[IO GraphEngine]`)

Kody błędów są zwracane w polu `code` w odpowiedzi `422` oraz w każdym elemencie listy `errors`.

| Kod | Typ | Znaczenie | Przykład |
|---|---|---|---|
| `E001` | `error` | Niepoprawna składnia połączenia | `a -> -> b` |
| `E002` | `error` | Nierozpoznana instrukcja | `a b` |
| `E003` | `error` | Niepoprawny atrybut | `a [label=bez spacji]` |
| `E004` | `error` | Nieznany kształt węzła | `a [shape=triangle]` |
| `E005` | `error` | Węzeł zadeklarowany więcej niż raz | `a [label="X"]` + `a [label="Y"]` |
| `E006` | `error` | Niepoprawna składnia lub struktura grupy | niezamknięty blok `group` |
| `E007` | `error` | Grupa o tym ID została zadeklarowana więcej niż raz | dwa bloki `group backend` |
| `W001` | `warning` | Nieznany atrybut węzła, krawędzi lub grupy | `a [color=red]` |

Komunikaty błędów `E003`, `E004`, ostrzeżenia `W001` oraz błędu walidatora `SUBGRAPH_UNKNOWN_NODE` mogą zawierać dopisek `Czy chodziło o '...'?` z najbliższą sugestią wyznaczoną na podstawie odległości Levenshteina (maksymalna odległość 2, maksymalnie jedna sugestia).

## Kody błędów API

| Kod | Status | Znaczenie |
|---|---:|---|
| `INVALID_CONTENT_TYPE` | `400` | brak `Content-Type: application/json` |
| `INVALID_JSON` | `400` | body nie jest poprawnym JSON-em |
| `INVALID_REQUEST_BODY` | `400` | JSON jest poprawny, ale nie jest obiektem |
| `MISSING_CODE` | `400` | brak pola `code` |
| `INVALID_CODE_TYPE` | `400` | pole `code` nie jest stringiem |
| `CODE_TOO_LONG` | `413` | `code` przekracza limit 100 000 znaków |
| `TOO_MANY_LINES` | `413` | kod przekracza limit 2 000 linii |
| `MODEL_VALIDATION_ERROR` | `422` | błąd walidacji danych w modelu |
| `INTERNAL_ERROR` | `500` | nieprzewidziany błąd serwera |

Kody parsera (`E001`–`E007`) i walidatora (`SELF_LOOP`, `CYCLE`, `NODE_LIMIT`, `SUBGRAPH_*` itd.) są zwracane w odpowiedzi `422`.
