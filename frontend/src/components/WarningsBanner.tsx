import type { DiagramWarning } from "../types/diagram";

interface WarningsBannerProps {
  warnings: DiagramWarning[];
  onJumpToLine?: (line: number) => void;
  isStale?: boolean;
}

const WARNING_LABELS: Record<string, string> = {
  W001: "Nieznany atrybut",
  EMPTY_GRAPH: "Pusty graf",
  SELF_LOOP: "Pętla własna",
  CYCLE: "Wykryto cykl",
  LABEL_TOO_LONG: "Długa etykieta",
};

export default function WarningsBanner({
  warnings,
  onJumpToLine,
  isStale = false,
}: WarningsBannerProps) {
  if (warnings.length === 0) {
    return null;
  }

  return (
    <div
      className={
        isStale ? "warningsBanner warningsBanner--stale" : "warningsBanner"
      }
      role="status"
      aria-live="polite"
    >
      <div className="warningsBannerHeader">
        <span className="warningsBannerBadge">Ostrzeżenia</span>
        <span className="warningsCountTag">
          Liczba ostrzeżeń: {warnings.length}
        </span>
        {isStale && (
          <span className="warningsStaleTag">
            Z ostatniego generowania — wygeneruj ponownie, aby zaktualizować
          </span>
        )}
      </div>

      <ul className="warningsList">
        {warnings.map((warning, idx) => {
          const warningLine = warning.line;
          const label = WARNING_LABELS[warning.code] ?? "Ostrzeżenie";
          const itemKey = `${warning.code}-${warningLine ?? "na"}-${warning.node_id ?? "na"}-${idx}`;

          return (
            <li key={itemKey} className="warningsListItem">
              <div className="warningsItemMeta">
                <code className="warningCodeTag">{warning.code}</code>
                <span className="warningTypeLabel">{label}</span>

                {warningLine !== undefined &&
                  (onJumpToLine && !isStale ? (
                    <button
                      type="button"
                      className="warningLineBtn"
                      onClick={() => onJumpToLine(warningLine)}
                      title="Przejdź do linii z ostrzeżeniem"
                    >
                      Linia {warningLine}
                    </button>
                  ) : (
                    <span className="warningLineTag">Linia {warningLine}</span>
                  ))}

                {warning.node_id && (
                  <span className="warningNodeTag">
                    Węzeł: {warning.node_id}
                  </span>
                )}
              </div>

              <p className="warningsBannerMessage">{warning.message}</p>
            </li>
          );
        })}
      </ul>
    </div>
  );
}