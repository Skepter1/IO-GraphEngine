# Katalog kodów błędów parsera (`[IO GraphEngine]`)

Kody błędów są zwracane w polu `code` w odpowiedzi `422` oraz w każdym elemencie listy `errors`.

| Kod | Typ | Znaczenie | Przykład |
|---|---|---|---|
| `E001` | `error` | Niepoprawna składnia połączenia | `a -> -> b` |
| `E002` | `error` | Nierozpoznana instrukcja | `a b` |
| `E003` | `error` | Niepoprawny atrybut | `a [label=bez spacji]` |
| `E004` | `error` | Nieznany kształt węzła | `a [shape=triangle]` |
| `E005` | `error` | Węzeł zadeklarowany więcej niż raz | `a [label="X"]` + `a [label="Y"]` |
| `W001` | `warning` | Nieznany atrybut węzła lub krawędzi | `a [color=red]` |
