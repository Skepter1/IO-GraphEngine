# Przykłady requestów API (`[IO GraphEngine]`)

Kolekcja Postman: `docs/api/GraphEngine.postman_collection.json`

## Uruchomienie backendu

Najpierw aktywuj środowisko wirtualne z katalogu głównego repozytorium.

Windows (PowerShell):

```powershell
.\.venv\Scripts\Activate.ps1
cd backend
python app.py
```

Linux/macOS:

```bash
source .venv/bin/activate
cd backend
python app.py
```

Jeśli nie używasz środowiska wirtualnego, wystarczy `python app.py` (albo `py app.py` na Windows). Wtedy musisz mieć zainstalowane `flask` i `flask-cors`.

Adres: `http://localhost:5000`.

## Statusy

| Request | Status | Odpowiedź |
|---|---|---|
| `GET /api/health` | `200` | `{"status":"ok"}` |
| `POST /api/render` — `A -> B` | `200` | graf z węzłami `A`, `B` |
| `POST /api/render` — `A [shape=triangle]` | `422` | błąd składni i numer linii |
| `POST /api/render` — `{}` | `400` | brak pola `code` |
| `POST /api/render` — `{"code":123}` | `400` | `code` nie jest tekstem |
| `POST /api/render` — `A -> B`, `B -> A` | `200` | `has_cycle: true` |

## Health

```powershell
curl.exe http://localhost:5000/api/health
```

```json
{"status":"ok"}
```

## Poprawny graf

```powershell
curl.exe -X POST http://localhost:5000/api/render `
  -H "Content-Type: application/json" `
  -d '{"code":"A -> B"}'
```

```json
{
  "has_cycle": false,
  "nodes": [
    {"id":"A","label":"A","shape":"rect","x":0.0,"y":0.0,"width":120.0,"height":50.0,"layer":0},
    {"id":"B","label":"B","shape":"rect","x":0.0,"y":0.0,"width":120.0,"height":50.0,"layer":0}
  ],
  "edges": [
    {"source":"A","target":"B","label":"","points":[]}
  ]
}
```

Współrzędne są zerowe, a `points` puste, ponieważ Layout i Trasowanie nie są jeszcze podpięte.

## Błąd składni

```powershell
curl.exe -X POST http://localhost:5000/api/render `
  -H "Content-Type: application/json" `
  -d '{"code":"A [shape=triangle]"}'
```

```json
{
  "error": "Nieznany kształt 'triangle'. Dozwolone: circle, diamond, rect",
  "line": 1
}
```

## Brak code

```powershell
curl.exe -X POST http://localhost:5000/api/render `
  -H "Content-Type: application/json" `
  -d '{}'
```

```json
{"error":"Brak wymaganego pola 'code' w żądaniu JSON."}
```

## Zły typ code

```powershell
curl.exe -X POST http://localhost:5000/api/render `
  -H "Content-Type: application/json" `
  -d '{"code":123}'
```

```json
{"error":"Pole 'code' musi być ciągiem znaków (string)."}
```

## Graf z cyklem

```powershell
curl.exe -X POST http://localhost:5000/api/render `
  -H "Content-Type: application/json" `
  -d '{"code":"A -> B\nB -> A"}'
```

```json
{
  "has_cycle": true,
  "nodes": [
    {"id":"A","label":"A","shape":"rect","x":0.0,"y":0.0,"width":120.0,"height":50.0,"layer":0},
    {"id":"B","label":"B","shape":"rect","x":0.0,"y":0.0,"width":120.0,"height":50.0,"layer":0}
  ],
  "edges": [
    {"source":"A","target":"B","label":"","points":[]},
    {"source":"B","target":"A","label":"","points":[]}
  ]
}
```

## Testowanie w Postmanie

1. `Import` → `docs/api/GraphEngine.postman_collection.json`.
2. Sprawdź zmienną `baseUrl`: `http://localhost:5000`.
3. Klikaj `Send` na kolejnych requestach.
4. Po każdym requeście sprawdź:
   * kod statusu w prawym górnym rogu odpowiedzi,
   * treść JSON w zakładce `Body`.
5. Porównaj wynik z tabelą statusów i przykładami powyżej.

Kolejność testowania:

1. `Health` — `200` i `{"status":"ok"}`.
2. `Render - poprawny graf` — `200` i `has_cycle: false`.
3. `Render - błąd składni` — `422` i `line: 1`.
4. `Render - brak code` — `400` i pole `error`.
5. `Render - zły typ code` — `400` i pole `error`.
6. `Render - graf z cyklem` — `200` i `has_cycle: true`.

## Testy automatyczne

Kolekcja zawiera testy `pm.test`, które sprawdzają te same rzeczy co testowanie ręczne: status odpowiedzi, `has_cycle`, liczbę węzłów i krawędzi oraz pola `line` i `error`.

Uruchamianie w Postmanie:

1. Wybierz kolekcję `IO GraphEngine API`.
2. Kliknij `Run`.
3. Uruchom `Run IO GraphEngine API`.
4. W zakładce `Test Results` zobaczysz wyniki testów.

Testy działają po stronie Postmana. Nie zastępują testów backendu w `pytest` — sprawdzają kontrakt HTTP, a nie logikę parsera.
