# Dokumentacja techniczna warstwy Backendu (`[IO GraphEngine]`)

## 1. Architektura modułu
Warstwa backendowa odpowiada za przyjęcie kodu źródłowego w języku DSL, walidację jego poprawności składniowej, zbudowanie reprezentacji grafowej w pamięci oraz udostępnienie danych przez REST API.

### Przepływ danych (Pipeline)
1. **Wejście (`POST /api/render`):** Odebranie ładunku JSON `{"code": "..."}`.
2. **Analiza leksykalna i składniowa (`parser.py`):** Przetworzenie tekstu linia po linii przy użyciu wyrażeń regularnych oraz weryfikacja dozwolonych atrybutów.
3. **Budowa modelu (`models.py`):** Utworzenie obiektu `Graph` przechowującego słownik węzłów, listę krawędzi oraz listę sąsiedztwa.
4. **Analiza strukturalna:** Wykrycie ewentualnych cykli skierowanych metodą przeszukiwania w głąb (DFS z trójkolorowym oznaczaniem wierzchołków).
5. **Serializacja wyjściowa:** Konwersja obiektu `Graph` do formatu JSON zgodnego z kontraktem API.

## 2. Opis struktur danych (`backend/models.py`)
* **`Node`:** Reprezentuje pojedynczy blok diagramu (`id`, `label`, `shape` z dziedziny `{rect, circle, diamond}`). Przechowuje również pola geometryczne (`x`, `y`, `width`, `height`, `layer`) wypełniane przez silnik układu warstwowego.
* **`Edge`:** Reprezentuje skierowane połączenie między węzłami (`source`, `target`, `label`) oraz listę punktów załamania `points` wyznaczaną przez moduł trasowania krawędzi.
* **`Subgraph`:** Reprezentuje grupę węzłów (`id`, `label`, `node_ids`) używaną do wizualnego grupowania elementów schematu.
* **`Graph`:** Główny kontener danych. Utrzymuje słownik `nodes`, listę `edges`, słownik `subgraphs` oraz strukturę `adjacency_list` o złożoności pamięciowej $O(V + E)$. Metoda `has_cycle()` działa w czasie liniowym $O(V + E)$.

## 3. Obsługa błędów (`DSLSyntaxError`)
Parser śledzi numer aktualnie przetwarzanej linii. W przypadku wykrycia nieznanego kształtu lub błędnej składni atrybutów przerywa parsowanie i zgłasza wyjątek `DSLSyntaxError(line_num, message)`, który warstwa API mapuje na kod HTTP `422 Unprocessable Entity`.