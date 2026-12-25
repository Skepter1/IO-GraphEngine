import type { LayoutClientError, LayoutErrorKind } from "../api/layoutClient";
import type { ApiValidationErrorItem } from "../types/diagram";

interface SyntaxErrorBannerProps {
  error: LayoutClientError | null;
  onJumpToLine?: (line: number, column?: number) => void;
}

const ERROR_CONFIG: Record<
  LayoutErrorKind,
  { label: string; modifier: string }
> = {
  syntax: {
    label: "Składnia DSL",
    modifier: "error-banner--syntax",
  },
  network: {
    label: "Brak połączenia",
    modifier: "error-banner--network",
  },
  server: {
    label: "Błąd serwera",
    modifier: "error-banner--server",
  },
  http: {
    label: "Błąd żądania",
    modifier: "error-banner--http",
  },
};

const DEFAULT_ERROR_CONFIG = {
  label: "Nieznany błąd",
  modifier: "error-banner--default",
};

const HINT_BY_CODE: Record<string, string> = {
  E001: 'Poprawny zapis połączenia to: A -> B lub A -> B [label="opis"]. Identyfikatory węzłów mogą zawierać tylko litery, cyfry i znak "_".',
  E002: 'Każda linia powinna być definicją węzła (np. A [shape=rect, label="Start"]), połączeniem (A -> B), blokiem grupy (group G [label="Grupa"] { ... }) albo komentarzem rozpoczynającym się od "#".',
  E003: 'Atrybuty zapisuj jako klucz=wartość i oddzielaj przecinkami. Dla tekstu ze spacjami lub przecinkami użyj cudzysłowu (np. label="Start, krok 1"), a cudzysłów w środku poprzedź ukośnikiem (\\").',
  E004: "Dozwolone kształty węzłów to: rect, circle oraz diamond (np. A [shape=diamond]).",
  E005: "Każdy identyfikator węzła można zadeklarować tylko raz. Usuń duplikat albo zmień nazwę węzła (do połączeń użyj istniejącego ID w A -> B).",
  E006: 'Sprawdź składnię bloku grupy: otwórz go jako group nazwa [label="Opis"] {, wpisuj po jednym ID węzła w linii i zamknij znakiem "}".',
  E007: "Każdy identyfikator grupy można zadeklarować tylko raz. Zmień nazwę grupy albo usuń jej duplikat.",
  NODE_LIMIT:
    "Zmniejsz liczbę węzłów w schemacie do maksymalnie 500 lub podziel diagram na mniejsze części.",
  EMPTY_INPUT:
    "Wpisz kod schematu w edytorze lub kliknij jeden z gotowych przykładów poniżej.",
};

function getE006Hint(message: string): string {
  const msg = message.toLowerCase();

  if (msg.includes("nie została zamknięta")) {
    return 'Dodaj brakujący znak "}" w osobnej linii na końcu definicji grupy.';
  }
  if (msg.includes("bez rozpoczętego bloku")) {
    return 'Usuń zbędny znak "}" albo otwórz przed nim blok: group nazwa { ... }.';
  }
  if (msg.includes("został już dodany")) {
    return "Ten sam węzeł może wystąpić w danej grupie tylko raz — usuń zduplikowane ID.";
  }
  if (msg.includes("niepoprawny element grupy")) {
    return "Wewnątrz bloku group { ... } umieszczaj wyłącznie same ID węzłów (po jednym w linii, tylko litery, cyfry i '_'). Definicje kształtów, etykiet i połączenia A -> B zapisz poza grupą.";
  }

  return HINT_BY_CODE.E006;
}

function getErrorPresentation(
  error: LayoutClientError,
  items: ApiValidationErrorItem[]
) {
  if (
    error.isSyntaxError &&
    items.length > 0 &&
    items.every((item) => item.code === "NODE_LIMIT")
  ) {
    return {
      label: "Walidacja grafu",
      modifier: "error-banner--validation",
    };
  }

  return error.kind ? ERROR_CONFIG[error.kind] : DEFAULT_ERROR_CONFIG;
}

function getHintForItem(
  item: ApiValidationErrorItem,
  isSyntaxError: boolean
): string | null {
  if (!isSyntaxError) {
    return null;
  }

  if (item.code === "E006") {
    return getE006Hint(item.message);
  }

  if (item.code && HINT_BY_CODE[item.code]) {
    return HINT_BY_CODE[item.code];
  }

  const msg = item.message.toLowerCase();

  if (msg.includes("została już zadeklarowana")) {
    return HINT_BY_CODE.E007;
  }
  if (
    msg.includes("grupy") ||
    msg.includes("grupa") ||
    msg.includes("bloku 'group'")
  ) {
    return getE006Hint(item.message);
  }
  if (msg.includes("kształt")) {
    return HINT_BY_CODE.E004;
  }
  if (msg.includes("połączenia")) {
    return HINT_BY_CODE.E001;
  }
  if (msg.includes("atrybut")) {
    return HINT_BY_CODE.E003;
  }
  if (msg.includes("już zadeklarowany")) {
    return HINT_BY_CODE.E005;
  }
  if (msg.includes("nierozpoznana instrukcja")) {
    return HINT_BY_CODE.E002;
  }
  if (msg.includes("pusty")) {
    return HINT_BY_CODE.EMPTY_INPUT;
  }

  return "Sprawdź składnię w podświetlonej linii (definicja węzła, grupa group { ... } lub połączenie A -> B).";
}

function formatLocation(line: number, column?: number): string {
  return column !== undefined
    ? `Linia ${line}, kol. ${column}`
    : `Linia ${line}`;
}

export default function SyntaxErrorBanner({
  error,
  onJumpToLine,
}: SyntaxErrorBannerProps) {
  if (!error) {
    return null;
  }

  const items: ApiValidationErrorItem[] =
    error.errors.length > 0
      ? error.errors
      : [
          {
            message: error.message,
            line: error.line,
            column: error.column,
            code: error.code,
          },
        ];

  const presentation = getErrorPresentation(error, items);
  const hasMultipleErrors = items.length > 1;

  return (
    <div className={`errorBanner ${presentation.modifier}`} role="alert">
      <div className="errorBannerHeader">
        <span className="errorBannerBadge">{presentation.label}</span>
        {hasMultipleErrors && (
          <span className="errorCountTag">
            Znaleziono błędów: {items.length}
          </span>
        )}
      </div>

      <ul className="errorList">
        {items.map((item, idx) => {
          const itemLine = item.line;
          const itemColumn = item.column;
          const hint = getHintForItem(item, error.isSyntaxError);
          const itemKey = `${item.code ?? "ERR"}-${itemLine ?? "na"}-${itemColumn ?? "na"}-${idx}`;

          return (
            <li key={itemKey} className="errorListItem">
              {(item.code || itemLine !== undefined) && (
                <div className="errorItemMeta">
                  {item.code && (
                    <code className="errorCodeTag">{item.code}</code>
                  )}

                  {itemLine !== undefined &&
                    (onJumpToLine ? (
                      <button
                        type="button"
                        className="errorLineBtn"
                        onClick={() => onJumpToLine(itemLine, itemColumn)}
                        title="Przejdź do błędnego miejsca w edytorze"
                      >
                        {formatLocation(itemLine, itemColumn)}
                      </button>
                    ) : (
                      <span className="errorLineTag">
                        {formatLocation(itemLine, itemColumn)}
                      </span>
                    ))}
                </div>
              )}

              <p className="errorBannerMessage">{item.message}</p>

              {hint && <p className="errorBannerHint">Wskazówka: {hint}</p>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}