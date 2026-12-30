# Dokumentacja techniczna warstwy Backendu (`[IO GraphEngine]`)

## 1. Architektura modułu
Warstwa backendowa odpowiada za przyjęcie kodu źródłowego w języku DSL, analizę składniową, zbudowanie reprezentacji grafowej, walidację semantyczną oraz udostępnienie danych przez REST API.

### Przepływ danych (Pipeline)
1. **Wejście (`POST /api/render`):** Odebranie ładunku JSON `{"code": "..."}`.
2. **Analiza składniowa (`parser.py`):** Przetworzenie tekstu linia po linii: komentarze, atrybuty, węzły, krawędzie i grupy. Parser zbiera błędy `E001`–`E007` oraz ostrzeżenia `W001`.
3. **Budowa modelu (`models.py`):** Utworzenie obiektu `Graph` przechowującego słownik węzłów, listę krawędzi, słownik grup oraz listę sąsiedztwa.
4. **Walidacja semantyczna (`validator.py`):** Sprawdzenie self-loopów, cykli, limitów, pustego grafu i spójności grup. Wynikiem jest `ValidationResult` z listami `errors` i `warnings`.
5. **Serializacja wyjściowa:** Konwersja `Graph` do JSON (`to_dict()` + `jsonify()`). Błędy parsera lub walidatora dają `422`, a ostrzeżenia trafiają do odpowiedzi `200`.
6. **Layout i routing:** Na razie niepodpięte — współrzędne węzłów pozostają zerowe, a `points` puste. Frontend używa wtedy własnego rozmieszczenia awaryjnego.

Ten sam parser i walidator obsługują `POST /api/validate`, który zwraca tylko `valid`, `errors` i `warnings` (bez grafu, layoutu i routingu).

Dokumentacja API jest generowana ze specyfikacji `docs/openapi.yaml` i dostępna przez Swagger UI pod `/api/docs` oraz jako plik `/api/openapi.yaml`.

## 2. Opis struktur danych (`backend/models.py`)
* **`Node`:** Reprezentuje pojedynczy blok diagramu (`id`, `label`, `shape` z dziedziny `{rect, circle, diamond}`). Przechowuje również pola geometryczne (`x`, `y`, `width`, `height`, `layer`) wypełniane przez silnik układu warstwowego.
* **`Edge`:** Reprezentuje skierowane połączenie między węzłami (`source`, `target`, `label`) oraz listę punktów załamania `points` wyznaczaną przez moduł trasowania krawędzi.
* **`Subgraph`:** Reprezentuje grupę węzłów (`id`, `label`, `node_ids`) używaną do wizualnego grupowania elementów schematu.
* **`Graph`:** Główny kontener danych. Utrzymuje słownik `nodes`, listę `edges`, słownik `subgraphs`, listę `warnings` oraz strukturę `adjacency_list` o złożoności pamięciowej $O(V + E)$. Metoda `has_cycle()` działa w czasie liniowym $O(V + E)$.

## 3. Obsługa błędów
Parser zbiera błędy z kolejnych linii i zgłasza `DSLSyntaxErrors` z listą obiektów `ParseError(line, column, code, message)`. Warstwa API mapuje ten wyjątek na `422` z listą `errors` oraz polami `error`, `line`, `column` i `code` pierwszego błędu.

Walidator nie rzuca wyjątków — zwraca `ValidationResult`. Błędy walidatora dają `422` (z `line` i `column` równymi `null`), a ostrzeżenia parsera i walidatora są łączone w odpowiedzi `200` w polu `warnings`.

Globalne handlery w `app.py` mapują `ModelValidationError` na `422`, a nieprzewidziane wyjątki na `500` z JSON-em. Request jest ograniczony do 100 000 znaków i 2 000 linii.

Komunikaty parsera i walidatora mogą zawierać sugestie literówek (`Czy chodziło o '...'?`) wyznaczane na podstawie odległości Levenshteina.