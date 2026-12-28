# [IO GraphEngine] Silnik wizualizacji schematów blokowych i grafów

Projekt realizowany w ramach przedmiotu **Inżynieria oprogramowania** (semestr zimowy 2026/2027, Wydział Matematyki Stosowanej, Politechnika Śląska).

## Cel projektu
Celem projektu jest opracowanie autorskiego silnika wizualizacji schematów graficznych, blokowych oraz grafów na podstawie prostego, deklaratywnego języka opisu tekstowego. System realizuje:
- parsowanie i walidację opisu grafu,
- automatyczne rozmieszczanie obiektów (układ warstwowy) oraz wyznaczanie tras połączeń,
- renderowanie schematów przy użyciu wyłącznie elementarnych figur geometrycznych SVG (prostokąty, romby, elipsy, linie, strzałki, tekst),
- wizualizację krok po kroku działania algorytmu rozmieszczania (element „wow!”),
- porównanie wyników oraz wydajności z istniejącymi narzędziami (m.in. **Graphviz**, **D2**).

## Stos technologiczny
- **Frontend:** React + TypeScript + SVG (renderowanie prymitywami bez gotowych bibliotek do układania grafów)
- **Backend / Silnik obliczeniowy:** Python 3 (struktury grafowe, parser, algorytm układu warstwowego i trasowania połączeń)
- **Testy automatyczne:** `pytest` (backend), `Vitest` (frontend)

## Struktura repozytorium
```text
IO-GraphFlow/
├── backend/              # Silnik obliczeniowy w Pythonie (model grafu, parser, layout, routing, testy)
├── frontend/             # Aplikacja webowa React + TypeScript + renderer SVG
├── docs/                 # Dokumentacja wewnętrzna, schemat architektury, raporty z testów
└── time-tracking/        # Cotygodniowe zestawienia ewidencji czasu pracy zespołu
```

## Dokumentacja API

- Swagger UI: `http://localhost:5000/api/docs` (po uruchomieniu backendu),
- specyfikacja OpenAPI: `docs/openapi.yaml`,
- specyfikacja DSL i kontraktu REST: `docs/dsl_and_api_spec.md`,
- katalog kodów błędów: `docs/error_codes.md`,
- reguły walidatora: `docs/validator_rules.md`.

Weryfikacja specyfikacji OpenAPI:

```powershell
npx --yes @apidevtools/swagger-cli validate docs/openapi.yaml
```