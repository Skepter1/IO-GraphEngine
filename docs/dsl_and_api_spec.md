# Specyfikacja języka DSL oraz kontraktu REST API (`[IO GraphEngine]`)

Specyfikacja OpenAPI: `docs/openapi.yaml`. Swagger UI jest dostępny pod `/api/docs` po uruchomieniu backendu.

## 1. Składnia języka DSL
* **Komentarze:** Linie zaczynające się od `#` oraz puste linie są ignorowane. Komentarz może też wystąpić na końcu linii, ale tylko poza cudzysłowami, np. `start -> input # komentarz`.
* **Deklaracja węzła:** `id [shape=kształt, label="Tekst etykiety"]`
  * `id`: unikalny identyfikator (litery, cyfry, podkreślenie `_`).
  * `shape` (opcjonalny, domyślnie `rect`): `rect` (prostokąt), `circle` (koło), `diamond` (romb).
  * `label` (opcjonalny, domyślnie równy `id`): dowolny tekst w cudzysłowie. Wartość w cudzysłowie może zawierać przecinki, escapowane cudzysłowy oraz `->`, np. `label="Start, etap 1"`, `label="say \"hi\""` i `label="x->y"`.
* **Deklaracja krawędzi:** `id_zrodla -> id_celu [label="Etykieta"]`
  * Jeśli węzeł źródłowy lub docelowy nie był wcześniej zadeklarowany, parser tworzy go automatycznie z domyślnym kształtem `rect`.
* **Grupa (`group`):**
  ```text
  group backend [label="Backend"] {
      api
      parser
  }
  ```
  * `label` jest opcjonalny, domyślnie równy `id` grupy.
  * W środku bloku każda linia to ID węzła należącego do grupy.
  * Grupy nie mogą być zagnieżdżane; zagnieżdżenie daje `E006`.

### Przykład kodu wejściowego (DSL)
```text
# Przykładowy schemat blokowy
start [shape=circle, label="Start"]
input [shape=rect, label="Pobierz dane x"]
cond  [shape=diamond, label="Czy x > 0?"]
proc  [shape=rect, label="Oblicz wynik"]
end   [shape=circle, label="Koniec"]

start -> input
input -> cond
cond -> proc [label="Tak"]
cond -> end  [label="Nie"]
proc -> end
```

### Sugestie literówek (Levenshtein)

Parser i walidator dopisują do komunikatu sugestię `Czy chodziło o '...'?`, jeśli istnieje kandydat o odległości Levenshteina co najwyżej 2. W komunikacie podawana jest maksymalnie jedna najbliższa sugestia.

* **Kształty (`E004`):** `a [shape=dimond]` → `Nieznany kształt 'dimond'. Dozwolone: circle, diamond, rect. Czy chodziło o 'diamond'?`
* **Nieznane atrybuty (`W001`):** `a [labl="Start"]` → `Nieznany atrybut 'labl' w węźle 'a'. Czy chodziło o 'label'?`
* **Niepoprawny zapis atrybutu (`E003`):** `a [labl "Start"]` → `Niepoprawny atrybut: 'labl "Start"'. Czy chodziło o 'label'?`
* **ID węzła w grupie (`SUBGRAPH_UNKNOWN_NODE`):** grupa wskazująca `startt`, gdy w grafie istnieje `start` → `Grupa 'backend' wskazuje nieistniejący węzeł 'startt'. Czy chodziło o 'start'?`

Jeśli żaden kandydat nie jest wystarczająco blisko, komunikat pozostaje bez sugestii (np. `triangle` albo `color`).

## 2. Kontrakt REST API (`POST /api/render`)

### Request (Frontend -> Backend)
```json
{
  "code": "start [shape=circle, label=\"Start\"]\nstart -> end"
}
```

Wymagania requestu:

* `Content-Type: application/json`,
* body musi być obiektem JSON z polem `code` typu string,
* maksymalna długość `code`: **100 000 znaków**,
* maksymalna liczba linii kodu: **2 000**.

| Status | Kody | Kiedy |
|---|---|---|
| `200` | — | poprawny graf, ewentualnie z `warnings` |
| `400` | `INVALID_CONTENT_TYPE`, `INVALID_JSON`, `INVALID_REQUEST_BODY`, `MISSING_CODE`, `INVALID_CODE_TYPE` | błędny request |
| `413` | `CODE_TOO_LONG`, `TOO_MANY_LINES` | przekroczony limit requestu |
| `422` | `E001`–`E007`, kody walidatora, `MODEL_VALIDATION_ERROR` | błąd danych / grafu |
| `500` | `INTERNAL_ERROR` | nieprzewidziany błąd serwera |

### Response 200 OK (Backend -> Frontend)
```json
{
  "has_cycle": false,
  "nodes": [
    {
      "id": "start",
      "label": "Start",
      "shape": "circle",
      "x": 100.0,
      "y": 50.0,
      "width": 120.0,
      "height": 50.0,
      "layer": 0
    }
  ],
  "edges": [
    {
      "source": "start",
      "target": "end",
      "label": "",
      "points": [
        {"x": 160.0, "y": 100.0},
        {"x": 160.0, "y": 180.0}
      ]
    }
  ],
  "subgraphs": [],
  "warnings": []
}
```

Odpowiedź `200` może zawierać pole `warnings` z ostrzeżeniami parsera i walidatora. Każde ostrzeżenie ma pola `code`, `message`, `line`, `column`, `node_id` (brak wartości to `null`). Przykład:

```json
{
  "warnings": [
    {
      "line": 1,
      "column": 4,
      "code": "W001",
      "message": "Nieznany atrybut 'color' w węźle 'a'.",
      "node_id": null
    },
    {
      "line": null,
      "column": null,
      "code": "SELF_LOOP",
      "message": "Węzeł 'A' wskazuje sam na siebie.",
      "node_id": "A"
    }
  ]
}
```

### Response 422 Unprocessable Entity
```json
{
  "error": "Nieznany kształt 'triangle'. Dozwolone: circle, diamond, rect.",
  "line": 1,
  "column": 4,
  "code": "E004",
  "errors": [
    {
      "line": 1,
      "column": 4,
      "code": "E004",
      "message": "Nieznany kształt 'triangle'. Dozwolone: circle, diamond, rect."
    }
  ]
}
```

Błąd walidatora ma tę samą strukturę, ale `line` i `column` są `null`:

```json
{
  "error": "Graf zawiera 501 węzłów; limit wynosi 500.",
  "line": null,
  "column": null,
  "code": "NODE_LIMIT",
  "errors": [
    {
      "line": null,
      "column": null,
      "code": "NODE_LIMIT",
      "message": "Graf zawiera 501 węzłów; limit wynosi 500."
    }
  ]
}
```

Przykład przekroczenia limitu (`413`):

```json
{
  "error": "Pole 'code' przekracza limit 100000 znaków.",
  "line": null,
  "column": null,
  "code": "CODE_TOO_LONG",
  "errors": [
    {
      "line": null,
      "column": null,
      "code": "CODE_TOO_LONG",
      "message": "Pole 'code' przekracza limit 100000 znaków."
    }
  ]
}
```

Nieprzewidziany błąd serwera (`500`):

```json
{
  "error": "Wewnętrzny błąd serwera.",
  "line": null,
  "column": null,
  "code": "INTERNAL_ERROR",
  "errors": [
    {
      "line": null,
      "column": null,
      "code": "INTERNAL_ERROR",
      "message": "Wewnętrzny błąd serwera."
    }
  ]
}
```

Katalog kodów błędów znajduje się w `docs/error_codes.md`.

## 3. Walidacja kodu (`POST /api/validate`)

Endpoint przyjmuje taki sam request jak `/api/render` (`{"code": "..."}`, te same limity i błędy `400`/`413`). Nie generuje grafu ani layoutu — zwraca tylko wynik walidacji.

Odpowiedź `200`:

```json
{
  "valid": true,
  "errors": [],
  "warnings": []
}
```

- `valid` jest `true`, gdy `errors` jest puste; ostrzeżenia nie zmieniają `valid` na `false`.
- Błędy parsera i walidatora są zwracane w `errors` (status nadal `200`).
- Ostrzeżenia parsera i walidatora są zwracane w `warnings`.

Przykład błędu parsera:

```json
{
  "valid": false,
  "errors": [
    {
      "line": 1,
      "column": 4,
      "code": "E004",
      "message": "Nieznany kształt 'triangle'. Dozwolone: circle, diamond, rect."
    }
  ],
  "warnings": []
}
```

Przykład ostrzeżenia walidatora:

```json
{
  "valid": true,
  "errors": [],
  "warnings": [
    {
      "line": null,
      "column": null,
      "code": "SELF_LOOP",
      "message": "Węzeł 'a' wskazuje sam na siebie.",
      "node_id": "a"
    }
  ]
}
```