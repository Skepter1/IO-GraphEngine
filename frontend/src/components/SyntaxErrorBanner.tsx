import type { LayoutClientError, LayoutErrorKind } from "../api/layoutClient";

interface SyntaxErrorBannerProps {
  error: LayoutClientError | null;
  onJumpToLine?: (line: number) => void;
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

function getErrorPresentation(kind?: LayoutErrorKind) {
  return kind ? ERROR_CONFIG[kind] : DEFAULT_ERROR_CONFIG;
}

function getSyntaxHint(error: LayoutClientError): string | null {
  if (!error.isSyntaxError) {
    return null;
  }

  const msg = error.message.toLowerCase();

  if (msg.includes("kształt")) {
    return 'Dozwolone kształty węzłów to: rect, circle oraz diamond (np. A [shape=diamond]).';
  }
  if (msg.includes("połączenia")) {
    return 'Poprawny zapis krawędzi to: A -> B lub A -> B [label="opis"].';
  }
  if (msg.includes("atrybut")) {
    return 'Atrybuty zapisuj w nawiasach kwadratowych jako klucz="wartość", bez przecinków wewnątrz etykiety.';
  }
  if (msg.includes("pusty")) {
    return "Wpisz kod schematu w edytorze lub kliknij jeden z gotowych przykładów poniżej.";
  }

  return "Sprawdź składnię w podświetlonej linii (definicja węzła lub połączenie A -> B).";
}

export default function SyntaxErrorBanner({ error, onJumpToLine}: SyntaxErrorBannerProps) {
  if (!error) {
    return null;
  }

  const presentation = getErrorPresentation(error.kind);
  const hint = getSyntaxHint(error);
  const errorLine = error.line;

  return (
    <div className={`errorBanner ${presentation.modifier}`} role="alert">
      <div className="errorBannerHeader">
        <span className="errorBannerBadge">{presentation.label}</span>

        {errorLine !== undefined &&
          (onJumpToLine ? (
            <button
              type="button"
              className="errorLineBtn"
              onClick={() => onJumpToLine(errorLine)}
              title="Przejdź do błędnej linii w edytorze"
            >
              Linia {errorLine}
            </button>
          ) : (
            <span className="errorLineTag">Linia {errorLine}</span>
          ))}
      </div>

      <p className="errorBannerMessage">{error.message}</p>

      {hint && <p className="errorBannerHint">Wskazówka: {hint}</p>}
    </div>
  );
}