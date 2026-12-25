import { useState } from "react";
import type { DiagramExample } from "../types/diagram";
import { DIAGRAM_EXAMPLES } from "../data/examples";

interface ExamplesGridProps {
  onSelectExample: (code: string) => void;
}

export default function ExamplesGrid({ onSelectExample }: ExamplesGridProps) {
  const [copiedId, setCopiedId] = useState<number | null>(null);

  async function handleCopy(
    e: React.MouseEvent<HTMLButtonElement>,
    example: DiagramExample
  ) {
    e.stopPropagation();

    try {
      await navigator.clipboard.writeText(example.code);
      setCopiedId(example.id);
      setTimeout(() => {
        setCopiedId((current) => (current === example.id ? null : current));
      }, 1500);
    } catch (err) {
      console.error("Nie udało się skopiować kodu:", err);
    }
  }

  return (
    <section className="examplesSection">
      <h2 className="examplesHeading">Przykłady składni</h2>

      <div className="examplesGrid">
        {DIAGRAM_EXAMPLES.map((example) => {
          const isWarningExample = example.tone === "warning";

          return (
            <div
              key={example.id}
              className={
                isWarningExample
                  ? "exampleCard exampleCard--warning"
                  : "exampleCard"
              }
              role="button"
              tabIndex={0}
              onClick={() => onSelectExample(example.code)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectExample(example.code);
                }
              }}
              title="Kliknij, aby załadować przykład i wygenerować diagram"
            >
              <div className="exampleCardHeader">
                <div className="exampleCardTitleGroup">
                  <h3 className="exampleCardTitle">{example.name}</h3>
                  {example.tag && (
                    <span
                      className={
                        isWarningExample
                          ? "exampleCardTag exampleCardTag--warning"
                          : "exampleCardTag"
                      }
                    >
                      {example.tag}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="copyButton"
                  onClick={(e) => handleCopy(e, example)}
                >
                  {copiedId === example.id ? "Skopiowano!" : "Kopiuj"}
                </button>
              </div>

              <pre className="exampleCodeBlock">
                <code>{example.code}</code>
              </pre>
            </div>
          );
        })}
      </div>
    </section>
  );
}