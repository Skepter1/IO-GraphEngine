# Specyfikacja języka DSL oraz kontraktu REST API (`[IO GraphEngine]`)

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

## 2. Kontrakt REST API (`POST /api/render`)

### Request (Frontend -> Backend)
```json
{
  "code": "start [shape=circle, label=\"Start\"]\nstart -> end"
}
```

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

Katalog kodów błędów znajduje się w `docs/error_codes.md`.