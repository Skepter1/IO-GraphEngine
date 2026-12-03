import { useState } from "react";
import "./App.css";
import type { ApiErrorResponse, GraphLayoutResponse } from "./types/diagram";
import { LayoutClientError, renderDiagram } from "./api/layoutClient";

export default function App() {
  const [source, setSource] = useState("");
  const [status, setStatus] = useState("Gotowe");
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<ApiErrorResponse | null>(null);
  const [diagram, setDiagram] = useState<GraphLayoutResponse | null>(null);

  async function handleGenerate() {
    setError(null);
    setIsLoading(true);
    setStatus("Generowanie...");

    try {
      const result = await renderDiagram(source);
      setDiagram(result);
      setStatus(`Wygenerowano: ${result.nodes.length} węzłów, ${result.edges.length} krawędzi`)
    } catch (error) {
      setDiagram(null);

      if (error instanceof LayoutClientError) {
        setError({
          message: error.message,
          line: error.line
        });
        setStatus("Błąd")
      } else {
        setError({ message: "Wystąpił nieoczekiwany błąd podczas generowania" });
        setStatus("Błąd")
      }
    } finally {
      setIsLoading(false);
    }
  } 

  function handleClear() {
    setSource("");
    setError(null);
    setDiagram(null);
    setStatus("Wyczyszczono");
  }

  return (
    <div className="mainContainer">
      <nav className="editorNav" aria-label="Nawigacja edytora">
        <div className="editorNavLeft">
          <span className="editorTitle">Edytor schematu</span>
          <span className="editorStatus">{status}</span>
        </div>

        <div className="editorNavActions">
          <button
            type="button"
            className="secondaryBtn"
            disabled={isLoading}
            onClick={() => setSource('A [label="Start"] -> B [label="Koniec"]')}
          >
            Przykład
          </button>
          <button
            type="button"
            className="secondaryBtn"
            disabled={isLoading}
            onClick={handleClear}
          >
            Wyczyść
          </button>
          <button
            type="button"
            className="primaryBtn"
            disabled={isLoading}
            onClick={handleGenerate}
          >
            {isLoading ? "Generowanie..." : "Generuj schemat"}
          </button>
        </div>
      </nav>

      {error && (
        <div className="errorBanner" role="alert">
          {error.line !== undefined
            ? `Błąd w linii ${error.line}: ${error.message}`
            : error.message}
        </div>
      )}

      <div className="panelsRow">
        <div className="textContainer">
          <textarea
            value={source}
            onChange={(e) => setSource(e.target.value)}
            placeholder="Wpisz opis diagramu, np. A -> B"
            disabled={isLoading}
          />
        </div>
        <div className="svgContainer">
          {diagram && (
            <pre className="debugPreview">
              {JSON.stringify(diagram, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}